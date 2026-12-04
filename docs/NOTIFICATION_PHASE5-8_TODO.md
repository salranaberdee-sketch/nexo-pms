# Notification System - Phase 5-8 Implementation Plan

> แผนการดำเนินงานที่เหลือ: User Preferences, Inbox, Push, Cron Jobs

---

## 🎯 Phase 5: User Preferences UI (Priority 1)

**Estimated Time:** 4-6 hours

### Files to Create/Edit

1. **เพิ่ม Section ใน `components/Settings.tsx`** (existing file)
   - ใส่หลัง Theme Section, ก่อน Install Section
   - ชื่อ section: "การแจ้งเตือนส่วนตัว"
   - Load user prefs + event catalog
   - Show only unlocked events
   - Toggle enable/disable per event
   - Channel selector (in-app, push) แบบ checkbox
   - Quiet hours time picker (start, end)
   - Mute controls (1 hr, today, 1 week, until date)
   - Reset button → DELETE FROM notification_user_prefs WHERE user_id = ...
   - ถ้ามี audit rows → แสดง "คุณเปลี่ยนการตั้งค่า X ครั้ง" พร้อมลิงก์ดู log

### UI Components Needed

```typescript
<EventPrefToggle 
  event={event}
  pref={userPref}
  locked={rule.locked}
  onToggle={(enabled) => updatePref(event.event_key, { enabled })}
/>

<ChannelSelector
  channels={userPref.channels}
  onChange={(channels) => updatePref(event.event_key, { channels })}
/>

<QuietHoursPicker
  start={userPref.quiet_hours_start}
  end={userPref.quiet_hours_end}
  onChange={(start, end) => updatePref(event.event_key, { quiet_hours_start: start, quiet_hours_end: end })}
/>

<MuteControls
  mutedUntil={userPref.muted_until}
  onMute={(duration) => muteFor(duration)}
  onUnmute={() => unmute()}
/>
```

### API Calls

```typescript
// Load user prefs
const { data: prefs } = await supabase
  .from('notification_user_prefs')
  .select('*')
  .eq('user_id', userId)

// Update pref
await supabase
  .from('notification_user_prefs')
  .upsert({
    user_id: userId,
    event_key: eventKey,
    enabled: newValue,
    channels: newChannels,
    // ...
  })

// Insert audit log
await supabase
  .from('notification_settings_audit')
  .insert({
    changed_by: userId,
    change_type: 'user_pref',
    event_key: eventKey,
    affected_user_id: userId,
    before_value: oldPref,
    after_value: newPref,
    change_reason: 'User updated own preferences',
  })
```

### Acceptance Criteria

- [ ] User เห็น event ที่ไม่ถูกล็อก
- [ ] User toggle event แล้ว pref ถูกบันทึก
- [ ] Event ที่ถูกล็อกแสดงเป็น disabled + tooltip "Admin ล็อกการตั้งค่านี้"
- [ ] Quiet hours ใช้งานได้ (time picker)
- [ ] Mute ชั่วคราวใช้งานได้ (preset buttons + custom date)
- [ ] Reset button ลบ prefs ทั้งหมดของ user แล้วใช้ default

---

## 🔔 Phase 6: Notification Inbox UI (Priority 1)

**Estimated Time:** 6-8 hours

### Files to Create

1. **`components/NotificationInbox.tsx`**
   - Drawer/Modal แสดง list notifications
   - Tabs: All, Unread, Action Required
   - Filter by category (dropdown)
   - Sort by date (desc)
   - Mark as read (single + bulk)
   - Dismiss (single + bulk)
   - Deep link to entity (content, product, ad, etc.)
   - Infinite scroll หรือ pagination
   - Real-time updates (Supabase Realtime)

2. **เพิ่ม Bell Icon ใน `components/Sidebar.tsx`**
   - แสดง badge ถ้ามี unread
   - คลิกเปิด NotificationInbox drawer
   - Subscribe realtime updates เพื่ออัปเดต badge count

### Component Structure

