'use client'

import { useState, useRef, useCallback, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'
import { btnPrimary, btnSecondary, btnDanger, tableWrapCls, pagePadCls } from '@/lib/cx'
import PageHeader from './PageHeader'

// ─── Types ────────────────────────────────────────────────────────────────────

interface BackupMeta {
  version: string
  created_at: string
  created_by_email: string
  tables: string[]
  row_counts: Record<string, number>
}

interface BackupFile {
  meta: BackupMeta
  data: Record<string, any[]>
}

type ImportMode = 'upsert' | 'replace'
type TableStatus = 'pending' | 'running' | 'done' | 'error' | 'skipped'

interface TableProgress {
  status: TableStatus
  processed: number
  total: number
  error?: string
}

// ─── Tables config — ลำดับ dependency (parent ก่อน child) ──────────────────
// Keep in sync with v_tables in public.admin_restore_backup()
// (supabase/migrations/20261208120000_admin_restore_backup_rpc.sql)

const BACKUP_TABLES = [
  { name: 'categories',             label: 'Categories',        pk: 'id' },
  { name: 'content_types',          label: 'Content Types',     pk: 'id' },
  { name: 'app_settings',           label: 'App Settings',      pk: 'key' },
  { name: 'customers',              label: 'Customers',         pk: 'id' },
  { name: 'products',               label: 'Products',          pk: 'id' },
  { name: 'product_briefs',         label: 'Product Briefs',    pk: 'id' },
  { name: 'product_features',       label: 'Product Features',  pk: 'id' },
  { name: 'contents',               label: 'Contents',          pk: 'id' },
  { name: 'content_assets',         label: 'Content Assets',    pk: 'id' },
  { name: 'content_assignment_log', label: 'Assignment Log',    pk: 'id' },
  { name: 'ads',                    label: 'Ads',               pk: 'id' },
  { name: 'ad_contents',            label: 'Ad ↔ Content',      pk: 'id' },
  { name: 'sales',                  label: 'Sales',             pk: 'id' },
  { name: 'leads',                  label: 'Leads',             pk: 'id' },
  { name: 'orders',                 label: 'Orders',            pk: 'id' },
]

// Secrets never leave the database in a backup file (and a restore never overwrites them)
const SECRET_SETTING_KEYS = ['resend_api_key']

const BACKUP_VERSION = '2.0'
const PAGE_SIZE = 1000  // PostgREST returns at most 1000 rows per request — page through

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('th-TH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

// ─── Icons ────────────────────────────────────────────────────────────────────

function IconDownload() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  )
}

function IconUpload() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="17 8 12 3 7 8"/>
      <line x1="12" y1="3" x2="12" y2="15"/>
    </svg>
  )
}

function IconShield() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  )
}

function IconRefresh() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="23 4 23 10 17 10"/>
      <polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  )
}

function IconCheck() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  )
}

function IconX() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  )
}

function IconFile() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/>
      <polyline points="13 2 13 9 20 9"/>
    </svg>
  )
}

function Spinner({ size = 14 }: { size?: number }) {
  return (
    <svg className="animate-spin" width={size} height={size} viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity=".25"/>
      <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
    </svg>
  )
}

// ─── Section wrapper (matches Settings.tsx style) ─────────────────────────────

