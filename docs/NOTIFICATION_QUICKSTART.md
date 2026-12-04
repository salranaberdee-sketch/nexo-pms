# Notification System - Quick Start Guide

> สำหรับ Developer ที่ต้องการเพิ่ม notification event ใหม่หรือใช้งานระบบ

---

## 🚀 การส่ง Notification จาก Application Code

### 1. Import helper function

```typescript
import { notifyContentAssigned } from '@/lib/notification-helpers'
```

### 2. เรียกใช้ใน async function

```typescript
// ตัวอย่าง: หลังจาก reassign task สำเร็จ
await notifyContentReassigned({
  contentId: task.id,
  title: task.title,
  previousOwner: oldOwner.name,
  newOwner: newOwner.name,
  reassignedBy: me.name,
  role: 'producer',
  recipientId: newOwner.id,
})
```

**หมายเหตุ:**
- Helper functions ทั้งหมด fail gracefully - notification ส่งไม่สำเร็จจะไม่ทำให้ main action ล้มเหลว
- ไม่ต้อง `try/catch` - error handling อยู่ใน helper แล้ว
- ไม่ต้องตรวจ return value - notification เป็น best-effort

---

## 🎯 Helper Functions ที่มีให้ใช้

### Content Events

| Function | ใช้เมื่อ | Recipient |
|---|---|---|
| `notifyContentAssigned` | มอบหมายงานใหม่ | ผู้ที่ได้รับมอบหมาย |
| `notifyContentReassigned` | เปลี่ยนผู้รับผิดชอบ | ผู้รับผิดชอบคนใหม่ |
| `notifyContentSubmittedForApproval` | ส่งงานรออนุมัติ | Approver(s) |
| `notifyContentApproved` | Approver อนุมัติ | Producer + Assigned To |
| `notifyContentRejected` | Approver ส่งกลับแก้ไข | Producer + Assigned To |
| `notifyContentScheduled` | กำหนดวันโพสต์ | Poster + Manager |
| `notifyContentPosted` | โพสต์แล้ว | Producer, Assigned To, Approver, Manager |

### Product Events

| Function | ใช้เมื่อ | Recipient |
|---|---|---|
| `notifyProductAssignedOwner` | กำหนด owner ใหม่ | Owner คนใหม่ |
| `notifyProductStatusChanged` | เปลี่ยนสถานะสินค้า | Owner + Manager + Admin (auto) |

### Team Events

| Function | ใช้เมื่อ | Recipient |
|---|---|---|
| `notifyUserPendingApproval` | User signup รออนุมัติ | Admin ทั้งหมด (auto) |
| `notifyUserApproved` | Admin อนุมัติ | User ที่ได้รับอนุมัติ |
| `notifyUserRejected` | Admin ปฏิเสธ | User ที่ถูกปฏิเสธ |
| `notifyRoleChanged` | Admin เปลี่ยน role | User ที่ถูกเปลี่ยน |

### Sales Events

| Function | ใช้เมื่อ | Recipient |
|---|---|---|
| `notifySalesTargetReached` | ยอดขายถึงเป้า | Owner + Manager + Admin (auto) |

### System Events

| Function | ใช้เมื่อ | Recipient |
|---|---|---|
| `notifyAppUpdated` | Service Worker detect new version | ทุกคน (auto) |

---

## 🛠️ เพิ่ม Event ใหม่ (Step-by-Step)

### 1. เพิ่ม Event ใน Catalog

แก้ไฟล์ `lib/notification-seed-catalog.ts`:

```typescript
{
  event_key: 'ad.budget_critical',
  display_name: 'งบโฆษณาเหลือน้อยมาก (<5%)',
  category: 'ad',
  description: 'Cron check budget_remaining < 5%',
  default_enabled: true,
  default_audience_type: 'person-role',
  default_audience_config: { person_roles: ['managed_by'], roles: ['manager', 'admin'] },
  default_channels: ['in-app', 'push'],
  default_priority: 'action',
  default_visibility: 'shared',
  available_variables: ['campaign_name', 'budget_remaining', 'budget_allocated'],
  template_thai: 'งบโฆษณา "{campaign_name}" เหลือน้อยมาก! เหลือเพียง {budget_remaining} บาท',
},
```

### 2. Seed ลง Database

```sql
INSERT INTO notification_event_types (
  event_key, display_name, category, description,
  default_enabled, default_audience_type, default_audience_config,
  default_channels, default_priority, default_visibility,
  available_variables, template_thai
) VALUES (
  'ad.budget_critical',
  'งบโฆษณาเหลือน้อยมาก (<5%)',
  'ad',
  'Cron check budget_remaining < 5%',
  true,
  'person-role',
  '{"person_roles": ["managed_by"], "roles": ["manager", "admin"]}',
  '{in-app,push}',
  'action',
  'shared',
  '{campaign_name,budget_remaining,budget_allocated}',
  'งบโฆษณา "{campaign_name}" เหลือน้อยมาก! เหลือเพียง {budget_remaining} บาท'
);
```