```typescript
<NotificationInbox
  open={drawerOpen}
  onClose={() => setDrawerOpen(false)}
  initialTab="unread"
/>

// Inside component:
function NotificationInbox({ open, onClose, initialTab }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [filter, setFilter] = useState<'all' | 'unread' | 'action'>('all')
  const [category, setCategory] = useState<string | null>(null)
  
  // Load notifications
  useEffect(() => {
    loadNotifications()
    
    // Subscribe to realtime updates
    const subscription = supabase
      .channel('notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      }, (payload) => {
        setNotifications(prev => [payload.new, ...prev])
        playSound() // optional notification sound
      })
      .subscribe()
      
    return () => { subscription.unsubscribe() }
  }, [])
  
  // Mark as read
  async function markAsRead(notificationId: number) {
    await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', notificationId)
      
    setNotifications(prev => 
      prev.map(n => n.id === notificationId ? { ...n, read_at: new Date().toISOString() } : n)
    )
  }
  
  // Deep link
  function handleNotificationClick(notification: Notification) {
    if (notification.action_url) {
      router.push(notification.action_url)
    } else if (notification.entity_type && notification.entity_id) {
      // Generate URL from entity
      const url = generateEntityUrl(notification.entity_type, notification.entity_id)
      router.push(url)
    }
    
    // Mark as read
    if (!notification.read_at) {
      markAsRead(notification.id)
    }
    
    onClose()
  }
  
  return (
    <Drawer open={open} onClose={onClose}>
      <div className="...">
        <h2>การแจ้งเตือน</h2>
        
        <Tabs value={filter} onChange={setFilter}>
          <Tab value="all">ทั้งหมด</Tab>
          <Tab value="unread">ยังไม่อ่าน ({unreadCount})</Tab>
          <Tab value="action">ต้องลงมือทำ</Tab>
        </Tabs>
        
        <FilterDropdown
          categories={['content', 'product', 'ad', 'sales', 'team', 'system']}
          selected={category}
          onChange={setCategory}
        />
        
        <List>
          {filteredNotifications.map(notification => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onClick={() => handleNotificationClick(notification)}
              onMarkAsRead={() => markAsRead(notification.id)}
              onDismiss={() => dismiss(notification.id)}
            />
          ))}
        </List>
        
        {hasMore && <button onClick={loadMore}>โหลดเพิ่ม</button>}
      </div>
    </Drawer>
  )
}
```

### Sidebar Bell Icon

```typescript
// In Sidebar.tsx
const [notificationCount, setNotificationCount] = useState(0)
const [inboxOpen, setInboxOpen] = useState(false)

useEffect(() => {
  loadUnreadCount()
  
  const subscription = supabase
    .channel('unread_count')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'notifications',
      filter: `user_id=eq.${userId}`,
    }, () => {
      loadUnreadCount()
    })
    .subscribe()
    
  return () => { subscription.unsubscribe() }
}, [userId])

async function loadUnreadCount() {
  const { count } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .is('read_at', null)
    
  setNotificationCount(count || 0)
}

// In JSX:
<button onClick={() => setInboxOpen(true)} className="relative">
  <IconBell />
  {notificationCount > 0 && (
    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-5 w-5 flex items-center justify-center">
      {notificationCount > 99 ? '99+' : notificationCount}
    </span>
  )}
</button>

<NotificationInbox open={inboxOpen} onClose={() => setInboxOpen(false)} />
```

### Acceptance Criteria

- [ ] Bell icon แสดงใน Sidebar
- [ ] Badge แสดงจำนวน unread
- [ ] คลิก bell เปิด drawer
- [ ] Notification list แสดงถูกต้อง
- [ ] Filter (all/unread/action) ทำงาน
- [ ] Category filter ทำงาน
- [ ] Mark as read ทำงาน (single + bulk)
- [ ] Dismiss ทำงาน
- [ ] Deep link ไปหน้างาน/สินค้า/โฆษณา ถูกต้อง
- [ ] Realtime update ทำงาน (ส่ง notification ใหม่เข้ามา → inbox อัปเดตทันที)
- [ ] Infinite scroll หรือ pagination ทำงาน

---

## 📱 Phase 7: Web Push Notification (Priority 2)

**Estimated Time:** 8-12 hours

### Prerequisites

