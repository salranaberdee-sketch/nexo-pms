# Nexo PMS — Notification Event Catalog & Schema Design

> เฟส 0: สำรวจและวางแผนระบบ Notification Rule Engine
> วันที่สำรวจ: 2024-11-XX

---

## 📋 Executive Summary

จากการสำรวจโค้ดปัจจุบัน พบว่า:

1. **ระบบแจ้งเตือนปัจจุบัน:** ใช้ `showToast()` จาก `components/Toast.tsx` เป็น in-app notification แบบ transient (ไม่มี persistent storage)
2. **การใช้งาน:** มี 40+ จุดที่เรียก `showToast()` กระจายอยู่ใน components ต่างๆ ส่วนใหญ่เป็น feedback หลัง action สำเร็จ/ล้มเหลว
3. **ไม่มีระบบแจ้งเตือนแบบ persistent** (notification inbox, notification center, push notification)
4. **ไม่มี user preference** สำหรับเปิด/ปิดการแจ้งเตือน

**งานที่ต้องทำ:**

- สร้าง Event Catalog ที่ครอบคลุมทุก workflow event
- สร้าง Schema สำหรับ Notification Rule Engine
- ย้าย hardcoded toast calls ไปใช้ Rule Engine
- เพิ่ม persistent notification storage
- เพิ่มหน้า UI สำหรับตั้งค่า (Admin + User)

---

## 🗂️ Event Catalog (Proposal v1)

### หมวด 1: งาน Content Workflow

| Event Key | ชื่อไทย | Trigger Point | Default Audience | Default Channel | Default Priority | Variables |
|---|---|---|---|---|---|---|
| `content.assigned` | มีงานใหม่ที่มอบหมายให้คุณ | มอบหมาย assigned_to, producer, approver, poster | person-role (ผู้ที่ได้รับมอบหมาย) | in-app + push | ต้องลงมือ | {title}, {product_name}, {assigned_by}, {deadline} |
| `content.reassigned` | งานถูกมอบหมายใหม่ให้คุณ | เปลี่ยน assigned_to/producer/approver/poster | person-role (ผู้ใหม่) | in-app + push | ต้องลงมือ | {title}, {previous_owner}, {new_owner}, {reassigned_by} |
| `content.deadline_soon` | งานใกล้ deadline (3 วัน) | Cron check deadline | person-role (assigned_to, producer) | in-app + push | ต้องลงมือ | {title}, {deadline}, {days_left} |
| `content.deadline_today` | งานถึง deadline วันนี้ | Cron check deadline | person-role + role:manager | in-app + push | ต้องลงมือ | {title}, {deadline} |
| `content.overdue` | งานเลยกำหนดส่ง | Cron check deadline | person-role + role:manager + role:admin | in-app + push | ต้องลงมือ | {title}, {deadline}, {days_overdue} |
| `content.status_changed` | สถานะงานเปลี่ยน | UPDATE contents.status | person-role (ผู้เกี่ยวข้องกับงานนั้น) | in-app | แจ้งให้ทราบ | {title}, {old_status}, {new_status}, {changed_by} |
| `content.submitted_for_approval` | งานส่งมารออนุมัติ | status → รออนุมัติ | person-role (approver) | in-app + push | ต้องลงมือ | {title}, {producer}, {file_link} |
| `content.approved` | งานได้รับอนุมัติแล้ว | approver อนุมัติ | person-role (producer, assigned_to) | in-app + push | แจ้งให้ทราบ | {title}, {approver}, {approved_at} |
| `content.rejected` | งานถูกส่งกลับแก้ไข | approver ส่งกลับ | person-role (producer, assigned_to) | in-app + push | ต้องลงมือ | {title}, {approver}, {issues} |
| `content.scheduled` | งานกำหนดวันโพสต์แล้ว | status → กำหนดโพสต์ | person-role (poster) + role:manager | in-app | แจ้งให้ทราบ | {title}, {scheduled_date} |
| `content.post_today` | วันนี้ต้องโพสต์งาน | Cron check scheduled_post_date | person-role (poster) | in-app + push | ต้องลงมือ | {title}, {scheduled_date} |
| `content.posted` | งานโพสต์แล้ว | status → โพสต์แล้ว | person-role (producer, assigned_to, approver) + role:manager | in-app | แจ้งให้ทราบ | {title}, {poster}, {post_link}, {actual_post_date} |
| `content.deleted` | งานถูกลบ | DELETE contents | person-role (producer, assigned_to, approver, poster) + role:manager | in-app | แจ้งให้ทราบ | {title}, {deleted_by} |

