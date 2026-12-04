# หน้า "งานของฉัน" (`/my-tasks`) — Context Document for AI

> เอกสารนี้อธิบายสถาปัตยกรรม, data flow, business logic, และ edge cases ของหน้า `/my-tasks`
> ใช้เป็น context สำหรับ AI ก่อนแก้ไข หรือต่อยอดหน้านี้

---

## 1. ไฟล์ที่เกี่ยวข้อง

### Core Components (Phase 1 Refactored)

| ไฟล์ | บทบาท |
|---|---|
| `components/MyTasks.tsx` | Orchestrator — ประกอบ hooks + sub-components ทั้งหมด |
| `app/(app)/my-tasks/page.tsx` | Next.js page — wrapper บาง mount `<MyTasks />` เท่านั้น |

### Extracted Modules (Phase 1)

| Path | บทบาท |
|---|---|
| `components/my-tasks/types.ts` | TypeScript types (MyTask, MyRole, GroupKey, TeamItem) |
| `components/my-tasks/constants.ts` | DONE_STATUS, ACTIVE_STATUSES, NEXT_STATUS, ADVANCE_LABEL |
| `components/my-tasks/utils.ts` | Pure functions (fmtDate, roleLabel, roleColor, groupTasks, groupByTeam, updateLocalTask) |
| `components/my-tasks/hooks/useMyTasksData.ts` | Data loading hook (fetch contents, products, profiles, assignment_log) |
| `components/my-tasks/hooks/useTaskActions.ts` | Action handlers (acknowledge, advanceStatus, rejectContent, updateField, reassign, loadAssets) |
| `components/my-tasks/EmptyState.tsx` | LoadingState, EmptyState, ErrorBanner |
| `components/my-tasks/SummaryChips.tsx` | Summary chips (งานที่ยังทำอยู่, งานใหม่รอรับ, etc.) |
| `components/my-tasks/TabNav.tsx` | Mine / Team tab navigation |
| `components/my-tasks/Filters.tsx` | Brand, status, search filters |
| `components/my-tasks/TaskDetail.tsx` | Detail grid + links + ContentAssets panel |
| `components/my-tasks/TaskActions.tsx` | Acknowledge, advance, reject, reassign UI |
| `components/my-tasks/TaskRow.tsx` | Collapsed row + expanded panel |
| `components/my-tasks/MineView.tsx` | งานของฉัน tab (priority grouping) |
| `components/my-tasks/TeamView.tsx` | ภาพรวมทีม tab (person grouping) |

### Shared Dependencies

| ไฟล์ | บทบาท |
|---|---|
| `components/ContentAssets.tsx` | Sub-component แสดงไฟล์แนบของ content (lazy loaded) |
| `components/Toast.tsx` | Export `showToast(msg, type?)` — แสดง toast notification |
| `lib/profile-context.tsx` | Export `useProfile()` — ดึง profile ของ user ที่ login อยู่ |
| `lib/status-styles.ts` | Export `contentStatusStyle` — Tailwind class map ต่อ status |
| `lib/supabase.ts` | Export `createClient()` — Supabase browser client |
| `src/types/database.ts` | TypeScript types ที่ generate จาก Supabase schema |

**กฎสำคัญ:**
- ห้ามสร้าง Supabase client ใหม่ — ใช้ `createClient()` จาก `lib/supabase.ts` เสมอ
- ห้ามแก้ business logic ใน Phase 1 — เป็นการ refactor แบบ verbatim เท่านั้น

---

## 2. Tech Stack

- **Framework:** Next.js 16, App Router, TypeScript
- **Styling:** Tailwind CSS v4
- **Backend:** Supabase (PostgreSQL + RLS)
- **Data fetching:** `useEffect` + `useState` ธรรมดา (ไม่มี TanStack Query / SWR)
- **Timezone:** Asia/Bangkok (วันที่เปรียบเทียบใช้ string `YYYY-MM-DD` ตรงๆ ไม่แปลง timezone)

---

## 3. Database Schema ที่เกี่ยวข้อง