- **VAPID keys:** Generate public/private key pair
- **Service Worker:** แก้ `public/sw.js` ให้รองรับ push event
- **User subscription:** เก็บ push subscription ต่ออุปกรณ์

### Steps

#### 1. Generate VAPID Keys

```bash
npx web-push generate-vapid-keys
```

ได้:
```
Public Key: BKxg...xyz
Private Key: abc...123
```

เพิ่มใน `.env.local` + Vercel env vars:

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BKxg...xyz
VAPID_PRIVATE_KEY=abc...123  # ห้าม NEXT_PUBLIC_ - server-side only
VAPID_EMAIL=mailto:admin@nexo.dev
```

#### 2. Create `user_push_subscriptions` Table

```sql
CREATE TABLE public.user_push_subscriptions (
  id BIGSERIAL PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL,
  p256dh_key TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  user_agent TEXT,
  device_type TEXT,  -- 'mobile', 'desktop', 'ios', 'android'
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, endpoint)
);

CREATE INDEX idx_user_push_subscriptions_user_id ON user_push_subscriptions(user_id);

-- RLS
ALTER TABLE user_push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own subscriptions only" ON user_push_subscriptions
  FOR ALL TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));
```

#### 3. แก้ Service Worker (`public/sw.js`)

```javascript
// Add push event listener
self.addEventListener('push', (event) => {
  if (!event.data) return
  
  const data = event.data.json()
  const { title, body, icon, badge, data: notificationData } = data
  
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: icon || '/icon-192.png',
      badge: badge || '/icon-badge.png',
      data: notificationData,
      tag: notificationData.notification_id,  // prevent duplicate
      renotify: true,
    })
  )
})

// Add notification click handler
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  
  const url = event.notification.data.action_url || '/'
  event.waitUntil(
    clients.openWindow(url)
  )
})
```

Bump CACHE_VERSION เมื่อแก้ sw.js!

#### 4. Request Permission + Subscribe

สร้าง `lib/use-push.ts`:

```typescript
export function usePush() {
  const [permission, setPermission] = useState<NotificationPermission>('default')
  const [subscription, setSubscription] = useState<PushSubscription | null>(null)
  
  useEffect(() => {
    if ('Notification' in window) {
      setPermission(Notification.permission)
    }
  }, [])
  
  async function requestPermission() {
    if (!('Notification' in window)) {
      alert('Browser ของคุณไม่รองรับ push notification')
      return false
    }
    
    const result = await Notification.requestPermission()
    setPermission(result)
    
    if (result === 'granted') {
      await subscribe()
      return true
    }
    
    return false
  }
  
  async function subscribe() {
    const registration = await navigator.serviceWorker.ready
    
    const sub = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!),
    })
    
    setSubscription(sub)
    
    // Save to database
    const { endpoint, keys } = sub.toJSON()
    await savePushSubscription({
      endpoint: endpoint!,
      p256dh: keys!.p256dh!,
      auth: keys!.auth!,
    })
  }
  
  async function unsubscribe() {
    if (!subscription) return
    await subscription.unsubscribe()
    await deletePushSubscription(subscription.endpoint)
    setSubscription(null)
  }
  
  return { permission, subscription, requestPermission, unsubscribe }
}

function urlBase64ToUint8Array(base64String: string) {
  // ... (standard VAPID key conversion)
}

async function savePushSubscription(sub: { endpoint: string; p256dh: string; auth: string }) {
  const supabase = createClient()
  await supabase.from('user_push_subscriptions').upsert({
    user_id: (await supabase.auth.getUser()).data.user!.id,
    endpoint: sub.endpoint,
    p256dh_key: sub.p256dh,
    auth_key: sub.auth,
    user_agent: navigator.userAgent,
    device_type: detectDeviceType(),
  })
}
```

#### 5. UI สำหรับ Enable Push

เพิ่มใน Settings หรือ InstallPrompt:

```typescript
const { permission, requestPermission, unsubscribe } = usePush()

{permission === 'default' && (
  <button onClick={requestPermission}>เปิดการแจ้งเตือนแบบ Push</button>
)}

{permission === 'granted' && (
  <div>
    <span>✓ เปิดการแจ้งเตือนแบบ Push แล้ว</span>
    <button onClick={unsubscribe}>ปิด</button>
  </div>
)}