### หมวด 2: สินค้า (Products)

| Event Key | ชื่อไทย | Trigger Point | Default Audience | Default Channel | Default Priority | Variables |
|---|---|---|---|---|---|---|
| `product.created` | สินค้าใหม่ถูกสร้าง | INSERT products | role:manager + role:admin + person-role:owner | in-app | แจ้งให้ทราบ | {product_name}, {brand}, {created_by} |
| `product.status_changed` | สถานะสินค้าเปลี่ยน | UPDATE products.status | person-role:owner + role:manager + role:admin | in-app + push | แจ้งให้ทราบ | {product_name}, {old_status}, {new_status}, {changed_by} |
| `product.assigned_owner` | ถูกกำหนดเป็นผู้รับผิดชอบสินค้า | UPDATE products.owner_id | person-role:owner | in-app + push | แจ้งให้ทราบ | {product_name}, {brand}, {assigned_by} |
| `product.deleted` | สินค้าถูกลบ | DELETE products | person-role:owner + role:manager + role:admin | in-app | แจ้งให้ทราบ | {product_name}, {deleted_by} |

### หมวด 3: โฆษณา (Ads)

| Event Key | ชื่อไทย | Trigger Point | Default Audience | Default Channel | Default Priority | Variables |
|---|---|---|---|---|---|---|
| `ad.budget_low` | งบโฆษณาใกล้หมด (<10%) | Cron check budget_remaining | person-role:managed_by + role:manager | in-app + push | ต้องลงมือ | {campaign_name}, {budget_remaining}, {budget_allocated} |
| `ad.budget_depleted` | งบโฆษณาหมดแล้ว | UPDATE ads.budget_spent >= budget_allocated | person-role:managed_by + role:manager + role:admin | in-app + push | ต้องลงมือ | {campaign_name}, {budget_allocated} |
| `ad.campaign_ending_soon` | แคมเปญใกล้ปิด (3 วัน) | Cron check end_date | person-role:managed_by + role:manager | in-app + push | แจ้งให้ทราบ | {campaign_name}, {end_date}, {days_left} |
| `ad.performance_alert` | ผลงานโฆษณาต่ำกว่าเกณฑ์ | Cron check CPL/ROAS | person-role:managed_by + role:manager | in-app + push | แจ้งให้ทราบ | {campaign_name}, {metric}, {threshold}, {actual} |
| `ad.assigned_manager` | ถูกกำหนดเป็นผู้จัดการโฆษณา | UPDATE ads.managed_by_id | person-role:managed_by | in-app + push | แจ้งให้ทราบ | {campaign_name}, {assigned_by} |

### หมวด 4: ยอดขาย (Sales)

| Event Key | ชื่อไทย | Trigger Point | Default Audience | Default Channel | Default Priority | Variables |
|---|---|---|---|---|---|---|
| `sales.target_reached` | ยอดขายถึงเป้าหมายแล้ว | UPDATE sales.actual_sales >= sales_target_amount | person-role:owner (product) + role:manager + role:admin | in-app + push | แจ้งให้ทราบ | {product_name}, {target}, {actual}, {period} |
| `sales.below_target` | ยอดขายต่ำกว่าเป้า (80% ของเวลาผ่านไป) | Cron check actual vs target | person-role:owner + role:manager | in-app + push | แจ้งให้ทราบ | {product_name}, {target}, {actual}, {remaining_days} |
| `sales.period_ending_soon` | ใกล้สิ้นสุดรอบยอดขาย (3 วัน) | Cron check period_end | person-role:owner + role:manager | in-app | แจ้งให้ทราบ | {product_name}, {period_end}, {days_left} |

### หมวด 5: ทีมและบัญชี (Team & Account)