### `contents` (ตารางหลัก)

```sql
id                  BIGSERIAL PRIMARY KEY
product_id          TEXT NOT NULL → products(product_id)
seq                 INTEGER
type                TEXT  -- 'GRAPHIC' | 'VIDEO' | 'COPY'
title               TEXT NOT NULL
objective           TEXT
hook                TEXT
format_size         TEXT
channel             TEXT DEFAULT 'Facebook'
file_link           TEXT          -- ลิงก์ไฟล์งานที่ผลิต
post_link           TEXT          -- ลิงก์โพสต์จริง
issues              TEXT          -- ข้อแก้ไขจาก approver
status              TEXT          -- ดู enum ด้านล่าง
deadline            DATE
scheduled_post_date DATE
actual_post_date    DATE
actual_submit_date  DATE
acknowledged_at     TIMESTAMPTZ   -- เวลาที่ producer รับรู้งาน
acknowledged_by     UUID → profiles(id)
assigned_date       DATE
producer            TEXT          -- ชื่อสำหรับ display
producer_id         UUID → profiles(id)
approver            TEXT
approver_id         UUID → profiles(id)
assigned_to         TEXT
assigned_to_id      UUID → profiles(id)
poster              TEXT
poster_id           UUID → profiles(id)
```

**Content Status Enum (ทุกค่าเป็นภาษาไทย — ตรงตัวอักษร):**
```
'รอผลิต'      → ยังไม่เริ่ม
'ผลิตอยู่'     → กำลังผลิต
'รออนุมัติ'   → ส่ง approver ตรวจ
'อนุมัติแล้ว' → ผ่านการอนุมัติ
'กำหนดโพสต์' → รอกำหนดวันโพสต์
'โพสต์แล้ว'  → เสร็จสิ้น (DONE_STATUS)
```

### `content_assignment_log`

```sql
id               BIGSERIAL PRIMARY KEY
content_id       BIGINT → contents(id)
role             TEXT  -- 'producer' | 'approver' | 'assigned_to'
assigned_to_id   UUID
assigned_to_name TEXT
assigned_by_id   UUID
assigned_by_name TEXT
assigned_at      TIMESTAMPTZ DEFAULT NOW()
```

บันทึกทุกครั้งที่มีการมอบหมาย producer / approver / assigned_to ใหม่
(`poster` ไม่ถูก log)

### `content_assets`

```sql
id           BIGSERIAL PRIMARY KEY
content_id   BIGINT → contents(id)
asset_type   TEXT  -- 'image' | 'video' | 'url' | 'file'
category     TEXT  -- 'work_order' | 'deliverable'
label        TEXT
url          TEXT
storage_path TEXT  -- path ใน Supabase Storage bucket 'content-assets'
file_size    BIGINT
mime_type    TEXT
sort_order   INTEGER
uploaded_by  UUID
created_at   TIMESTAMPTZ
```

### `products` (ดึงแค่ 3 fields)

```sql
product_id  TEXT PRIMARY KEY
name        TEXT
brand       TEXT
```

---

## 4. Role System (4 roles ต่อ content)

content 1 ชิ้นมีคน 4 บทบาท บทบาทอาจซ้ำกันในคนเดียวได้

| Role | Field ใน contents | หน้าที่ | Action ที่ทำได้ |
|---|---|---|---|
| `producer` | `producer_id` | ผู้ผลิตหลัก | รอผลิต→ผลิตอยู่→รออนุมัติ→กำหนดโพสต์→โพสต์แล้ว |
| `assigned_to` | `assigned_to_id` | ผู้รับผิดชอบ | รอผลิต→ผลิตอยู่→รออนุมัติ |
| `approver` | `approver_id` | ผู้อนุมัติ | อนุมัติ (รออนุมัติ→อนุมัติแล้ว) หรือ ส่งกลับแก้ไข (→ผลิตอยู่) |
| `poster` | `poster_id` | ผู้โพสต์ | กำหนดโพสต์→โพสต์แล้ว |