{permission === 'denied' && (
  <p>คุณปฏิเสธการแจ้งเตือนแล้ว กรุณาเปิดในการตั้งค่า browser</p>
)}
```

#### 6. Send Push API

สร้าง API route `app/api/push/send/route.ts`:

```typescript
import webpush from 'web-push'
import { createClient } from '@supabase/supabase-js'

webpush.setVapidDetails(
  process.env.VAPID_EMAIL!,
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
  process.env.VAPID_PRIVATE_KEY!
)

export async function POST(req: Request) {
  const { userId, title, body, actionUrl, notificationId } = await req.json()
  
  // Load user subscriptions
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!  // server-side only
  )
  
  const { data: subs } = await supabase
    .from('user_push_subscriptions')
    .select('*')
    .eq('user_id', userId)
  
  if (!subs || subs.length === 0) return Response.json({ sent: 0 })
  
  // Send push to all devices
  const results = await Promise.allSettled(
    subs.map(sub =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh_key,
            auth: sub.auth_key,
          },
        },
        JSON.stringify({
          title,
          body,
          icon: '/icon-192.png',
          badge: '/icon-badge.png',
          data: { action_url: actionUrl, notification_id: notificationId },
        })
      )
    )
  )
  
  // Clean up expired subscriptions (410 Gone)
  const expiredEndpoints = results
    .map((r, i) => ({ result: r, endpoint: subs[i].endpoint }))
    .filter(({ result }) => result.status === 'rejected' && (result.reason as any)?.statusCode === 410)
    .map(({ endpoint }) => endpoint)
  
  if (expiredEndpoints.length > 0) {
    await supabase
      .from('user_push_subscriptions')
      .delete()
      .in('endpoint', expiredEndpoints)
  }
  
  const sent = results.filter(r => r.status === 'fulfilled').length
  return Response.json({ sent, total: subs.length })
}
```

#### 7. Integrate with Notification Engine

แก้ `lib/notification-engine.ts` → ส่วนท้าย `insertNotification()`:

```typescript
// After INSERT notification to DB:
if (pref.channels.includes('push')) {
  // Trigger push notification
  await fetch('/api/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      userId: recipientId,
      title,
      body: message,
      actionUrl: null,  // TODO: generate from entity
      notificationId: insertedId,
    }),
  }).catch(err => console.error('[notification] Push send failed:', err))
}
```

### iOS Limitation

**iOS Safari ต้องติดตั้งเป็น PWA ก่อน** (Add to Home Screen) ถึงจะรับ push ได้

เพิ่มข้อความเตือนใน Settings:

```typescript
{platform === 'ios' && permission === 'default' && (
  <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-lg text-sm">
    <p className="font-semibold mb-1">หมายเหตุสำหรับ iOS</p>
    <p>ต้องติดตั้งแอปลง Home Screen ก่อน ถึงจะเปิด push notification ได้</p>
    <p className="mt-2 text-xs text-gray-600">
      1. กด Share → Add to Home Screen<br />
      2. เปิดแอปจาก Home Screen<br />
      3. กดปุ่ม "เปิดการแจ้งเตือน" อีกครั้ง
    </p>
  </div>
)}
```

### Acceptance Criteria

- [ ] Generate VAPID keys + เพิ่มใน env vars
- [ ] `user_push_subscriptions` table created
- [ ] Service Worker รองรับ push event
- [ ] Request permission UI ทำงาน
- [ ] Subscribe/unsubscribe ทำงาน
- [ ] Push subscription บันทึกลง DB
- [ ] API `/api/push/send` ส่ง push ได้
- [ ] Notification engine เรียก push API เมื่อ channel = 'push'
- [ ] ทดสอบ push บน desktop browser (Chrome/Edge/Firefox)
- [ ] ทดสอบ push บน Android browser
- [ ] ทดสอบ push บน iOS PWA (ติดตั้ง Home Screen แล้ว)
- [ ] iOS limitation documentation อธิบายชัดเจน

---

## ⏰ Phase 8: Cron Jobs / Scheduled Events (Priority 3)

**Estimated Time:** 6-8 hours

### Vercel Cron Limitations

ตรวจแผน Vercel ที่ใช้:
- **Hobby plan:** Cron runs ทุก 24 ชม (ไม่สามารถ hourly)
- **Pro plan:** Cron runs ได้ทุกนาที

**แนวทาง:**
- ถ้าใช้ Hobby → รวม cron jobs ทั้งหมดไว้ job เดียว รันทุกวัน 08:00 AM (Asia/Bangkok)
- ถ้าใช้ Pro → แยก cron jobs ตามความถี่

### Cron Jobs ที่ต้องทำ

| Event | Frequency | Logic |
|---|---|---|
| `content.deadline_soon` | ทุก 6 ชม (Pro) หรือ daily (Hobby) | SELECT contents WHERE deadline BETWEEN NOW() AND NOW() + INTERVAL '3 days' AND status NOT IN ('โพสต์แล้ว') |
| `content.deadline_today` | ทุกเช้า 08:00 | SELECT contents WHERE deadline = CURRENT_DATE AND status NOT IN ('โพสต์แล้ว') |
| `content.overdue` | ทุก 12 ชม (Pro) หรือ daily (Hobby) | SELECT contents WHERE deadline < CURRENT_DATE AND status NOT IN ('โพสต์แล้ว') |
| `content.post_today` | ทุกเช้า 08:00 | SELECT contents WHERE scheduled_post_date = CURRENT_DATE AND status = 'กำหนดโพสต์' |
| `ad.budget_low` | ทุก 12 ชม (Pro) หรือ daily (Hobby) | SELECT ads WHERE budget_remaining < (budget_allocated * 0.1) AND budget_allocated > 0 |
| `ad.campaign_ending_soon` | ทุกวัน 09:00 | SELECT ads WHERE end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '3 days' |
| `sales.below_target` | ทุกสัปดาห์จันทร์ 09:00 | SELECT sales WHERE (actual_sales / sales_target_amount) < 0.8 AND (days_elapsed / total_days) >= 0.8 |

### Implementation

#### Option 1: Single Vercel Cron (Hobby Plan)

สร้าง `app/api/cron/notifications/route.ts`:

```typescript
export async function GET(req: Request) {
  // Verify cron secret
  const authHeader = req.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return new Response('Unauthorized', { status: 401 })
  }
  
  const results = {
    deadline_soon: await checkDeadlineSoon(),
    deadline_today: await checkDeadlineToday(),
    overdue: await checkOverdue(),
    post_today: await checkPostToday(),
    budget_low: await checkBudgetLow(),
    campaign_ending: await checkCampaignEnding(),
    // sales_below_target runs only on Monday
    ...(isMonday() ? { sales_below_target: await checkSalesBelowTarget() } : {}),
  }
  
  return Response.json(results)
}

