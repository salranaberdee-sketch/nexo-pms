# Nexo PMS — รายงานตรวจ Logic ทั้งระบบ (2026-12-08)

ขอบเขต: โค้ดใน `nexo/` (branch `fix/notification-auth-server-clients`) — auth, layout, API routes, notification engine, cron, My Tasks, Contents, Ads, Sales, Team, Backup/Restore, Service Worker, migrations/RLS
ข้อจำกัด: **ตรวจ DB จริงไม่ได้** (Supabase connector ไม่มีสิทธิ์อ่าน `pg_policies`) — ข้อที่เกี่ยวกับ RLS จึงอ้างอิงจากไฟล์ migration และต้องยืนยันกับ DB จริงอีกครั้ง
ผล `tsc --noEmit`: ผ่าน ไม่มี error

ระดับ: 🔴 วิกฤต (ข้อมูลหาย/ความปลอดภัย) · 🟠 สูง (logic ผิด ผลลัพธ์ผิด) · 🟡 กลาง · ⚪ ต่ำ/ข้อสังเกต

---

## 🔴 วิกฤต

### C1. Restore แบบ "replace" ทำข้อมูลหายถาวร
`components/BackupRestore.tsx:37, 440`
- รายการ backup ไม่มี `ad_contents`, `content_assets`, `content_assignment_log`, `profiles`, `app_settings`, ตาราง notification
- โหมด replace ลบ `products` → `ON DELETE CASCADE` ลบ contents/ads/sales **และ** `content_assets`, `ad_contents`, `content_assignment_log` ไปด้วย — ซึ่งไม่อยู่ในไฟล์ backup → กู้คืนไม่ได้
- ตารางที่ไฟล์ backup มี 0 แถวจะถูก `continue` ข้ามไป **ไม่ถูกลบ** → ได้ข้อมูลผสมเก่า/ใหม่
- ไม่ใช่ transaction: ถ้าพังกลางทาง DB ค้างสภาพลบไปครึ่งหนึ่ง
- upsert พร้อม `id` เดิมแต่ไม่ reset sequence (`setval`) → หลัง restore ลง DB ว่าง การ insert ใหม่จะชน duplicate key

### C2. Backup ตัดข้อมูลเงียบ ๆ ที่ 1,000 แถว
`components/BackupRestore.tsx:215` — `select('*')` ไม่มี `.range()`; PostgREST คืนสูงสุด 1,000 แถว (ค่า default `max_rows`) → ตารางที่ใหญ่กว่านี้ได้ backup ไม่ครบโดยไม่มีคำเตือน (ปัญหาเดียวกันมีกับทุกหน้าที่โหลดทั้งตาราง เช่น Contents, Sales, Orders — ในโค้ดมี `.range/.limit` แค่ 4 จุด)

### C3. Password reset ใช้งานไม่ได้จริง
`app/login/page.tsx:167` — `redirectTo: /login` แต่ไม่มีที่ไหนจับ event `PASSWORD_RECOVERY` หรือเรียก `supabase.auth.updateUser({ password })` → ผู้ใช้กดลิงก์ในอีเมลแล้วถูก login ด้วย recovery session เข้า dashboard ไปเลย **โดยไม่เคยได้ตั้งรหัสใหม่**

### C4. รหัสผ่านทดสอบและแผง Dev Tools ยังอยู่บน production
`app/login/page.tsx:75-76, 124, 368, 472-499` — ค่าเริ่มต้น `admin@nexo.dev` / `nexo1234`, ปุ่ม "Dev Tools" แสดงทุก environment (ไม่มีเช็ค `NODE_ENV`) และพิมพ์รหัสผ่านทุกบัญชีบนหน้าจอ ถ้าบัญชีเหล่านี้ยังอยู่ใน DB จริง ใครก็เข้าเป็น admin ได้ (เคยถูกระบุไว้ใน `docs/PROJECT_AUDIT.md` แล้วแต่ยังไม่แก้)