**กฎ deduplication ตอน buildTasks():**
- ถ้า `producer_id === me.id` → ไม่ใส่ `assigned_to` และ `poster` ให้คนเดียวกัน เพราะ producer จัดการ flow ทั้งหมดแทนอยู่แล้ว
- ถ้า user ถือหลาย role บน content เดียวกัน → content จะ **ปรากฏหลายแถว** โดยแต่ละแถวมี `myRole` ต่างกัน

**`canManage`** = `role === 'admin' || role === 'manager'`

---

## 5. Data Fetching

### Queries (ทำงานพร้อมกันด้วย `Promise.all`)

```typescript
// Q1: contents ที่ user เกี่ยวข้อง (ทุก role)
supabase.from('contents')
  .select([...all fields...])
  .or(`producer_id.eq.${me.id},approver_id.eq.${me.id},assigned_to_id.eq.${me.id},poster_id.eq.${me.id}`)

// Q2: contents ทั้งหมดที่ active (เฉพาะ canManage)
supabase.from('contents')
  .select([...all fields...])
  .in('status', ACTIVE_STATUSES)
// ถ้าไม่ใช่ canManage → resolve { data: [], error: null } ทันที

// Q3: products ทั้งหมด
supabase.from('products').select('product_id, name, brand')

// Q4: content_assignment_log ทั้งหมด (ไม่มี filter — ดู Known Issues)
supabase.from('content_assignment_log')
  .select('content_id, role, assigned_by_id, assigned_by_name, assigned_at')
  .order('assigned_at', { ascending: false })
```

### Sequential Query (หลัง Promise.all)

```typescript
// Q5: approved profiles สำหรับ ReassignPicker (เฉพาะ canManage)
supabase.from('profiles')
  .select('id, name, role')
  .eq('approval_status', 'approved')
  .order('name')
```

### Lazy Load (เมื่อ user กด expand row)

```typescript
// content_assets ของ content นั้น — cache ใน assetsMap: Record<number, ContentAsset[]>
supabase.from('content_assets')
  .select([...all fields...])
  .eq('content_id', contentId)
  .order('sort_order').order('created_at')
```

---

## 6. State Management

```typescript
tasks: MyTask[]         // contents ของ user คนนี้ (Mine tab)
teamTasks: MyTask[]     // contents ทั้งหมดที่ active (Team tab — canManage เท่านั้น)
profiles: ProfileOption[] // สำหรับ ReassignPicker
loading: boolean
loadError: string
activeTab: 'mine' | 'team'  // sync กับ URL ?tab=team
filterBrand: string     // 'all' หรือชื่อ brand
filterStatus: string    // 'all' หรือ status value
expandedId: string | null  // key รูป `${id}-${role}` หรือ `team-${id}-${role}`
actioning: string | null   // key รูป `${id}-{action}` ระหว่าง API call
assetsMap: Record<number, ContentAsset[]>  // lazy-loaded assets
```

**URL State:** `activeTab` sync กับ `?tab=team` ผ่าน `useSearchParams` + `router.replace()`

---

## 7. `MyTask` Type

```typescript
type MyTask = {
  id: number
  product_id: string
  product_name: string
  seq: number
  type: string            // 'GRAPHIC' | 'VIDEO' | 'COPY'
  title: string
  objective: string | null
  hook: string | null
  format_size: string | null
  channel: string
  file_link: string | null
  post_link: string | null
  issues: string | null
  status: string
  deadline: string | null
  scheduled_post_date: string | null
  actual_post_date: string | null
  actual_submit_date: string | null
  acknowledged_at: string | null  // ระดับ content (ไม่ใช่ per-role)
  assigned_date: string | null
  assigned_by: string         // ชื่อคนที่มอบหมาย (จาก assignment_log)
  assigned_by_id: string
  producer: string
  producer_id: string | null
  approver: string
  approver_id: string | null
  assigned_to: string
  assigned_to_id: string | null
  poster: string
  poster_id: string | null
  myRole: 'producer' | 'approver' | 'assigned_to' | 'poster'  // role ของ user สำหรับแถวนี้
  brand: string
}
```