| Event Key | ชื่อไทย | Trigger Point | Default Audience | Default Channel | Default Priority | Variables |
|---|---|---|---|---|---|---|
| `team.user_pending_approval` | มีผู้ใช้ใหม่รออนุมัติ | INSERT profiles (approval_status=pending) | role:admin | in-app + push | ต้องลงมือ | {user_name}, {user_email} |
| `team.user_approved` | บัญชีได้รับอนุมัติแล้ว | UPDATE profiles.approval_status → approved | person-id (user ที่ได้รับอนุมัติ) | in-app + push | แจ้งให้ทราบ | {approved_by} |
| `team.user_rejected` | บัญชีถูกปฏิเสธ | UPDATE profiles.approval_status → rejected | person-id (user ที่ถูกปฏิเสธ) | in-app + push | แจ้งให้ทราบ | {rejected_by}, {reason} |
| `team.role_changed` | บทบาทของคุณเปลี่ยนแล้ว | UPDATE profiles.role | person-id (user ที่ถูกเปลี่ยน) | in-app + push | แจ้งให้ทราบ | {old_role}, {new_role}, {changed_by} |

### หมวด 6: ระบบ (System)

| Event Key | ชื่อไทย | Trigger Point | Default Audience | Default Channel | Default Priority | Variables |
|---|---|---|---|---|---|---|
| `system.backup_completed` | สำรองข้อมูลสำเร็จ | Backup job completed | role:admin | in-app | ข้อมูลทั่วไป | {backup_size}, {backup_time} |
| `system.backup_failed` | สำรองข้อมูลล้มเหลว | Backup job failed | role:admin | in-app + push | ต้องลงมือ | {error_message} |
| `system.maintenance_scheduled` | มีการปิดปรับปรุงระบบ | Admin schedule | all | in-app + push | แจ้งให้ทราบ | {start_time}, {end_time}, {reason} |
| `system.app_updated` | มีเวอร์ชันใหม่ของแอป | Service Worker detected new version | all | in-app | ข้อมูลทั่วไป | {version}, {release_notes_url} |

---

## 🗄️ Schema Design (Proposal v1)

### 1. `notification_event_types` — Event Catalog (single source of truth)

```sql
CREATE TABLE public.notification_event_types (
  event_key TEXT PRIMARY KEY,                -- เช่น 'content.assigned', 'sales.target_reached'
  display_name TEXT NOT NULL,                -- ชื่อภาษาไทย
  category TEXT NOT NULL,                    -- 'content', 'product', 'ad', 'sales', 'team', 'system'
  description TEXT,                          -- อธิบายว่า event นี้เกิดเมื่อไหร่
  default_enabled BOOLEAN DEFAULT TRUE,      -- เปิด/ปิด event นี้ตอนติดตั้งระบบใหม่
  default_audience_type TEXT DEFAULT 'person-role', -- 'person-role', 'role', 'brand', 'all'
  default_audience_config JSONB,             -- {'roles': ['manager'], 'person_roles': ['assigned_to', 'producer']}
  default_channels TEXT[] DEFAULT '{in-app}', -- ['in-app', 'push', 'email']
  default_priority TEXT DEFAULT 'info',      -- 'action', 'notify', 'info'
  default_visibility TEXT DEFAULT 'shared',  -- 'private', 'shared'
  available_variables TEXT[],                -- ['title', 'deadline', 'assigned_by', ...]
  template_thai TEXT,                        -- เทมเพลตข้อความภาษาไทย (ใช้ {variable})
  template_english TEXT,                     -- เทมเพลตภาษาอังกฤษ (อนาคต)
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index
CREATE INDEX idx_notification_event_types_category ON notification_event_types(category);
CREATE INDEX idx_notification_event_types_enabled ON notification_event_types(default_enabled);
```

### 2. `notification_rules` — Admin-level global rules