หรือใช้ Supabase MCP:

```bash
supabase-mcp execute_sql --query="INSERT INTO ..."
```

### 3. สร้าง Helper Function

แก้ไฟล์ `lib/notification-helpers.ts`:

```typescript
export async function notifyAdBudgetCritical(params: {
  campaignId: number
  campaignName: string
  budgetRemaining: string
  budgetAllocated: string
}) {
  await safeNotify({
    eventKey: 'ad.budget_critical',
    variables: {
      campaign_name: params.campaignName,
      budget_remaining: params.budgetRemaining,
      budget_allocated: params.budgetAllocated,
    },
    entityType: 'ad',
    entityId: params.campaignId,
  })
}
```

### 4. เรียกใช้จาก Application Code

```typescript
// เช่น ใน Ads.tsx หรือ Cron job
if (budgetRemaining < budgetAllocated * 0.05) {
  await notifyAdBudgetCritical({
    campaignId: ad.id,
    campaignName: ad.campaign_name,
    budgetRemaining: budgetRemaining.toLocaleString(),
    budgetAllocated: budgetAllocated.toLocaleString(),
  })
}
```

---

## 🎨 Customizing Notifications (Admin)

### หน้า Admin Settings

1. เข้า `/notifications-settings` (admin only)
2. เลือกหมวด event ที่ต้องการ
3. Toggle เปิด/ปิด event
4. กดปุ่ม "ล็อก" ถ้าต้องการบังคับส่ง (user ปิดไม่ได้)

### แก้ Template (Advanced)

```sql
UPDATE notification_rules
SET template_override = 'งบโฆษณา "{campaign_name}" เหลือเพียง {budget_remaining} บาท! 🚨'
WHERE event_key = 'ad.budget_critical';
```

### แก้ Audience (Advanced)

```sql
-- ส่งให้เฉพาะ admin
UPDATE notification_rules
SET audience_type = 'role',
    audience_config = '{"roles": ["admin"]}'
WHERE event_key = 'ad.budget_critical';
```

---

## 🔍 Debugging Notifications

### 1. ตรวจว่า Event ถูกสร้างหรือไม่

```sql
SELECT * FROM notifications
WHERE event_key = 'content.assigned'
ORDER BY created_at DESC
LIMIT 10;
```

### 2. ตรวจว่า Rule เปิดอยู่หรือไม่

```sql
SELECT * FROM notification_rules
WHERE event_key = 'content.assigned';
```

### 3. ตรวจว่า User Pref ปิดไว้หรือไม่

```sql
SELECT * FROM notification_user_prefs
WHERE user_id = '<uuid>'
AND event_key = 'content.assigned';
```

### 4. ตรวจ Audience Resolution

```sql
-- ดูว่า notification นี้ส่งให้ใครบ้าง
SELECT user_id, audience_rule_snapshot
FROM notifications
WHERE id = <notification_id>;
```

---

## ⚠️ Common Pitfalls

### ❌ ห้ามทำ

```typescript
// ❌ ห้าม hardcode recipient IDs ใน helper
await insertNotification({
  eventKey: 'content.assigned',
  recipientIds: ['uuid-1', 'uuid-2'], // hardcode!
  ...
})
```

**ทำไมผิด:** ถ้า user ปิด notification event นี้ไว้ ก็จะยังได้รับอยู่ดี

### ✅ ทำแบบนี้แทน

```typescript
// ✅ ถูก - ใช้ helper function ที่มี audience resolution
await notifyContentAssigned({
  recipientId: newAssignee.id,  // explicit recipient
  ...
})
```

หรือ

```typescript
// ✅ ใช้ event catalog default audience
await insertNotification({
  eventKey: 'sales.target_reached',
  // ไม่ระบุ recipientIds - ใช้ default จาก event catalog
  variables: { ... },
})
```

---

## 📚 Reference

- Event Catalog: `docs/notification-event-catalog.md`
- Core Engine: `lib/notification-engine.ts`
- Helper Functions: `lib/notification-helpers.ts`
- Admin UI: `components/NotificationSettings.tsx`
- RLS Policies: Search for `CREATE POLICY` in migration files

---

## 🆘 Need Help?

1. ตรวจ console log: `[notification-engine]` prefix
2. ตรวจ Supabase logs: `supabase logs` หรือ Dashboard
3. ตรวจ RLS policies: `get_advisors(security)`
4. อ่าน Phase 1-4 completion doc: `docs/PHASE_1-4_COMPLETE.md`