### C5. Migration ของ RLS ขัดกันเอง — สถานะจริงของ DB เดาไม่ได้
เรียงตามชื่อไฟล์:
1. `20261106_fix_editor_brand_access_rls` — ตั้งให้ editor เห็นเฉพาะ brand ตัวเอง
2. `20261109_phase2_merge_products_select_policies` — **ลบ** "Editor sees own brand products" และ "Admin manager see all products" แล้วสร้าง "View all products" ให้ทุกคนที่ approved เห็นทุก product
3. `20261204_fix_duplicate_products_select_policies` — ลบ "View all products **v2**" (ชื่อไม่ตรง) และคอมเมนต์อ้างว่ายังมี policy ข้อ 1 อยู่ ซึ่งถูกลบไปแล้วในข้อ 2

ผล (ถ้ารันตามไฟล์): editor **เห็นทุก product** แต่เห็นแค่ contents/briefs ของ brand ตัวเอง; `content_assets` ไม่กรอง brand เลย (editor อ่าน/แก้/ลบ asset ของทุก brand ได้)
นอกจากนี้ policy "View profiles" (`20261109_phase2_fix_profiles_policies_and_revoke`) อ้าง `profiles` ซ้อนในตัวเอง ซึ่งคือ pattern ที่ `20261105062637` เขียนไว้ว่าทำให้เกิด infinite recursion
ตาราง notification ทั้งชุด, `orders`, `customers`, `leads` บางส่วน, `content_types`, `app_settings`, คอลัมน์ `acknowledged_at`, `extra_*_ids` ฯลฯ **ไม่มีใน migration** → สร้าง DB ใหม่จาก repo ไม่ได้
→ ต้อง `supabase db pull` / dump policy จริงมาเทียบ แล้วเขียน migration ใหม่ให้ตรงกับของจริง

---

## 🟠 สูง

### H1. ระบบแจ้งเตือนตาม workflow ไม่เคยทำงาน
`lib/notification-helpers.ts` — ฟังก์ชัน `notifyContentAssigned / Approved / Rejected / SubmittedForApproval / UserApproved / RoleChanged …` **ไม่มีใครเรียกเลย** (ใช้แค่ 5 ตัวใน cron) และเรียกจาก client ไม่ได้อยู่แล้วเพราะใช้ service-role → ต้องมี API route หรือ DB trigger
หน้าสมัครสมาชิกบอกผู้ใช้ว่า "ระบบจะแจ้งเตือนคุณเมื่ออนุมัติแล้ว" แต่ไม่มีการแจ้งจริง

### H2. Cron เทียบคอลัมน์ DATE กับ timestamp UTC
`app/api/cron/notifications/route.ts:51, 69, 88, 128` — `deadline`, `end_date`, `period_end` เป็น `DATE` แต่เทียบกับ `now.toISOString()` (01:00 UTC = 08:00 ไทย)
- content ที่ deadline **วันนี้** ถูกนับเป็น "เลยกำหนดแล้ว" ตั้งแต่ 8 โมงเช้า
- แคมเปญ/ช่วงขายที่สิ้นสุดวันนี้หลุดออกจาก "ใกล้หมด" / "ตามเป้า"
- ควรเทียบกับวันที่ไทย (`Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Bangkok'})`)

### H3. แจ้งเตือน "เลยกำหนด" ยิงซ้ำทุกวันไม่มีที่สิ้นสุด
dedupe 20 ชม. → content ที่ค้างเป็นเดือนจะได้แจ้งเตือนทุกวัน ไม่มีเพดาน; cron ยังรันทีละรายการแบบ sequential (~6 query ต่อคนต่อรายการ) อาจเกิน timeout ของ Vercel เมื่อข้อมูลเยอะ

### H4. Quiet hours ผิดทั้ง timezone และช่วงข้ามเที่ยงคืน
`lib/notification-engine.ts:187-190` — ใช้เวลา server (UTC) ไม่ใช่เวลาไทย และ `current >= start && current <= end` ใช้ไม่ได้กับช่วง 22:00–07:00 (เป็นเท็จเสมอ)