---

## 8. Grouping Logic (Mine tab)

ใช้ **first-match-wins** — task จะอยู่ในกลุ่มแรกที่ตรงเงื่อนไข

```
Priority 1 — งานใหม่:        acknowledged_at = null AND status ≠ 'โพสต์แล้ว'
Priority 2 — รอฉันอนุมัติ:   myRole = 'approver' AND status = 'รออนุมัติ'
Priority 3 — ต้องโพสต์วันนี้: status = 'กำหนดโพสต์' AND scheduled_post_date <= TODAY
Priority 4 — เกิน Deadline:   deadline < TODAY AND status ≠ 'โพสต์แล้ว'
Priority 5 — กำลังดำเนินการ:  ทุกงานที่ active และไม่ตรงกลุ่มข้างบน
Priority 6 — เสร็จแล้ว:       status = 'โพสต์แล้ว'
```

**⚠️ Edge case:** งานใหม่ที่ overdue จะอยู่ใน Priority 1 (งานใหม่) ไม่ใช่ Priority 4 (เกิน Deadline) เพราะ first-match-wins — user ยังเห็น deadline badge บน row แต่ไม่ถูกจัดกลุ่มว่า overdue

---

## 9. Advance Status Flow

### Status Transitions ต่อ Role

```
NEXT_STATUS = {
  producer:    { รอผลิต→ผลิตอยู่, ผลิตอยู่→รออนุมัติ, อนุมัติแล้ว→กำหนดโพสต์, กำหนดโพสต์→โพสต์แล้ว }
  assigned_to: { รอผลิต→ผลิตอยู่, ผลิตอยู่→รออนุมัติ }
  approver:    { รออนุมัติ→อนุมัติแล้ว }
  poster:      { กำหนดโพสต์→โพสต์แล้ว }
}
```

### Extra Fields บังคับก่อน Advance

```
เปลี่ยนเป็น 'รออนุมัติ'   → ต้องมี file_link (ลิงก์ไฟล์งาน)
เปลี่ยนเป็น 'กำหนดโพสต์' → ต้องมี scheduled_post_date (วันที่จะโพสต์)
เปลี่ยนเป็น 'โพสต์แล้ว'  → ต้องมี post_link (ลิงก์โพสต์จริง)
```

Pattern: กดปุ่มครั้งแรก → เปิด inline form, กดครั้งสอง → submit จริง

### Auto-fill เมื่อ Advance

```
advance → 'โพสต์แล้ว'   → actual_post_date = today (ถ้ายังไม่มี)
advance → 'รออนุมัติ'   → actual_submit_date = today (ถ้ายังไม่มี)
advance ครั้งแรก         → acknowledged_at = now() (auto-acknowledge)
```

### Reject Flow (approver เท่านั้น)

```
กด "ส่งกลับแก้ไข" → เปิด textarea ให้ระบุ issues
กด "ส่งกลับ"      → supabase.update({ status: 'ผลิตอยู่', issues: text })
```

---

## 10. Optimistic Update Pattern

**ใช้รูปแบบ: DB ก่อน → setState ตาม response (ไม่ใช่ optimistic)**

```typescript
const { error } = await supabase.from('contents').update(payload).eq('id', task.id)
if (error) { showToast(error.message, 'error'); return }  // ไม่เปลี่ยน state
updateLocalTask(task.id, task.myRole, { ...payload })     // เปลี่ยน state หลัง DB สำเร็จ
```

### `updateLocalTask()` — Global vs Role-Scoped Fields

content เดียวกันอาจมีหลายแถวใน `tasks` (หลาย role) การ update ต้องแยก:

```
Global fields (อัปเดตทุกแถวของ content นั้น):
  status, actual_post_date, actual_submit_date, file_link, post_link,
  scheduled_post_date, issues, producer, producer_id, approver, approver_id,
  assigned_to, assigned_to_id, poster, poster_id

Role-scoped fields (อัปเดตเฉพาะแถวที่ myRole ตรง):
  acknowledged_at, myRole
```