```sql
CREATE TABLE public.notification_rules (
  id BIGSERIAL PRIMARY KEY,
  event_key TEXT NOT NULL REFERENCES notification_event_types(event_key) ON DELETE CASCADE,
  
  -- Enable/Disable
  enabled BOOLEAN DEFAULT TRUE,
  
  -- Audience (who receives)
  audience_type TEXT NOT NULL DEFAULT 'person-role', -- 'person-role', 'role', 'brand', 'person-ids', 'all'
  audience_config JSONB,                -- {'roles': [...], 'person_roles': [...], 'brands': [...], 'person_ids': [...]}
  
  -- Channels (how they receive)
  channels TEXT[] DEFAULT '{in-app}',   -- ['in-app', 'push', 'email']
  
  -- Priority & Visibility
  priority TEXT DEFAULT 'info',         -- 'action', 'notify', 'info'
  visibility TEXT DEFAULT 'shared',     -- 'private', 'shared'
  
  -- Conditions (when to send)
  conditions JSONB,                     -- {'brands': [...], 'statuses': [...], 'deadline_days': 3, ...}
  
  -- Lock (can users override?)
  locked BOOLEAN DEFAULT FALSE,         -- TRUE = ผู้ใช้ไม่สามารถเปลี่ยนได้
  
  -- Message Template (admin can override default)
  template_override TEXT,               -- NULL = ใช้ default จาก event_types
  
  -- Digest / Cooldown
  digest_mode TEXT DEFAULT 'immediate', -- 'immediate', 'hourly', 'daily'
  cooldown_seconds INTEGER DEFAULT 0,   -- กัน spam (เช่น 3600 = 1 ชั่วโมง)
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(event_key) -- แต่ละ event มี rule เดียว (ไม่ซ้ำ)
);

-- Indexes
CREATE INDEX idx_notification_rules_event_key ON notification_rules(event_key);
CREATE INDEX idx_notification_rules_enabled ON notification_rules(enabled);
```

### 3. `notification_role_defaults` — Role-level defaults

```sql
CREATE TABLE public.notification_role_defaults (
  id BIGSERIAL PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin','manager','editor','viewer')),
  event_key TEXT NOT NULL REFERENCES notification_event_types(event_key) ON DELETE CASCADE,
  
  -- Override channels สำหรับ role นี้
  channels TEXT[] DEFAULT '{in-app}',
  
  -- Override priority สำหรับ role นี้
  priority TEXT,                        -- NULL = ใช้จาก notification_rules
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(role, event_key)
);

-- Index
CREATE INDEX idx_notification_role_defaults_role ON notification_role_defaults(role);
CREATE INDEX idx_notification_role_defaults_event ON notification_role_defaults(event_key);
```

### 4. `notification_user_prefs` — User-level preferences

```sql
CREATE TABLE public.notification_user_prefs (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL REFERENCES notification_event_types(event_key) ON DELETE CASCADE,
  
  -- Enable/Disable (เฉพาะ event ที่ไม่ถูก lock)
  enabled BOOLEAN DEFAULT TRUE,
  
  -- Override channels
  channels TEXT[] DEFAULT '{in-app}',
  
  -- Quiet Hours (เช่น 22:00 - 08:00 ไม่ส่ง push)
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  
  -- Mute ชั่วคราว
  muted_until TIMESTAMPTZ,              -- NULL = ไม่ mute, หรือกำหนดเวลาที่ unmute
  
  -- Mute ต่อ content / brand
  muted_content_ids BIGINT[],           -- ไม่รับแจ้งเตือนจาก content ไหนบ้าง
  muted_brands TEXT[],                  -- ไม่รับแจ้งเตือนจาก brand ไหนบ้าง
  
  -- Device-specific (อนาคต)
  device_config JSONB,                  -- {'mobile': {channels: ['push']}, 'desktop': {channels: ['in-app']}}
  
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(user_id, event_key)
);

-- Indexes
CREATE INDEX idx_notification_user_prefs_user ON notification_user_prefs(user_id);
CREATE INDEX idx_notification_user_prefs_event ON notification_user_prefs(event_key);
CREATE INDEX idx_notification_user_prefs_muted_until ON notification_user_prefs(muted_until);
```

### 5. `notifications` — Persistent notification storage