### H5. การอนุมัติไม่ถูกบังคับที่ฝั่ง DB และบันทึกไม่สม่ำเสมอ
- RLS ของ `contents` ให้ editor UPDATE ได้ทุกคอลัมน์ → editor ทุกคนเปลี่ยนสถานะเป็น "อนุมัติแล้ว" ได้เอง (ผ่าน modal แก้ไข `components/Contents.tsx:416` หรือยิง API ตรง) — `isApproverOf` เช็คแค่ใน UI ทางเดียว
- producer กับ approver เป็นคนเดียวกันได้ (อนุมัติงานตัวเอง)
- อนุมัติจาก My Tasks (`useTaskActions` → `advanceStatus`) **ไม่ตั้ง `approved_at`** แต่อนุมัติจากหน้า Contents ตั้ง → รายงานที่อิง `approved_at` ไม่ครบ
- เปลี่ยนสถานะ inline ในหน้า Contents ไม่ตั้ง `actual_submit_date` / `actual_post_date` แต่ My Tasks ตั้ง

### H6. ไม่มีกันการแก้พร้อมกัน (race) ในการเลื่อนสถานะ
`useTaskActions.advanceStatus` อัปเดตด้วย `.eq('id')` อย่างเดียว คำนวณสถานะถัดไปจากข้อมูลในเครื่อง → ถ้าสองคนกดพร้อมกันหรือข้อมูลเก่า สถานะข้ามขั้น/ย้อน ควรเพิ่ม `.eq('status', task.status)` และเช็คจำนวนแถวที่ถูกแก้ ฟังก์ชันนี้ยังไม่เช็ค `actioning` กันกดซ้ำเหมือน `acknowledge`

### H7. แก้ไขแคมเปญ Ads ทำ attribution เพี้ยน
`components/Ads.tsx:246` — ทุกครั้งที่บันทึก จะลบ link `ad_contents` ทั้งหมดแล้วใส่ใหม่ 1 อัน 100% → ข้อมูลแบ่ง attribution หลาย content หายเสมอ
และตาม matrix (`lib/profile-context.tsx:34`) DELETE ทำได้แค่ admin → **manager** แก้ไข: delete ถูก RLS กรองเงียบ ๆ (ไม่มี error) แล้ว insert ซ้ำ → attribution 200% → `v_content_roi.ad_cost_share` เกินจริง ผล error ของ delete ก็ไม่ถูกเช็ค

### H8. ตัวเลขสรุปหน้า Sales ผสมทุกช่วงเวลา
`components/Sales.tsx:323-327` — `totalTarget/totalActual` รวมเป้าของ**ทุก period ที่เคยมี** แต่ `daysLeft` มาจาก period ที่จะจบเร็วที่สุด → "ต้องขายวันละ X" ไม่มีความหมาย ควรกรองเฉพาะ period ที่ active
นอกจากนี้ `actual_sales` กรอกมือ ขณะที่มียอดจาก `orders` คำนวณแยก (`ordersByPeriod`) → มี source of truth สองที่ที่อาจไม่ตรงกัน

### H9. ลบสมาชิกในหน้า Team ไม่ได้จริง แต่ขึ้นว่าสำเร็จ
`components/Team.tsx:201` — ไม่มี DELETE policy บน `profiles` ในทุก migration → Supabase ลบ 0 แถวโดยไม่มี error → toast "ลบสมาชิกแล้ว" แต่รีเฟรชแล้วกลับมา และถึงลบได้ ผู้ใช้ใน `auth.users` ก็ยังอยู่และ login ได้ (ต้องลบผ่าน Admin API ฝั่ง server)
**pattern ทั่วทั้งแอป**: `update/delete` ไม่มี `.select()` ตามหลัง → ถ้า RLS บล็อก จะได้ "สำเร็จ" ปลอม

### H10. Log การมอบหมายของ editor หายเงียบ
`content_assignment_log` INSERT policy ให้แค่ admin/manager แต่ editor สร้าง/แก้ content และมอบหมายได้ → `logAssignment` (`components/Contents.tsx` ~277) ล้มเหลวเงียบ (ไม่เช็ค error) → "มอบหมายโดย" ใน My Tasks ว่าง; matrix ใน `profile-context.tsx` บอกว่า editor insert ได้ ซึ่งไม่ตรงกับ DB

---

## 🟡 กลาง