async function checkDeadlineSoon() {
  const supabase = createServerClient()
  
  const threeDaysFromNow = new Date()
  threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3)
  
  const { data: contents } = await supabase
    .from('contents')
    .select('*, products(*)')
    .lte('deadline', threeDaysFromNow.toISOString().split('T')[0])
    .gte('deadline', new Date().toISOString().split('T')[0])
    .not('status', 'in', '("โพสต์แล้ว")')
  
  if (!contents) return { sent: 0 }
  
  // Send notification for each content
  const sent = await Promise.all(
    contents.map(content =>
      insertNotification({
        eventKey: 'content.deadline_soon',
        variables: {
          title: content.title,
          deadline: content.deadline,
          days_left: calculateDaysLeft(content.deadline).toString(),
        },
        entityType: 'content',
        entityId: content.id,
      })
    )
  )
  
  return { sent: sent.reduce((a, b) => a + b, 0), total: contents.length }
}

// ... (ทำนองเดียวกันสำหรับ cron jobs อื่นๆ)
```

ตั้งค่า `vercel.json`:

```json
{
  "crons": [{
    "path": "/api/cron/notifications",
    "schedule": "0 8 * * *"
  }]
}
```

#### Option 2: Supabase Edge Function (Alternative)

ถ้าไม่ต้องการใช้ Vercel Cron → ใช้ Supabase Edge Function + pg_cron

```sql
-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Schedule cron job
SELECT cron.schedule(
  'notification-deadline-check',
  '0 */6 * * *',  -- every 6 hours
  $$
  SELECT net.http_post(
    url := 'https://your-edge-function-url.supabase.co/check-deadlines',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer YOUR_ANON_KEY"}'::jsonb,
    body := '{}'::jsonb
  );
  $$
);
```

### Cooldown Logic

เพื่อกัน spam (ส่งซ้ำบ่อยเกิน) ใช้ `audience_rule_snapshot.last_sent`:

```typescript
// In insertNotification():
const { data: recentNotif } = await supabase
  .from('notifications')
  .select('created_at')
  .eq('user_id', recipientId)
  .eq('event_key', context.eventKey)
  .eq('entity_id', context.entityId)
  .order('created_at', { ascending: false })
  .limit(1)
  .single()