```sql
CREATE TABLE public.notifications (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  event_key TEXT NOT NULL REFERENCES notification_event_types(event_key) ON DELETE CASCADE,
  
  -- Message & Metadata
  title TEXT NOT NULL,                  -- หัวข้อแจ้งเตือน
  message TEXT NOT NULL,                -- ข้อความเต็ม (rendered จาก template)
  priority TEXT DEFAULT 'info',         -- 'action', 'notify', 'info'
  visibility TEXT DEFAULT 'shared',     -- 'private', 'shared'
  
  -- Channels sent
  channels_sent TEXT[],                 -- ['in-app', 'push'] — บันทึกว่าส่งผ่านช่องทางไหนบ้าง
  
  -- Related entity (สำหรับ deep link)
  entity_type TEXT,                     -- 'content', 'product', 'ad', 'sales', 'profile'
  entity_id BIGINT,                     -- ID ของ entity
  
  -- Audience Snapshot (สำหรับ debug)
  audience_rule_snapshot JSONB,         -- บันทึกว่าถูกส่งเพราะ rule ไหน + audience config
  
  -- Read status
  read_at TIMESTAMPTZ,                  -- NULL = ยังไม่อ่าน
  dismissed_at TIMESTAMPTZ,             -- NULL = ยังไม่ dismiss
  
  -- Action (เช่น "อนุมัติ", "ดูรายละเอียด")
  action_label TEXT,
  action_url TEXT,
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_notifications_user_id ON notifications(user_id);
CREATE INDEX idx_notifications_event_key ON notifications(event_key);
CREATE INDEX idx_notifications_read_at ON notifications(read_at);
CREATE INDEX idx_notifications_created_at ON notifications(created_at DESC);
CREATE INDEX idx_notifications_entity ON notifications(entity_type, entity_id);
CREATE INDEX idx_notifications_unread ON notifications(user_id) WHERE read_at IS NULL; -- Partial index for unread count
```

### 6. `notification_settings_audit` — Audit log for settings changes

```sql
CREATE TABLE public.notification_settings_audit (
  id BIGSERIAL PRIMARY KEY,
  changed_by UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  
  -- What changed
  change_type TEXT NOT NULL,            -- 'rule', 'role_default', 'user_pref'
  event_key TEXT,                       -- NULL = global setting
  affected_user_id UUID REFERENCES profiles(id) ON DELETE CASCADE, -- NULL = admin rule change
  
  -- Before / After
  before_value JSONB,
  after_value JSONB,
  
  -- Context
  change_reason TEXT,                   -- เช่น "ผู้ใช้ปิด push notification เอง"
  
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_notification_settings_audit_changed_by ON notification_settings_audit(changed_by);
CREATE INDEX idx_notification_settings_audit_event_key ON notification_settings_audit(event_key);
CREATE INDEX idx_notification_settings_audit_created_at ON notification_settings_audit(created_at DESC);
```

---

## 🔐 RLS Policies (Draft)

### `notification_event_types` — ทุกคนอ่านได้, แต่เพิ่ม/แก้เฉพาะ admin

```sql
ALTER TABLE notification_event_types ENABLE ROW LEVEL SECURITY;

-- SELECT: ทุกคนอ่านได้ (authenticated)
CREATE POLICY "View event types" ON notification_event_types
  FOR SELECT TO authenticated
  USING (true);

-- INSERT/UPDATE/DELETE: เฉพาะ admin
CREATE POLICY "Manage event types" ON notification_event_types
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ));
```

### `notification_rules` — ทุกคนอ่านได้, แก้เฉพาะ admin

```sql
ALTER TABLE notification_rules ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View notification rules" ON notification_rules
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Manage notification rules" ON notification_rules
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ));
```

### `notification_role_defaults` — ทุกคนอ่านได้, แก้เฉพาะ admin

```sql
ALTER TABLE notification_role_defaults ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View role defaults" ON notification_role_defaults
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Manage role defaults" ON notification_role_defaults
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ));
```

### `notification_user_prefs` — เห็นได้เฉพาะของตัวเอง, แก้ได้เฉพาะของตัวเอง

```sql
ALTER TABLE notification_user_prefs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own prefs" ON notification_user_prefs
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Manage own prefs" ON notification_user_prefs
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
```

### `notifications` — เห็นได้เฉพาะของตัวเอง

```sql
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "View own notifications" ON notifications
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Admin สามารถ INSERT notifications (เมื่อ trigger เกิด)
CREATE POLICY "System insert notifications" ON notifications
  FOR INSERT TO authenticated
  WITH CHECK (true); -- จะให้ backend service insert ผ่าน service role key

-- User สามารถ UPDATE read_at / dismissed_at ของตัวเอง
CREATE POLICY "User mark read/dismissed" ON notifications
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

-- ห้าม DELETE (เก็บไว้เพื่อ audit)
-- หรือให้ admin ลบได้หลังระยะเวลาหนึ่ง (90 วัน?)
```

### `notification_settings_audit` — Admin อ่านได้ทั้งหมด, user อ่านได้เฉพาะของตัวเอง