- **M1. ล้าง cache ตอน logout ไม่เคยทำงาน** — `app/(app)/layout.tsx:197` ใช้ `profile` จาก closure ตอน mount (เป็น `null` เสมอ) → ข้อมูล IndexedDB ของผู้ใช้คนก่อนค้างในเครื่อง (เครื่องใช้ร่วมกัน); Service Worker cache ไฟล์จาก Supabase Storage (`public/sw.js:179`) ไว้หลัง logout ด้วย
- **M2. Push subscription ไม่ผูกกับการ logout** — ผู้ใช้ B login บน browser เดียวกันแล้วเปิดแจ้งเตือน → endpoint เดียวกันมี 2 แถว (A และ B) → เครื่องได้แจ้งเตือนของ A ต่อ; ปุ่ม "ยกเลิก" (`PushNotificationSetup.tsx:126`) ไม่ลบแถวใน DB; `pushsubscriptionchange` ใน `sw.js:322` ไม่ส่ง subscription ใหม่ให้ backend (มี TODO) → push หยุดเงียบเมื่อหมดอายุ
- **M3. Network error ตอนโหลดโปรไฟล์ → ถูกส่งไปหน้า /pending** — `layout.tsx` `init()` ถือว่า error ใด ๆ = ยังไม่อนุมัติ ผู้ใช้ PWA ที่ offline จะเห็นหน้า "รออนุมัติ"
- **M4. Team view ใน My Tasks กดแล้วไม่เกิดอะไร** — `TeamView.tsx:110` บังคับ `myRole='producer'` สำหรับปุ่ม แต่ `advanceStatus` ใช้ `task.myRole` จริง (เช่น `approver`) → ไม่มี transition → no-op เงียบ; งานที่ผู้ใช้มีหลาย role แสดงซ้ำหลายแถว
- **M5. งานค้างถาวรเมื่อไม่มี approver** — ส่งอนุมัติได้แม้ `approver_id` ว่าง แล้วไม่มีใครเห็นปุ่มอนุมัติใน My Tasks
- **M6. Badge จำนวนงานไม่ตรงกับหน้า My Tasks** — `layout.tsx` นับไม่รวม `extra_assignee_ids / extra_approver_ids`
- **M7. `seq` ของ content ซ้ำได้** — ไม่มี UNIQUE(product_id, seq); เปลี่ยน product ใน modal แก้ไขแล้ว seq ไม่ถูกคำนวณใหม่; เพิ่มพร้อมกันได้เลขเดียวกัน
- **M8. `TODAY` คำนวณครั้งเดียวตอนโหลด module** (`Sales.tsx:74` และที่อื่น) — PWA ที่เปิดค้างข้ามคืนใช้วันที่ผิด
- **M9. Engine ใช้ `products.id` เป็น entity** แต่ `notifySalesTargetReached` ส่ง `productId` (ซึ่งน่าจะเป็นรหัส text `product_id`) → audience แบบ person-role หา entity ไม่เจอ

## ⚪ ต่ำ / ข้อสังเกต

- `components/MyTasks_old.tsx`, `my-tasks/Filters_old.tsx` เป็นโค้ดตายขนาดใหญ่ ควรลบ
- `resolveAudience` แบบ `brand` ส่งให้ editor ทุกคนโดยไม่กรอง brand (มี comment ว่ายังไม่ทำ)
- ผู้ใช้แก้ `email` ในโปรไฟล์ตัวเองได้ (trigger ไม่ล็อก) → อีเมลที่แสดงในทีมไม่ตรงกับอีเมล login
- guard ของ /team, /settings, /backup เป็นฝั่ง client อย่างเดียว (โอเคถ้า RLS ถูก แต่ดู C5)
- `.env.local` ถูก ignore แล้ว (`.env*`) — ดี; แต่ถ้าเคย commit ไปก่อนหน้า ควร rotate `VERCEL_OIDC_TOKEN`, `VAPID_PRIVATE_KEY`, `CRON_SECRET`

## สิ่งที่ทำได้ดี