function Section({ icon, title, description, children }: {
  icon: React.ReactNode; title: string; description?: string; children: React.ReactNode
}) {
  return (
    <div className={tableWrapCls}>
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center gap-3">
        <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">{title}</h2>
          {description && <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{description}</p>}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

// ─── Status badge for progress table ─────────────────────────────────────────

function StatusBadge({ status }: { status: TableStatus }) {
  if (status === 'pending')  return <span className="text-xs text-[var(--color-text-faint)]">รอดำเนินการ</span>
  if (status === 'running')  return <span className="flex items-center gap-1 text-xs text-[var(--color-accent-text)]"><Spinner size={12} />กำลังทำ...</span>
  if (status === 'done')     return <span className="flex items-center gap-1 text-xs text-[var(--color-success)]"><IconCheck />สำเร็จ</span>
  if (status === 'error')    return <span className="flex items-center gap-1 text-xs text-[var(--color-danger)]"><IconX />ผิดพลาด</span>
  if (status === 'skipped')  return <span className="text-xs text-[var(--color-text-faint)]">ข้ามไป</span>
  return null
}

// ─── Export Section ───────────────────────────────────────────────────────────

function ExportSection() {
  const supabase = createClient()
  const me = useProfile()
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState<Record<string, TableProgress>>({})
  const [lastExport, setLastExport] = useState<{ time: string; size: string } | null>(null)

  const handleExport = useCallback(async () => {
    setExporting(true)
    setProgress({})

    const data: Record<string, any[]> = {}
    const rowCounts: Record<string, number> = {}
    const init: Record<string, TableProgress> = {}
    BACKUP_TABLES.forEach(t => {
      init[t.name] = { status: 'pending', processed: 0, total: 0 }
    })
    setProgress(init)

    try {
      const failed: string[] = []

      for (const { name, pk } of BACKUP_TABLES) {
        setProgress(prev => ({ ...prev, [name]: { ...prev[name], status: 'running' } }))

        // Page through the table — a single select is capped at 1000 rows by PostgREST
        let fetched: Record<string, unknown>[] = []
        let fetchError: string | undefined
        for (let from = 0; ; from += PAGE_SIZE) {
          let query = supabase
            .from(name)
            .select('*')
            .order(pk, { ascending: true })
            .range(from, from + PAGE_SIZE - 1)
          if (name === 'app_settings') {
            query = query.not('key', 'in', `(${SECRET_SETTING_KEYS.join(',')})`)
          }
          const { data: page, error } = await query
          if (error) { fetchError = error.message; break }
          fetched = fetched.concat(page ?? [])
          setProgress(prev => ({ ...prev, [name]: { status: 'running', processed: fetched.length, total: fetched.length } }))
          if (!page || page.length < PAGE_SIZE) break
        }

        if (fetchError) {
          setProgress(prev => ({
            ...prev,
            [name]: { status: 'error', processed: 0, total: 0, error: fetchError },
          }))
          failed.push(name)
          continue
        }

        data[name] = fetched
        rowCounts[name] = fetched.length
        setProgress(prev => ({
          ...prev,
          [name]: { status: 'done', processed: fetched.length, total: fetched.length },
        }))
      }

      // An incomplete backup must never be saved: restoring it in replace mode
      // would be refused, and in upsert mode it would silently miss data.
      if (failed.length > 0) {
        showToast(`Export ไม่สำเร็จ — อ่านตารางไม่ได้: ${failed.join(', ')} (ไม่ได้สร้างไฟล์)`, 'error')
        return
      }

      // Build backup file
      const backup: BackupFile = {
        meta: {
          version: BACKUP_VERSION,
          created_at: new Date().toISOString(),
          created_by_email: me.email,
          tables: BACKUP_TABLES.map(t => t.name),
          row_counts: rowCounts,
        },
        data,
      }

      const json = JSON.stringify(backup, null, 2)
      const blob = new Blob([json], { type: 'application/json' })
      const url  = URL.createObjectURL(blob)
      const a    = document.createElement('a')
      const ts   = new Date().toISOString().slice(0, 16).replace('T', '_').replace(':', '-')
      a.href     = url
      a.download = `nexo-backup-${ts}.json`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)

      const totalRows = Object.values(rowCounts).reduce((s, n) => s + n, 0)
      const sz = fileSize(blob.size)
      setLastExport({ time: new Date().toLocaleString('th-TH'), size: sz })
      showToast(`Export สำเร็จ — ${totalRows.toLocaleString()} รายการ (${sz})`)
    } catch (err: any) {
      showToast(err?.message ?? 'Export ล้มเหลว', 'error')
    } finally {
      setExporting(false)
    }
  }, [supabase, me.email])

  const totalRows = Object.values(progress).reduce((s, p) => s + p.processed, 0)
  const doneCount = Object.values(progress).filter(p => p.status === 'done').length
  const hasProgress = Object.keys(progress).length > 0

  return (
    <Section
      icon={<IconDownload />}
      title="สำรองข้อมูล (Export)"
      description="ดาวน์โหลดข้อมูลทุก table เป็นไฟล์ JSON"
    >
      <div className="space-y-4">

        {/* Summary cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {BACKUP_TABLES.map(t => {
            const p = progress[t.name]
            const statusColor =
              !p                    ? 'border-[var(--color-border-soft)] bg-[var(--color-canvas)] text-[var(--color-text-faint)]' :
              p.status === 'done'   ? 'border-[var(--color-success-soft)] bg-[var(--color-success-soft)] text-[var(--color-success)]' :
              p.status === 'error'  ? 'border-[var(--color-danger-soft)] bg-[var(--color-danger-soft)] text-[var(--color-danger)]' :
              p.status === 'running'? 'border-[var(--color-accent-soft)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]' :
              'border-[var(--color-border-soft)] bg-[var(--color-canvas)] text-[var(--color-text-faint)]'
            return (
              <div key={t.name} className={`rounded-[var(--radius-md)] border px-3 py-2.5 transition-colors ${statusColor}`}>
                <p className="text-[11px] font-semibold uppercase tracking-wide opacity-70">{t.label}</p>
                <p className="text-lg font-bold tabular-nums mt-0.5">
                  {p?.processed.toLocaleString() ?? '—'}
                </p>
                <p className="text-[10px] opacity-60">รายการ</p>
              </div>
            )
          })}
        </div>

        {/* Progress bar */}
        {hasProgress && (
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[var(--color-text-muted)]">
              <span>{doneCount}/{BACKUP_TABLES.length} tables</span>
              <span>{totalRows.toLocaleString()} รายการ</span>
            </div>
            <div className="h-1.5 bg-[var(--color-surface)] rounded-full overflow-hidden">
              <div
                className="h-full bg-[var(--color-accent-soft)] rounded-full transition-all duration-300"
                style={{ width: `${BACKUP_TABLES.length > 0 ? (doneCount / BACKUP_TABLES.length) * 100 : 0}%` }}
              />
            </div>
          </div>
        )}

        {/* Error list */}
        {hasProgress && Object.entries(progress).some(([, p]) => p.status === 'error') && (
          <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] p-3 space-y-1">
            {Object.entries(progress)
              .filter(([, p]) => p.status === 'error')
              .map(([name, p]) => (
                <p key={name} className="text-xs text-[var(--color-danger)]">
                  <span className="font-semibold">{name}:</span> {p.error}
                </p>
              ))}
          </div>
        )}

        {/* Last export info */}
        {lastExport && (
          <p className="text-xs text-[var(--color-text-faint)]">
            Export ล่าสุด: {lastExport.time} · {lastExport.size}
          </p>
        )}

        {/* CTA */}
        <div className="pt-1">
          <button
            onClick={handleExport}
            disabled={exporting}
            className={`${btnPrimary} ${exporting ? 'opacity-60 cursor-not-allowed' : ''}`}
          >
            {exporting ? <Spinner /> : <IconDownload />}
            {exporting ? 'กำลัง Export...' : 'Export ทั้งหมด'}
          </button>
        </div>
      </div>
    </Section>
  )
}