```sql
ALTER TABLE notification_settings_audit ENABLE ROW LEVEL SECURITY;

-- Admin ดูได้ทั้งหมด
CREATE POLICY "Admin view all audit" ON notification_settings_audit
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM profiles
    WHERE id = (SELECT auth.uid())
    AND role = 'admin'
    AND approval_status = 'approved'
  ));

-- User ดูได้เฉพาะ audit ที่เกี่ยวกับตัวเอง
CREATE POLICY "User view own audit" ON notification_settings_audit
  FOR SELECT TO authenticated
  USING (affected_user_id = (SELECT auth.uid()) OR changed_by = (SELECT auth.uid()));

-- INSERT audit ผ่าน trigger/function เท่านั้น (ไม่ให้ user insert เอง)
-- จะใช้ service role key
```

---

## 🎯 Event Trigger Points (Implementation Guide)

### Content Workflow Events

| Event Key | Trigger Location | Implementation |
|---|---|---|
| `content.assigned` | `useTaskActions.ts` → `handleReassign()` | หลัง `UPDATE contents SET assigned_to_id = ...` เรียก `insertNotification()` |
| `content.deadline_soon` | Cron job (Supabase Edge Function หรือ external scheduler) | SELECT contents WHERE deadline BETWEEN NOW() AND NOW() + INTERVAL '3 days' |
| `content.submitted_for_approval` | `useTaskActions.ts` → `handleAdvance()` เมื่อ `nextStatus = 'รออนุมัติ'` | หลัง UPDATE status เรียก `insertNotification(approver_id)` |
| `content.approved` | `useTaskActions.ts` → `handleAdvance()` เมื่อ `role = 'approver'` | หลัง UPDATE status → 'อนุมัติแล้ว' |
| `content.rejected` | `useTaskActions.ts` → `handleReject()` | หลัง UPDATE status → 'ผลิตอยู่' + issues |
| `content.posted` | `useTaskActions.ts` → `handleAdvance()` เมื่อ `nextStatus = 'โพสต์แล้ว'` | หลัง UPDATE status |

### Product Events

| Event Key | Trigger Location | Implementation |
|---|---|---|
| `product.created` | `Products.tsx` → `saveAdd()` | หลัง `INSERT products` |
| `product.status_changed` | `Products.tsx` → `saveEdit()` | หลัง `UPDATE products.status` ถ้า status เปลี่ยน |
| `product.assigned_owner` | `Products.tsx` → `saveEdit()` | หลัง `UPDATE products.owner_id` ถ้า owner เปลี่ยน |

### Ad Events

| Event Key | Trigger Location | Implementation |
|---|---|---|
| `ad.budget_low` | Cron job | SELECT ads WHERE budget_remaining < (budget_allocated * 0.1) |
| `ad.budget_depleted` | Cron job หรือ trigger หลัง UPDATE | SELECT ads WHERE budget_spent >= budget_allocated |

### Sales Events

| Event Key | Trigger Location | Implementation |
|---|---|---|
| `sales.target_reached` | `Sales.tsx` → inline edit หลัง UPDATE | ถ้า actual_sales >= sales_target_amount |

### Team Events

| Event Key | Trigger Location | Implementation |
|---|---|---|
| `team.user_pending_approval` | Supabase trigger `handle_new_user()` | หลัง INSERT profiles (approval_status='pending') |
| `team.user_approved` | `Team.tsx` → handleApprove() | หลัง UPDATE profiles.approval_status → 'approved' |
| `team.role_changed` | `Team.tsx` → handleChangeRole() | หลัง UPDATE profiles.role |

---

## 🛠️ Implementation Checklist (เฟส 1-2)

### เฟส 1: Schema + Seed Data

- [ ] สร้าง migration `create_notification_tables.sql`
  - [ ] notification_event_types
  - [ ] notification_rules
  - [ ] notification_role_defaults
  - [ ] notification_user_prefs
  - [ ] notifications
  - [ ] notification_settings_audit
- [ ] สร้าง RLS policies ทุก table
- [ ] Seed `notification_event_types` ตาม Event Catalog
- [ ] Seed `notification_rules` default สำหรับ event ที่สำคัญ
- [ ] Seed `notification_role_defaults` สำหรับแต่ละ role
- [ ] สร้าง TypeScript types (`src/types/database.ts`)

### เฟส 2: Rule Engine Function