- API `/api/push/subscribe` ใช้ user จาก session ไม่เชื่อ body; `/api/push/send` และ cron ล็อกด้วย `CRON_SECRET` แบบ fail-closed
- `safeInternalUrl` กัน push พาไปเว็บภายนอก
- Signup trigger ไม่เชื่อ role จาก metadata แล้ว และ `brand_access` ถูกล็อกจาก non-admin (migration 2026-12-08)
- `useMyTasksData` กัน race ของ request ซ้อนด้วย `reqRef`

## ลำดับที่แนะนำให้แก้

1. C4 (ลบ test credentials + เช็คว่าบัญชี `*@nexo.dev` ใน DB จริงยังมีไหม) และ C5 (ดึง schema/policy จริงมาเทียบ)
2. C1/C2 ปิดโหมด replace ไว้ก่อนจนกว่าจะแก้ให้ครบตาราง + paginate + reset sequence
3. C3 ทำหน้าตั้งรหัสผ่านใหม่
4. H5/H6/H7/H9 ย้าย logic สำคัญ (อนุมัติ, เลื่อนสถานะ, ลบผู้ใช้) ไปไว้ฝั่ง DB (RPC/trigger) หรือ API route และเช็คผลทุก update
5. H1–H4 ระบบแจ้งเตือน

---

## อัปเดต 2026-12-08 — แก้ C1–C4 แล้ว + ข้อมูลจาก DB จริง

**แก้แล้ว**
- **C1** การกู้คืนย้ายไปเป็นฟังก์ชัน `public.admin_restore_backup(p_data, p_mode)` (migration `20261208120000_admin_restore_backup_rpc.sql`, apply ขึ้น DB จริงแล้ว) — ทำใน transaction เดียว, เฉพาะ admin ที่ approved, โหมด replace ต้องมีครบทุกตาราง, ล้าง child→parent แล้วโหลด parent→child, ตั้ง sequence ใหม่ · ทดสอบกับข้อมูลจริงใน transaction ที่ rollback: viewer ถูกปฏิเสธ, backup ไม่ครบถูกปฏิเสธ, replace ทั้งชุดได้จำนวนแถวเท่าเดิมทุกตาราง
- **C2** Export แบ่งหน้าทีละ 1,000 แถว, เพิ่มตาราง `app_settings`, `product_features`, `content_assets`, `content_assignment_log`, `ad_contents` (backup v2.0), ถ้าอ่านตารางไหนไม่ได้จะไม่สร้างไฟล์, ไม่ export `resend_api_key`
- **C3** หน้าใหม่ `app/reset-password/page.tsx` + ลิงก์ในอีเมลชี้มาหน้านี้
- **C4** ~~ลบ test credentials และแผง Dev Tools ออกจากหน้า login~~ → **เอากลับมาตามคำขอ (ยังต้องใช้ทดสอบ)** — ต้องลบก่อนเปิดให้ผู้ใช้จริง

**ข้อมูลจาก DB จริง (ต่างจากไฟล์ migration)**
- products มี SELECT policy 4 ตัว รวม "View all products v2" → editor เห็นทุก product; contents ใช้ "View contents" แบบกว้าง → editor เห็นทุก content (migration `20261106` ไม่ได้ถูกใช้จริง)
- `content_assignment_log` INSERT อนุญาต editor แล้ว → **H10 ไม่เกิดบน DB จริง**
- 🔴 **ใหม่**: `app_settings` อ่านได้โดยผู้ใช้ที่ approved ทุกคน และมีแถว `resend_api_key` → viewer/editor อ่าน API key ของ Resend ได้
- บัญชีทดสอบ `admin/manager/editor/viewer@nexo.dev` ยัง approved อยู่ (admin login ล่าสุดวันนี้)
- ✅ **แก้แล้ว (`resend_api_key`)**: migration `20261208130000_hide_secret_app_settings.sql` (apply ขึ้น DB จริงแล้ว) — แถวลับใน `app_settings` อ่านได้เฉพาะ admin; ทดสอบแล้ว: admin เห็น 20 แถว, manager/editor/viewer เห็น 19 แถว (ไม่มี key), anon เห็น 3 แถว brand เหมือนเดิม · ตอนแก้ key ยังว่างอยู่ จึงไม่มีอะไรรั่ว ไม่ต้อง rotate · เพิ่ม key ลับใหม่ได้ที่ `public.is_secret_app_setting()`