// ─── Import Section ───────────────────────────────────────────────────────────

function ImportSection() {
  const supabase = createClient()
  const fileRef  = useRef<HTMLInputElement>(null)

  const [file, setFile]       = useState<File | null>(null)
  const [backup, setBackup]   = useState<BackupFile | null>(null)
  const [parseError, setParseError] = useState('')
  const [mode, setMode]       = useState<ImportMode>('upsert')
  const [importing, setImporting]   = useState(false)
  const [progress, setProgress]     = useState<Record<string, TableProgress>>({})
  const [confirmed, setConfirmed]   = useState(false)
  const [done, setDone]       = useState(false)

  // Replace mode clears every table, so it is only allowed with a complete backup
  // (older v1.0 files lack content_assets, ad_contents, assignment log, …).
  const missingTables = useMemo(
    () => backup ? BACKUP_TABLES.filter(t => !Array.isArray(backup.data[t.name])).map(t => t.label) : [],
    [backup],
  )

  function resetFile() {
    setFile(null)
    setBackup(null)
    setParseError('')
    setProgress({})
    setConfirmed(false)
    setDone(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    setFile(f)
    setParseError('')
    setBackup(null)
    setConfirmed(false)
    setDone(false)

    const reader = new FileReader()
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target?.result as string) as BackupFile
        // Basic validation
        if (!parsed.meta || !parsed.data || !parsed.meta.version) {
          setParseError('ไฟล์ไม่ถูกต้อง — ต้องเป็น Nexo backup file เท่านั้น')
          return
        }
        setBackup(parsed)
      } catch {
        setParseError('อ่านไฟล์ไม่สำเร็จ — ตรวจสอบว่าเป็นไฟล์ JSON ที่ถูกต้อง')
      }
    }
    reader.readAsText(f)
  }

  const handleImport = useCallback(async () => {
    if (!backup) return
    if (mode === 'replace' && missingTables.length > 0) return
    setImporting(true)
    setDone(false)

    // Only send the tables the restore function knows; it validates again server-side.
    const payload: Record<string, unknown[]> = {}
    const init: Record<string, TableProgress> = {}
    BACKUP_TABLES.forEach(t => {
      const rows = backup.data[t.name]
      if (Array.isArray(rows)) payload[t.name] = rows
      const total = rows?.length ?? 0
      init[t.name] = total === 0 && mode !== 'replace'
        ? { status: 'skipped', processed: 0, total: 0 }
        : { status: 'running', processed: 0, total }
    })
    setProgress(init)

    try {
      // One RPC = one database transaction: either every table is restored or nothing changes.
      const { data: result, error } = await supabase.rpc('admin_restore_backup', {
        p_data: payload,
        p_mode: mode,
      })

      if (error) {
        setProgress(prev => {
          const next = { ...prev }
          for (const k of Object.keys(next)) {
            if (next[k].status === 'running') next[k] = { ...next[k], status: 'error', processed: 0, error: error.message }
          }
          return next
        })
        showToast(`Import ไม่สำเร็จ — ไม่มีข้อมูลใดถูกเปลี่ยน: ${error.message}`, 'error')
        return
      }

      const restored = (result as { rows?: Record<string, number> } | null)?.rows ?? {}
      setProgress(prev => {
        const next = { ...prev }
        for (const k of Object.keys(next)) {
          if (next[k].status === 'running') {
            const n = restored[k] ?? 0
            next[k] = { status: 'done', processed: n, total: next[k].total }
          }
        }
        return next
      })
      setDone(true)
      const tableCount = Object.keys(restored).length
      showToast(`Import สำเร็จ — ${tableCount} tables`)
    } catch (err: any) {
      showToast(err?.message ?? 'Import ล้มเหลว', 'error')
    } finally {
      setImporting(false)
      setDone(true)
    }
  }, [backup, mode, supabase, missingTables])

  const totalBackupRows = backup
    ? Object.values(backup.meta.row_counts).reduce((s, n) => s + n, 0)
    : 0

  const doneCount  = Object.values(progress).filter(p => p.status === 'done').length
  const errorCount = Object.values(progress).filter(p => p.status === 'error').length
  const totalTableCount = Object.keys(progress).filter(k => progress[k].status !== 'skipped').length
  const hasProgress = Object.keys(progress).length > 0

  return (
    <Section
      icon={<IconUpload />}
      title="กู้คืนข้อมูล (Import)"
      description="อัปโหลดไฟล์ backup JSON เพื่อกู้คืนหรืออัปเดตข้อมูล"
    >
      <div className="space-y-4">

        {/* File picker */}
        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            className="hidden"
            id="backup-file-input"
          />
          {!file ? (
            <label
              htmlFor="backup-file-input"
              className="flex flex-col items-center justify-center gap-3 border-2 border-dashed border-[var(--color-border)] rounded-[var(--radius-lg)] p-8 cursor-pointer hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]/40 transition-colors group"
            >
              <div className="w-12 h-12 rounded-[var(--radius-lg)] bg-[var(--color-surface)] group-hover:bg-[var(--color-accent-soft)] flex items-center justify-center transition-colors text-[var(--color-text-faint)] group-hover:text-[var(--color-accent-text)]">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                  <polyline points="17 8 12 3 7 8"/>
                  <line x1="12" y1="3" x2="12" y2="15"/>
                </svg>
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-[var(--color-text)] group-hover:text-[var(--color-accent-text)]">เลือกไฟล์ Backup</p>
                <p className="text-xs text-[var(--color-text-faint)] mt-0.5">รองรับเฉพาะ .json ที่ export จาก Nexo เท่านั้น</p>
              </div>
            </label>
          ) : (
            <div className="flex items-center gap-3 border border-[var(--color-border)] rounded-[var(--radius-md)] px-4 py-3 bg-[var(--color-canvas)]">
              <div className="text-[var(--color-accent-text)] shrink-0"><IconFile /></div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-[var(--color-text)] truncate">{file.name}</p>
                <p className="text-xs text-[var(--color-text-faint)]">{fileSize(file.size)}</p>
              </div>
              {!importing && (
                <button onClick={resetFile} className="text-[var(--color-text-faint)] hover:text-[var(--color-danger)] transition-colors p-1 shrink-0">
                  <IconX />
                </button>
              )}
            </div>
          )}
          {parseError && (
            <p className="mt-2 text-xs text-[var(--color-danger)]">{parseError}</p>
          )}
        </div>

        {/* Backup preview */}
        {backup && !hasProgress && (
          <div className="border border-[var(--color-border-soft)] rounded-[var(--radius-lg)] overflow-hidden">
            {/* Meta header */}
            <div className="bg-[var(--color-canvas)] px-4 py-3 border-b border-[var(--color-border-soft)]">
              <p className="text-xs font-semibold text-[var(--color-text)]">ข้อมูล Backup</p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1.5">
                <span className="text-xs text-[var(--color-text-muted)]">📅 {formatDate(backup.meta.created_at)}</span>
                <span className="text-xs text-[var(--color-text-muted)]">👤 {backup.meta.created_by_email}</span>
                <span className="text-xs text-[var(--color-text-muted)]">📦 v{backup.meta.version}</span>
                <span className="text-xs font-semibold text-[var(--color-accent-text)]">
                  {totalBackupRows.toLocaleString()} รายการรวม
                </span>
              </div>
            </div>

            {/* Table breakdown */}
            <div className="divide-y divide-[var(--color-border-soft)]">
              {BACKUP_TABLES.map(t => {
                const count = backup.meta.row_counts[t.name] ?? backup.data[t.name]?.length ?? 0
                return (
                  <div key={t.name} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-sm text-[var(--color-text-muted)]">{t.label}</span>
                    <span className={`text-sm font-semibold tabular-nums ${count === 0 ? 'text-[var(--color-text-faint)]' : 'text-[var(--color-text)]'}`}>
                      {count.toLocaleString()}
                    </span>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Import mode selector */}
        {backup && !hasProgress && (
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">โหมด Import</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Upsert */}
              <label className={`flex items-start gap-3 border-2 rounded-[var(--radius-md)] p-3.5 cursor-pointer transition-colors ${
                mode === 'upsert' ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]/50' : 'border-[var(--color-border)] hover:border-[var(--color-border)]'
              }`}>
                <input
                  type="radio" name="import-mode" value="upsert"
                  checked={mode === 'upsert'} onChange={() => setMode('upsert')}
                  className="mt-0.5 accent-[var(--color-accent)]"
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">Upsert (แนะนำ)</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                    เพิ่มข้อมูลใหม่ + อัปเดตรายการที่มีอยู่ตาม ID — ไม่ลบข้อมูลเดิมที่ไม่มีในไฟล์
                  </p>
                </div>
              </label>
              {/* Replace */}
              <label className={`flex items-start gap-3 border-2 rounded-[var(--radius-md)] p-3.5 cursor-pointer transition-colors ${
                mode === 'replace' ? 'border-[var(--color-danger)] bg-[var(--color-danger-soft)]/50' : 'border-[var(--color-border)] hover:border-[var(--color-border)]'
              }`}>
                <input
                  type="radio" name="import-mode" value="replace"
                  checked={mode === 'replace'} onChange={() => setMode('replace')}
                  className="mt-0.5 accent-[var(--color-danger)]"
                />
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">Replace (ล้างแล้วใส่ใหม่)</p>
                  <p className="text-xs text-[var(--color-text-muted)] mt-0.5 leading-relaxed">
                    ลบข้อมูลเดิมทุกอย่างใน table นั้นก่อน แล้วใส่ข้อมูลจากไฟล์ backup ทั้งหมด
                  </p>
                </div>
              </label>
            </div>
          </div>
        )}

        {/* Replace mode warning */}
        {backup && !hasProgress && mode === 'replace' && (
          <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-4 py-3 space-y-2">
            <p className="text-sm font-semibold text-[var(--color-danger)] flex items-center gap-2">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
              คำเตือน: โหมดนี้จะลบข้อมูลเดิมทั้งหมด
            </p>
            <p className="text-xs text-[var(--color-danger)] leading-relaxed">
              ข้อมูลใน {BACKUP_TABLES.length} tables จะถูกลบก่อน แล้วแทนที่ด้วยข้อมูลจากไฟล์ backup
              ทั้งหมดทำใน transaction เดียว — ถ้ามีข้อผิดพลาด ข้อมูลเดิมจะไม่ถูกแตะเลย
              แต่เมื่อสำเร็จแล้วไม่สามารถ Undo ได้ (ควร Export สำรองข้อมูลปัจจุบันก่อน)
            </p>
            {missingTables.length > 0 && (
              <p className="text-xs font-semibold text-[var(--color-danger)] leading-relaxed">
                ใช้โหมดนี้กับไฟล์นี้ไม่ได้ — ไฟล์ backup ไม่มีตาราง: {missingTables.join(', ')}
                (ไฟล์รุ่นเก่า) กรุณาใช้โหมด Upsert หรือ Export ไฟล์ใหม่
              </p>
            )}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={e => setConfirmed(e.target.checked)}
                className="accent-[var(--color-danger)]"
              />
              <span className="text-xs font-medium text-[var(--color-danger)]">ฉันเข้าใจและยืนยันว่าต้องการล้างข้อมูลเดิม</span>
            </label>
          </div>
        )}

        {/* Import button */}
        {backup && !hasProgress && (
          <div className="flex items-center gap-2 pt-1">
            <button
              onClick={handleImport}
              disabled={importing || (mode === 'replace' && (!confirmed || missingTables.length > 0))}
              className={`${mode === 'replace'
                ? 'flex items-center gap-2 bg-[var(--color-danger)] text-white px-4 py-2.5 rounded-[var(--radius-md)] text-sm font-medium hover:bg-[var(--color-danger)] active:bg-[var(--color-danger-hover,var(--color-danger))] transition-colors shadow-sm'
                : btnPrimary
              } ${(importing || (mode === 'replace' && (!confirmed || missingTables.length > 0))) ? 'opacity-50 cursor-not-allowed' : ''}`}
            >
              {importing ? <Spinner /> : <IconUpload />}
              {importing
                ? 'กำลัง Import...'
                : mode === 'replace'
                  ? 'ล้างแล้ว Import ใหม่'
                  : 'Import ข้อมูล'}
            </button>
            <button onClick={resetFile} className={btnSecondary}>ยกเลิก</button>
          </div>
        )}

        {/* Import progress */}
        {hasProgress && (
          <div className="border border-[var(--color-border-soft)] rounded-[var(--radius-lg)] overflow-hidden">
            <div className="bg-[var(--color-canvas)] px-4 py-2.5 border-b border-[var(--color-border-soft)] flex items-center justify-between">
              <p className="text-xs font-semibold text-[var(--color-text)]">ความคืบหน้า Import</p>
              {!importing && done && (
                <span className={`text-xs font-medium ${errorCount === 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-warning)]'}`}>
                  {errorCount === 0 ? '✓ สำเร็จทั้งหมด' : `${doneCount} สำเร็จ · ${errorCount} ผิดพลาด`}
                </span>
              )}
            </div>

            {/* Overall progress bar */}
            {totalTableCount > 0 && (
              <div className="px-4 py-2.5 border-b border-[var(--color-border-soft)]">
                <div className="flex justify-between text-xs text-[var(--color-text-faint)] mb-1">
                  <span>{doneCount + errorCount}/{totalTableCount} tables</span>
                  <span>
                    {Object.values(progress).reduce((s, p) => s + p.processed, 0).toLocaleString()} รายการ
                  </span>
                </div>
                <div className="h-1.5 bg-[var(--color-surface)] rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${errorCount > 0 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-accent-soft)]'}`}
                    style={{ width: `${totalTableCount > 0 ? ((doneCount + errorCount) / totalTableCount) * 100 : 0}%` }}
                  />
                </div>
              </div>
            )}

            {/* Per-table rows */}
            <div className="divide-y divide-[var(--color-border-soft)]">
              {BACKUP_TABLES.map(t => {
                const p = progress[t.name]
                if (!p) return null
                return (
                  <div key={t.name} className="flex items-center justify-between px-4 py-2.5 gap-3">
                    <span className="text-sm text-[var(--color-text-muted)] w-32 shrink-0">{t.label}</span>
                    <div className="flex-1">
                      {p.status !== 'skipped' && p.total > 0 && (
                        <div className="h-1 bg-[var(--color-surface)] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-200 ${
                              p.status === 'error' ? 'bg-[var(--color-danger)]' :
                              p.status === 'done'  ? 'bg-[var(--color-success)]' : 'bg-[var(--color-accent)]'
                            }`}
                            style={{ width: `${p.total > 0 ? (p.processed / p.total) * 100 : 0}%` }}
                          />
                        </div>
                      )}
                    </div>
                    <span className="text-xs tabular-nums text-[var(--color-text-muted)] w-20 text-right shrink-0">
                      {p.status !== 'skipped' ? `${p.processed.toLocaleString()}/${p.total.toLocaleString()}` : ''}
                    </span>
                    <div className="w-28 shrink-0 text-right">
                      <StatusBadge status={p.status} />
                    </div>
                  </div>
                )
              })}
            </div>

            {/* Error detail */}
            {Object.entries(progress).some(([, p]) => p.status === 'error') && (
              <div className="bg-[var(--color-danger-soft)] border-t border-[var(--color-danger-soft)] px-4 py-3 space-y-1">
                {Object.entries(progress)
                  .filter(([, p]) => p.status === 'error')
                  .map(([name, p]) => (
                    <p key={name} className="text-xs text-[var(--color-danger)]">
                      <span className="font-semibold">{name}:</span> {p.error}
                    </p>
                  ))}
              </div>
            )}
          </div>
        )}

        {/* Done — reset button */}
        {hasProgress && done && !importing && (
          <div>
            <button onClick={resetFile} className={btnSecondary}>
              <IconRefresh />
              Import ใหม่
            </button>
          </div>
        )}

      </div>
    </Section>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function BackupRestore() {
  return (
    <div className={`${pagePadCls} max-w-3xl`}>
      <PageHeader
        eyebrow="จัดการ"
        title="สำรอง / กู้คืนข้อมูล"
        sub="Export ข้อมูลทั้งหมดเป็น JSON และ Import กลับได้ทุกเมื่อ"
      />

      {/* Security notice */}
      <div className="flex items-start gap-3 bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] rounded-[var(--radius-lg)] px-4 py-3.5">
        <div className="text-[var(--color-warning)] mt-0.5 shrink-0"><IconShield /></div>
        <div>
          <p className="text-sm font-semibold text-[var(--color-warning)]">เฉพาะ Admin เท่านั้น</p>
          <p className="text-xs text-[var(--color-warning)] mt-0.5 leading-relaxed">
            ไฟล์ backup มีข้อมูลทั้งหมดในระบบ — เก็บในที่ปลอดภัย อย่าแชร์ไฟล์กับบุคคลที่ไม่มีสิทธิ์
          </p>
        </div>
      </div>

      <ExportSection />
      <ImportSection />
    </div>
  )
}