- [ ] สร้าง `lib/notification-engine.ts`
  - [ ] `resolveNotificationPreference(eventKey, recipientId, context)`
  - [ ] `insertNotification(eventKey, recipientIds, variables, entityType, entityId)`
  - [ ] `renderTemplate(template, variables)`
  - [ ] `resolveAudience(audienceConfig, context)` — แปลง config เป็น user IDs
- [ ] Unit tests สำหรับ resolveNotificationPreference
  - [ ] Admin ปิด event → user ไม่ได้รับ
  - [ ] Event locked → user ไม่สามารถปิดเอง
  - [ ] User mute → ไม่ได้รับจนกว่า mute หมดเวลา
  - [ ] Quiet hours → ไม่ส่ง push ในช่วงเวลานั้น
  - [ ] Cooldown → ไม่ส่งซ้ำภายใน N วินาที

### เฟส 3: Migrate Existing Toast Calls

- [ ] อ่านทุกจุดที่เรียก `showToast()` (40+ จุด)
- [ ] แยกเป็น 2 กลุ่ม:
  - [ ] **Action feedback** (เช่น "บันทึกแล้ว", "ลบแล้ว") → เก็บเป็น toast (transient) ไม่ต้องผ่าน rule engine
  - [ ] **Workflow event** (เช่น "งานใหม่", "รออนุมัติ", "เลย deadline") → ย้ายไปใช้ `insertNotification()`
- [ ] แทนที่ workflow toast calls ด้วย `insertNotification()`
- [ ] ตรวจสอบว่าไม่มี hardcoded notification เหลือ

### เฟส 4: UI — Admin Settings

- [ ] สร้าง `components/NotificationSettings.tsx` (Admin only)
  - [ ] ตารางแยกหมวดตาม category
  - [ ] แต่ละ row: toggle เปิด/ปิด, ผู้รับ, ช่องทาง, ล็อก, ปุ่มแก้
  - [ ] Modal แก้ rule รายละเอียด (audience, conditions, template, digest, cooldown)
  - [ ] ปุ่ม "ทดสอบส่ง" (ส่งให้ตัวเอง)
  - [ ] Preview ผู้รับ (แสดงว่าใครจะได้รับถ้า event เกิดขึ้น)
- [ ] เพิ่มหน้า `/settings/notifications` (Admin only)
- [ ] เพิ่มเมนู "การแจ้งเตือน" ใน Sidebar (adminOnly: true)

### เฟส 5: UI — User Preferences

- [ ] เพิ่ม Section "การแจ้งเตือน" ในหน้า `/settings` (ส่วนตัว)
  - [ ] แสดงเฉพาะ event ที่ไม่ถูกล็อก
  - [ ] Toggle เปิด/ปิดต่อ event
  - [ ] เลือกช่องทาง (in-app, push)
  - [ ] Quiet hours (เวลาเริ่ม - เวลาสิ้นสุด)
  - [ ] Mute ชั่วคราว (1 ชั่วโมง, วันนี้, 1 สัปดาห์, custom)
  - [ ] Mute ต่อ brand / content
  - [ ] ปุ่มรีเซ็ตเป็นค่าเริ่มต้น
- [ ] ประวัติการเปลี่ยนแปลง (จาก audit table)

### เฟส 6: Notification Inbox UI

- [ ] สร้าง `components/NotificationInbox.tsx`
  - [ ] แสดง notifications ทั้งหมดของ user (เรียง created_at DESC)
  - [ ] กรอง: ทั้งหมด / ยังไม่อ่าน / action required / แต่ละหมวด
  - [ ] แสดง badge priority (action / notify / info)
  - [ ] ปุ่ม "ทำเครื่องหมายว่าอ่านแล้ว", "Dismiss"
  - [ ] ปุ่ม action (เช่น "อนุมัติ", "ดูรายละเอียด") → deep link ไป entity
  - [ ] Infinite scroll / pagination
- [ ] เพิ่ม Notification Bell icon ใน Sidebar
  - [ ] Badge แสดงจำนวนยังไม่อ่าน
  - [ ] กดแล้วเปิด drawer/modal แสดง NotificationInbox
- [ ] Real-time update ด้วย Supabase Realtime (subscribe notifications table)

### เฟส 7: Push Notification (อนาคต)

- [ ] ติดตั้ง Firebase Cloud Messaging (FCM) หรือ OneSignal
- [ ] เก็บ device token ใน profiles table (หรือ table ใหม่ `user_devices`)
- [ ] Edge Function สำหรับส่ง push
- [ ] ทดสอบ push บน iOS / Android