if (recentNotif) {
  const secondsSinceLastSent = (Date.now() - new Date(recentNotif.created_at).getTime()) / 1000
  const cooldown = rule?.cooldown_seconds || 0
  
  if (secondsSinceLastSent < cooldown) {
    console.log(`[notification] Cooldown active for ${eventKey} (${secondsSinceLastSent}s < ${cooldown}s)`)
    return 0  // skip
  }
}

// Continue with insert...
```

### Acceptance Criteria

- [ ] Cron endpoint created (`/api/cron/notifications`)
- [ ] Cron secret validation ทำงาน
- [ ] `vercel.json` cron schedule configured
- [ ] Deadline checks ทำงาน (deadline_soon, deadline_today, overdue, post_today)
- [ ] Budget checks ทำงาน (budget_low)
- [ ] Campaign ending check ทำงาน
- [ ] Sales check ทำงาน (runs only Monday)
- [ ] Cooldown logic implemented
- [ ] Cron job logs สามารถตรวจสอบได้ (Vercel Logs หรือ Supabase Logs)
- [ ] ทดสอบ manual trigger: `curl -H "Authorization: Bearer SECRET" https://your-domain.vercel.app/api/cron/notifications`

---

## ✅ Final Checklist (All Phases Complete)

- [ ] Phase 1: Schema + RLS
- [ ] Phase 2: Core Engine
- [ ] Phase 3: Workflow Integration
- [ ] Phase 4: Admin UI
- [ ] **Phase 5: User Preferences UI**
- [ ] **Phase 6: Notification Inbox**
- [ ] **Phase 7: Push Notification**
- [ ] **Phase 8: Cron Jobs**
- [ ] Alert() ทั้งหมดถูกแทนที่
- [ ] Digest Mode implemented (optional)
- [ ] Email channel (optional - ถ้าต้องการ)
- [ ] Mobile testing (iOS + Android PWA)
- [ ] Load testing (1000+ notifications)
- [ ] Documentation updated
- [ ] User guide created

---

## 🚀 Deployment Checklist

### Environment Variables

```env
# .env.local (development)
NEXT_PUBLIC_SUPABASE_URL=https://plbiokygjkohoaucdxpo.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BKxg...xyz

# Server-side only (Vercel env vars)
SUPABASE_SERVICE_ROLE_KEY=eyJ...  # for push API
VAPID_PRIVATE_KEY=abc...123
VAPID_EMAIL=mailto:admin@nexo.dev
CRON_SECRET=random-secret-string-here
```

### Vercel Project Settings

```bash
# Add env vars
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add VAPID_PRIVATE_KEY
vercel env add VAPID_EMAIL
vercel env add CRON_SECRET

# Deploy
vercel --prod
```

### Post-Deployment

1. ตรวจ Supabase RLS ว่า policies ทั้งหมดทำงาน
2. ทดสอบ notification inbox (bell icon → drawer เปิด → แสดง list)
3. ทดสอบ admin settings (toggle event → reload page → ยังเปิดอยู่)
4. ทดสอบ user preferences (ปิด event → ส่ง notification → ไม่ได้รับ)
5. ทดสอบ push notification (desktop → push ถึง)
6. ทดสอบ cron job (manual trigger → notifications ถูกสร้าง)
7. Monitor Vercel logs หา errors
8. Monitor Supabase logs หา RLS violations

---

**Good Luck! 🚀**