ทั้ง `tasks` และ `teamTasks` ถูก patch พร้อมกันทุกครั้ง

---

## 11. Team Tab (canManage เท่านั้น)

แสดง contents ทั้งหมดที่ `status IN active_statuses` จัดกลุ่มตามผู้รับผิดชอบ

**การหา "responsible person" ต่อ content:**
```
priority: producer_id > assigned_to_id > approver_id > poster_id
```

**Deduplication:** ใช้ `Set<"personId:contentId">` ป้องกัน content ที่ user ถือหลาย role นับซ้ำในกลุ่มเดียวกัน

**Team tab TaskRow:** ส่ง `myRole="producer"` hardcode ทุกแถว เพราะ team tab เน้น reassign ไม่ใช่ advance status

**ReassignPicker:** dropdown เลือกจาก approved profiles ทั้งหมด มี "บันทึก" ปุ่มเมื่อค่าเปลี่ยน การ reassign producer จะ reset `acknowledged_at = null` เพื่อให้ producer ใหม่ต้องกด "รับงาน"

---

## 12. Summary Chips (ตัวเลขสรุปบนหน้า)

```
งานที่ยังทำอยู่  = unique content ids ที่ status ≠ 'โพสต์แล้ว'
งานใหม่รอรับ    = unique content ids ที่ acknowledged_at = null AND ไม่ done
รอฉันอนุมัติ    = แถวที่ myRole = 'approver' AND status = 'รออนุมัติ'
เกิน deadline   = unique content ids ที่ deadline < today AND ไม่ done
งานทั้งทีม      = unique content ids ใน teamTasks ที่ไม่ done (canManage เท่านั้น)
```

ใช้ `new Set(...map(t => t.id)).size` เพื่อ dedup content ที่ user ถือหลาย role

---

## 13. Known Issues / Edge Cases