### เฟส 8: Cron Jobs / Scheduled Events

- [ ] สร้าง Edge Function `notification-cron-job`
  - [ ] `content.deadline_soon` — ทุก 6 ชั่วโมง
  - [ ] `content.deadline_today` — ทุกเช้า 08:00
  - [ ] `content.overdue` — ทุก 12 ชั่วโมง
  - [ ] `content.post_today` — ทุกเช้า 08:00
  - [ ] `ad.budget_low` — ทุก 12 ชั่วโมง
  - [ ] `ad.campaign_ending_soon` — ทุกวัน 09:00
  - [ ] `sales.below_target` — ทุกสัปดาห์
- [ ] Schedule cron job ผ่าน Supabase (pg_cron) หรือ Vercel Cron

---

## 🧪 Testing Strategy

### Unit Tests

- [ ] `resolveNotificationPreference()` — ทดสอบทุกกรณีชน
- [ ] `resolveAudience()` — ทดสอบแต่ละ audience_type
- [ ] `renderTemplate()` — ทดสอบ variable substitution

### Integration Tests

- [ ] สร้าง content ใหม่ → ตรวจว่า assigned_to ได้รับ notification
- [ ] Admin ปิด event → ตรวจว่าไม่มี notification ถูกสร้าง
- [ ] User mute brand → ตรวจว่าไม่ได้รับ notification จาก brand นั้น
- [ ] Cron job `deadline_soon` → ตรวจว่าส่งให้ถูกคน

### Manual QA

- [ ] ทดสอบ UI Admin Settings — เปลี่ยน rule แล้วมีผลจริง
- [ ] ทดสอบ UI User Preferences — เปลี่ยนค่าแล้วไม่ได้รับ notification
- [ ] ทดสอบ Notification Inbox — แสดงข้อมูลถูกต้อง, deep link ทำงาน
- [ ] ทดสอบ push notification บน device จริง

---

## 📝 Notes & Decisions Log

### [2024-11-XX] Event Catalog v1

- **ตัดสินใจ:** เริ่มจาก 30+ events ครอบคลุม 6 หมวด
- **เหตุผล:** ครอบคลุม workflow หลักๆ ที่มีอยู่ในระบบ
- **Trade-off:** อาจต้องเพิ่ม event ใหม่เมื่อมี feature ใหม่

### [2024-11-XX] Schema Design

- **ตัดสินใจ:** แยก table เป็น 6 tables (event_types, rules, role_defaults, user_prefs, notifications, audit)
- **เหตุผล:** แยก concerns ชัดเจน, query ง่าย, audit trail ครบถ้วน
- **Trade-off:** JOIN หลาย table เมื่อ resolve preference (แต่ cache ได้)

### [2024-11-XX] Audience Resolution

- **ตัดสินใจ:** ใช้ `resolveAudience()` แปลง config เป็น user IDs ตอนส่งจริง (ไม่ hardcode)
- **เหตุผล:** ยืดหยุ่น, เพิ่ม audience type ใหม่ได้ง่าย
- **Trade-off:** ต้อง compute ทุกครั้งที่ส่ง (แต่ cache rule ได้)

### [2024-11-XX] Locked vs Unlocked Events

- **ตัดสินใจ:** Admin กำหนดได้ว่า event ไหน locked (user ปิดไม่ได้)
- **เหตุผล:** มี event สำคัญ (เช่น deadline overdue) ที่ต้องบังคับส่ง
- **Trade-off:** User อาจรู้สึก annoyed — ต้องใช้ cooldown + digest ลด spam

---

## ✅ Approval Gate

**รอการยืนยันจากผู้ใช้:**

- [ ] Event Catalog v1 ครบถ้วนหรือยัง? ต้องเพิ่ม/ลด event ไหนไหม?
- [ ] Schema design 6 tables เหมาะสมหรือยัง? ต้องแก้ field ไหนไหม?
- [ ] Default audience / channels / priority ของแต่ละ event เหมาะสมหรือยัง?
- [ ] RLS policies ครบถ้วนและปลอดภัยหรือยัง?
- [ ] Implementation order (เฟส 1-8) เหมาะสมหรือยัง?

**หลังยืนยัน → ผมจะเริ่มเฟส 1: สร้าง migration + seed data**

