-- ============================================================
-- Backup restore as one server-side transaction (audit C1, 2026-12-08)
--
-- Before: the browser deleted and upserted table by table. A replace-mode
-- restore cascaded away content_assets / ad_contents / content_assignment_log
-- (never in the backup), skipped clearing tables whose backup was empty,
-- stopped half-way on any error, and left id sequences behind.
--
-- Now: admin_restore_backup() does everything inside a single transaction —
-- any error rolls back the whole restore. Replace mode requires the backup to
-- contain every table, clears them all child→parent, loads parent→child, then
-- moves every id sequence past the restored ids.
-- ============================================================

CREATE OR REPLACE FUNCTION public.admin_restore_backup(p_data jsonb, p_mode text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
SET statement_timeout = '120s'
AS $$
DECLARE
  -- Parent → child order. Keep in sync with BACKUP_TABLES in components/BackupRestore.tsx
  v_tables  text[] := ARRAY[
    'categories', 'content_types', 'app_settings', 'customers',
    'products', 'product_briefs', 'product_features',
    'contents', 'content_assets', 'content_assignment_log',
    'ads', 'ad_contents', 'sales', 'leads', 'orders'
  ];
  -- Secrets are never exported, and never overwritten by a restore
  v_secret_settings text[] := ARRAY['resend_api_key'];
  v_table   text;
  v_rows    jsonb;
  v_keys    text[];
  v_cols    text[];
  v_pk      text;
  v_collist text;
  v_update  text;
  v_seq     text;
  v_count   bigint;
  v_counts  jsonb := '{}'::jsonb;
  v_missing text[];
  i         int;
BEGIN
  -- ── Authorisation: approved admin only ──
  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin' AND approval_status = 'approved'
  ) THEN
    RAISE EXCEPTION 'Only an approved admin can restore a backup' USING ERRCODE = '42501';
  END IF;

  IF p_mode NOT IN ('upsert', 'replace') THEN
    RAISE EXCEPTION 'Unknown restore mode: %', p_mode;
  END IF;

  IF p_data IS NULL OR jsonb_typeof(p_data) <> 'object' THEN
    RAISE EXCEPTION 'Backup data must be a JSON object of table → rows';
  END IF;

  -- Reject tables this function does not know about
  SELECT array_agg(k) INTO v_missing
  FROM jsonb_object_keys(p_data) AS k
  WHERE k <> ALL (v_tables);
  IF v_missing IS NOT NULL THEN
    RAISE EXCEPTION 'Backup contains unsupported tables: %', array_to_string(v_missing, ', ');
  END IF;

  -- Replace mode wipes every table, so the backup must cover every table
  IF p_mode = 'replace' THEN
    SELECT array_agg(t) INTO v_missing
    FROM unnest(v_tables) AS t
    WHERE NOT (p_data ? t) OR jsonb_typeof(p_data -> t) <> 'array';
    IF v_missing IS NOT NULL THEN
      RAISE EXCEPTION 'Replace needs a complete backup; missing tables: %', array_to_string(v_missing, ', ');
    END IF;

    -- Clear child → parent
    FOR i IN REVERSE array_length(v_tables, 1) .. 1 LOOP
      v_table := v_tables[i];
      IF v_table = 'app_settings' THEN
        DELETE FROM public.app_settings WHERE key <> ALL (v_secret_settings);
      ELSE
        EXECUTE format('DELETE FROM public.%I', v_table);
      END IF;
    END LOOP;
  END IF;

  -- Load parent → child
  FOREACH v_table IN ARRAY v_tables LOOP
    v_rows := p_data -> v_table;
    IF v_rows IS NULL OR jsonb_typeof(v_rows) <> 'array' OR jsonb_array_length(v_rows) = 0 THEN
      CONTINUE;
    END IF;

    IF v_table = 'app_settings' THEN
      SELECT coalesce(jsonb_agg(r), '[]'::jsonb) INTO v_rows
      FROM jsonb_array_elements(v_rows) AS r
      WHERE (r ->> 'key') <> ALL (v_secret_settings);
      IF jsonb_array_length(v_rows) = 0 THEN CONTINUE; END IF;
    END IF;

    -- Columns present in the backup ∩ writable (non-generated) columns of the table
    SELECT array_agg(DISTINCT k) INTO v_keys
    FROM jsonb_array_elements(v_rows) AS r, jsonb_object_keys(r) AS k;

    SELECT array_agg(a.attname::text ORDER BY a.attnum) INTO v_cols
    FROM pg_attribute a
    WHERE a.attrelid = format('public.%I', v_table)::regclass
      AND a.attnum > 0 AND NOT a.attisdropped
      AND a.attgenerated = ''
      AND a.attname::text = ANY (v_keys);

    SELECT a.attname::text INTO v_pk
    FROM pg_index ix
    JOIN pg_attribute a ON a.attrelid = ix.indrelid AND a.attnum = ix.indkey[0]
    WHERE ix.indrelid = format('public.%I', v_table)::regclass AND ix.indisprimary;

    IF v_cols IS NULL OR NOT (v_pk = ANY (v_cols)) THEN
      RAISE EXCEPTION 'Rows for % have no primary key column (%)', v_table, v_pk;
    END IF;

    SELECT string_agg(format('%I', c), ', ') INTO v_collist FROM unnest(v_cols) AS c;
    SELECT string_agg(format('%I = EXCLUDED.%I', c, c), ', ') INTO v_update
    FROM unnest(v_cols) AS c WHERE c <> v_pk;

    EXECUTE format(
      'INSERT INTO public.%1$I (%2$s) SELECT %2$s FROM jsonb_populate_recordset(NULL::public.%1$I, $1) '
      || 'ON CONFLICT (%3$I) DO %4$s',
      v_table, v_collist, v_pk,
      CASE WHEN v_update IS NULL THEN 'NOTHING' ELSE 'UPDATE SET ' || v_update END
    ) USING v_rows;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    v_counts := v_counts || jsonb_build_object(v_table, v_count);
  END LOOP;

  -- Move every id sequence past the highest restored id
  FOREACH v_table IN ARRAY v_tables LOOP
    v_seq := NULL;
    IF EXISTS (
      SELECT 1 FROM pg_attribute
      WHERE attrelid = format('public.%I', v_table)::regclass
        AND attname = 'id' AND NOT attisdropped
    ) THEN
      v_seq := pg_get_serial_sequence(format('public.%I', v_table), 'id');
    END IF;
    IF v_seq IS NOT NULL THEN
      EXECUTE format(
        'SELECT setval(%L, COALESCE((SELECT max(id) FROM public.%I), 0) + 1, false)',
        v_seq, v_table
      );
    END IF;
  END LOOP;

  RETURN jsonb_build_object('mode', p_mode, 'rows', v_counts);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.admin_restore_backup(jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_restore_backup(jsonb, text) TO authenticated;

COMMENT ON FUNCTION public.admin_restore_backup(jsonb, text) IS
  'Admin-only, single-transaction restore of a Nexo backup (modes: upsert | replace). Called from components/BackupRestore.tsx.';