| # | ปัญหา | สถานะ | หมายเหตุ |
|---|---|---|---|
| ~~1~~ | ~~`content_assignment_log` ดึงมาทั้งหมดไม่มี filter หรือ limit~~ | ✅ แก้แล้ว | ใช้ `fetchLogBatched()` กับ `.in('content_id', ids)` |
| ~~2~~ | ~~`profiles` query อยู่นอก `Promise.all` (sequential)~~ | ✅ แก้แล้ว | ย้ายเข้า `Promise.all` แล้ว (useMyTasksData) |
| ~~3~~ | ~~`load()` ไม่ wrap ด้วย `useCallback`~~ | ✅ แก้แล้ว | Wrapped `useCallback([me.id, canManage])` พร้อม reqRef |
| ~~4~~ | ~~งานใหม่ที่ overdue ไม่ถูกจัดกลุ่ม overdue~~ | ✅ แก้แล้ว | แสดง overdue badge ในกลุ่ม "งานใหม่" (Fix #5) |
| ~~5~~ | ~~`actioning` ใช้ `startsWith(task.id)` — disable ทุกปุ่มของ content นั้น~~ | ✅ แก้แล้ว | ใช้ `Set<string>` กับ exact key `${id}-${action}` (Fix #4) |
| 6 | `acknowledged_at` เก็บระดับ content ไม่ใช่ per-role | 🟡 ยังไม่แก้ | ถ้าต้องการ per-role ต้องเพิ่ม column ใหม่ใน DB |

**Phase 1 Summary:** Issues #1-5 แก้เสร็จแล้วก่อน refactor — Phase 1 เป็นการ extract โค้ดเดิมออกเป็น modules โดยไม่เปลี่ยน behavior

---

## 14. Constants สำคัญ

```typescript
DONE_STATUS    = 'โพสต์แล้ว'
ACTIVE_STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์']
ALL_STATUSES   = [...ACTIVE_STATUSES, DONE_STATUS]
```

---

## 15. Component Architecture (Phase 1 Refactored)

### Hook Layer

| Hook | บทบาท | Returns |
|---|---|---|
| `useMyTasksData()` | Fetch all data (contents, products, profiles, assignment_log) | `{ tasks, teamTasks, profiles, loading, loadError, load, setTasks, setTeamTasks }` |
| `useTaskActions()` | All task mutations (acknowledge, advance, reject, update, reassign) | `{ acknowledge, advanceStatus, rejectContent, updateField, reassign, loadAssets, actioning, assetsMap }` |

### View Layer

| Component | บทบาท |
|---|---|
| `MyTasks.tsx` | Orchestrator — ประกอบ hooks + views, จัดการ filters, tab state |
| `MineView.tsx` | งานของฉัน tab — priority grouping (new, approve, post_today, overdue, pending, done) |
| `TeamView.tsx` | ภาพรวมทีม tab — person grouping (canManage only) |

### UI Components

| Component | บทบาท |
|---|---|
| `TaskRow` | Collapsed row + expand panel (ใช้ TaskDetail + TaskActions) |
| `TaskDetail` | Detail grid + links + ContentAssets panel |
| `TaskActions` | Acknowledge button, advance form, reject form, reassign pickers |
| `SummaryChips` | งานที่ยังทำอยู่, งานใหม่รอรับ, รอฉันอนุมัติ, เกิน deadline, งานทั้งทีม |
| `TabNav` | Mine / Team tab switch |
| `Filters` | Brand, status, search dropdowns + clear button |
| `EmptyState` | LoadingState (skeleton), EmptyState (no data), ErrorBanner |

### Helper Components (ใน TaskActions.tsx)

| Component | ทำอะไร |
|---|---|
| `InlineFieldUpdate` | inline edit ลิงก์ไฟล์งาน — click to edit, Enter/Escape |
| `ReassignPicker` | dropdown เลือก profile + ปุ่ม "บันทึก" (canManage) |

### Shared Utilities

| Function | ใน | ทำอะไร |
|---|---|---|
| `groupTasks()` | utils.ts | จัดกลุ่ม tasks ตาม priority (new, approve, post_today, overdue, pending, done) |
| `groupByTeam()` | utils.ts | จัดกลุ่ม tasks ตามผู้รับผิดชอบ (dedup by person+content) |
| `updateLocalTask()` | utils.ts | Patch local state (global fields + role-scoped fields) |
| `fmtDate()` | utils.ts | format `YYYY-MM-DD` → `DD MMM` ภาษาไทย |
| `roleLabel`, `roleColor`, `typeIcon` | utils.ts | Display mappings |

**Component Tree:**
```
MyTasks
├─ PageHeader
├─ ErrorBanner (if loadError)
├─ SummaryChips
├─ TabNav (if canManage)
├─ Filters
├─ MineView (if activeTab=mine)
│  └─ [priority groups]
│     └─ TaskRow[]
│        ├─ TaskDetail (if expanded)
│        └─ TaskActions (if expanded)
└─ TeamView (if activeTab=team)
   └─ [person groups]
      └─ TaskRow[]
         ├─ TaskDetail (if expanded)
         └─ TaskActions (if expanded)
```

---

## 16. RLS Permissions ที่เกี่ยวข้อง

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `contents` | ทุก role (approved) | admin, manager, editor | admin, manager, editor | admin, manager |
| `content_assignment_log` | ทุก role (approved) | admin, manager | — | — |
| `content_assets` | ทุก role (approved) | admin, manager, editor | admin, manager, editor | admin, manager |
| `products` | ทุก role (approved) | — | — | — |
| `profiles` | ทุก role (approved) | — | ของตัวเอง / admin ทั้งหมด | — |

**สิ่งที่ต้องระวัง:** editor มีสิทธิ์ UPDATE contents — ดังนั้น editor ที่เป็น producer/approver ของ content นั้นสามารถ advance status ได้ตาม RLS แต่ใน UI จะเห็น action ตาม `myRole` ที่กำหนดไว้ใน `NEXT_STATUS` map เท่านั้น

---

## 17. Development Roadmap

### ✅ Phase 1: Refactor (COMPLETE — 10 commits on `refactor/my-tasks-phase1`)

**Goal:** แยกโค้ดออกเป็น modules โดยไม่เปลี่ยน behavior

**Completed:**
1. Extract types, constants, utils (pure functions)
2. Extract EmptyState, SummaryChips
3. Extract Filters, TabNav
4. Extract useMyTasksData hook (data loading)
5. Extract useTaskActions hook (all mutations)
6. Extract TaskDetail component
7. Extract TaskActions component
8. Extract TaskRow component
9. Extract MineView + TeamView
10. Refactor MyTasks.tsx to orchestrate all components

**Result:**
- ~1,000 lines → 14 focused modules
- 100% behavior parity (all Known Issues #1-5 fixed before refactor)
- TypeScript compiles clean
- Production build passes

### 🎯 Phase 2: UX Improvements (NEXT)

**Goal:** ปรับปรุง UX ตามที่ user ระบุ โดยไม่เปลี่ยน business logic

**Planned:**
- [ ] Progress indicator แสดง pipeline step (รอผลิต → ผลิตอยู่ → รออนุมัติ → ... )
- [ ] ปรับ action buttons ให้ชัดเจนกว่าเดิม (primary action highlight)
- [ ] แก้ visual hierarchy (spacing, font size, color contrast)
- [ ] Animation เบาๆ สำหรับ expand/collapse, status change
- [ ] Mobile-responsive adjustments
- [ ] Empty state illustrations
- [ ] Loading skeleton improvements

**Constraints:**
- ห้ามเปลี่ยน status workflow (6 ขั้น)
- ห้ามเปลี่ยน role system (4 roles)
- ห้ามเปลี่ยน priority grouping logic (first-match-wins)

### 🚀 Phase 3: Search + Timeline + Realtime (FUTURE)

**Planned:**
- [ ] Search bar ที่ทำงานจริง (filter by title, product_id, brand)
- [ ] Timeline view สำหรับ team tab (Gantt-style หรือ Kanban)
- [ ] Realtime updates ผ่าน Supabase Realtime subscriptions
- [ ] ลดความซ้ำซ้อน role display (ปรับ dedup logic)
- [ ] Export report (CSV / PDF)
- [ ] Bulk actions (reassign multiple tasks)

**New libs allowed:**
- @dnd-kit/core (drag-and-drop for Kanban)
- recharts (timeline visualization)
- Realtime subscription (Supabase built-in)

---

## 18. การทำงานต่อ (Next Steps)

### เมื่อต้องแก้ bug หรือเพิ่ม feature

1. **อ่าน docs นี้ก่อนเสมอ** เพื่อเข้าใจ architecture + business logic
2. **ระบุว่าอยู่ใน Phase ไหน:**
   - Phase 1 = refactor only → ห้ามเปลี่ยน behavior
   - Phase 2 = UX improvement → เปลี่ยน UI ได้แต่ห้ามเปลี่ยน business logic
   - Phase 3 = new features → เพิ่มฟีเจอร์ใหม่ได้ (search, timeline, realtime)
3. **เปลี่ยนอะไร → ต้องตรวจไฟล์ที่เกี่ยวข้อง:**
   - เปลี่ยน data fetching → `hooks/useMyTasksData.ts`
   - เปลี่ยน action logic → `hooks/useTaskActions.ts`
   - เปลี่ยน grouping logic → `utils.ts` (`groupTasks` / `groupByTeam`)
   - เปลี่ยน UI → component files (TaskRow, TaskDetail, TaskActions, etc.)
4. **รัน TypeScript check:** `npx tsc --noEmit`
5. **รัน build:** `npm run build`
6. **ทดสอบ user flows:**
   - Login → เข้าหน้า /my-tasks → เห็นงานของตัวเอง
   - กด "รับงาน" → acknowledged_at ถูก set
   - Advance status → status เปลี่ยน + DB sync
   - Reassign (canManage) → producer_id เปลี่ยน + acknowledged_at reset
   - Switch tab (Mine / Team) → URL sync ?tab=team
   - Filter brand/status → แสดงเฉพาะที่ตรง filter

### Git Workflow

```bash
# Phase 1 branch (refactor) — merge เข้า main เมื่อทดสอบจบ
git checkout refactor/my-tasks-phase1
git rebase main  # ถ้ามี conflicts จาก main
npm run build && npx tsc --noEmit  # verify ก่อน merge
git checkout main
git merge refactor/my-tasks-phase1
git push origin main

# Phase 2 branch (UX) — เริ่มจาก main หลัง Phase 1 merge แล้ว
git checkout -b feat/my-tasks-ux
# ... implement UX improvements ...
git push origin feat/my-tasks-ux
# create PR → review → merge

# Phase 3 branch (features)
git checkout -b feat/my-tasks-search-timeline
# ... implement new features ...
```

---

## 19. Maintenance Checklist

เมื่อเพิ่ม/เปลี่ยนฟีเจอร์ใน MyTasks ต้องตรวจสอบ:

- [ ] TypeScript compiles clean (`npx tsc --noEmit`)
- [ ] Production build passes (`npm run build`)
- [ ] Dev server starts without errors (`npm run dev`)
- [ ] RLS policies ยังใช้งานได้ (ไม่มี permission error)
- [ ] Dedup logic ยังทำงาน (content ที่ user ถือหลาย role ไม่นับซ้ำใน summary chips)
- [ ] URL sync (?tab=team) ยังทำงาน
- [ ] Acknowledged_at logic ยังถูก (auto-acknowledge ตอน advance ครั้งแรก)
- [ ] Reassign producer → acknowledged_at reset
- [ ] UpdateLocalTask() patch ทั้ง tasks และ teamTasks
- [ ] Actioning guard (Set<string>) ป้องกัน double-submit
- [ ] LoadAssets lazy load (ไม่ fetch ซ้ำถ้ามี cache)
- [ ] Assignment_log batching (`.in('content_id', ids)`)
- [ ] Overdue badge แสดงใน "งานใหม่" group

---

## 20. Known Gotchas

1. **`myRole` ต่าง `me.role`:**
   - `me.role` = admin/manager/editor/viewer (profile role)
   - `task.myRole` = producer/approver/assigned_to/poster (role บน content นั้น)

2. **`DONE_STATUS` กับ `ACTIVE_STATUSES`:**
   - `DONE_STATUS = 'โพสต์แล้ว'` (เสร็จแล้ว — เป็นภาษาไทย)
   - `ACTIVE_STATUSES` = ทุก status ยกเว้น DONE_STATUS
   - ห้ามใช้ `status !== DONE_STATUS` ใน filter เพราะอาจมี status ใหม่ในอนาคต — ใช้ `.in(ACTIVE_STATUSES)` แทน

3. **`acknowledged_at` เป็น global field:**
   - เก็บระดับ content ไม่ใช่ per-role
   - producer ที่เป็น approver ด้วย: รับงานในฐานะ producer แล้ว ใน approver view ก็จะไม่มี badge "ใหม่"
   - ถ้าต้องการ per-role ต้องเพิ่ม column ใหม่ใน DB

4. **`updateLocalTask()` patch ทั้ง tasks และ teamTasks:**
   - global fields แก้ทุกแถวของ content นั้น
   - role-scoped fields แก้เฉพาะแถวที่ myRole ตรง
   - ถ้าลืม patch teamTasks → team tab จะไม่อัปเดต

5. **Team tab TaskRow ใช้ `myRole="producer"` hardcode:**
   - เพราะ team tab เน้น reassign ไม่ใช่ advance status
   - action buttons จะซ่อนใน team tab (showReassign=true)

---

## Changelog

### 2026-11-XX: Phase 1 Refactor Complete
- แยก MyTasks.tsx (~1,000 lines) ออกเป็น 14 modules
- Fix Known Issues #1-5 (assignment_log batching, useCallback, Set actioning, reqRef, overdue badge)
- 100% behavior parity — ไม่มีการเปลี่ยน business logic
- Branch: `refactor/my-tasks-phase1` (10 commits)
- TypeScript + build ผ่าน ✅
