/**
 * UserNotificationPreferences.tsx
 * Phase 5: User-level notification preferences
 * Individual users can enable/disable specific event notifications
 */

'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'
import type { Tables } from '@/src/types/database'

type EventType = Tables<'notification_event_types'>
type NotificationRule = Tables<'notification_rules'>
type UserPref = Tables<'notification_user_prefs'>

const CATEGORY_LABELS: Record<string, string> = {
  content: 'งาน Content',
  product: 'สินค้า',
  ad: 'โฆษณา',
  sales: 'ยอดขาย',
  team: 'ทีมและบัญชี',
  system: 'ระบบ',
}

const CHANNEL_LABELS: Record<string, string> = {
  inbox: 'กล่องข้อความ',
  email: 'อีเมล',
  push: 'แจ้งเตือนบนหน้าจอ',
}

function IconBell() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  )
}

export function UserNotificationPreferences() {
  const me = useProfile()
  const [events, setEvents] = useState<EventType[]>([])
  const [rules, setRules] = useState<Record<string, NotificationRule>>({})
  const [prefs, setPrefs] = useState<Record<string, UserPref>>({})
  const [loading, setLoading] = useState(true)
  const [quietStart, setQuietStart] = useState('')
  const [quietEnd, setQuietEnd] = useState('')
  const [savingQuiet, setSavingQuiet] = useState(false)

  useEffect(() => {
    if (!me) {
      setLoading(false)
      return
    }
    
    async function load() {
      const supabase = createClient()

      const [eventsRes, rulesRes, prefsRes, quietRes] = await Promise.all([
        supabase.from('notification_event_types').select('*').order('category').order('event_key'),
        supabase.from('notification_rules').select('*'),
        supabase.from('notification_user_prefs').select('*').eq('user_id', me.id),
        supabase.from('notification_user_prefs').select('*').eq('user_id', me.id).eq('event_key', '__quiet_hours').maybeSingle(),
      ])

      if (eventsRes.data) setEvents(eventsRes.data)
      
      if (rulesRes.data) {
        const rulesMap: Record<string, NotificationRule> = {}
        rulesRes.data.forEach((r: NotificationRule) => rulesMap[r.event_key] = r)
        setRules(rulesMap)
      }

      if (prefsRes.data) {
        const prefsMap: Record<string, UserPref> = {}
        prefsRes.data.forEach((p: UserPref) => prefsMap[p.event_key] = p)
        setPrefs(prefsMap)
      }

      // Load quiet hours
      if (quietRes.data) {
        const start = quietRes.data.quiet_hours_start
        const end = quietRes.data.quiet_hours_end
        setQuietStart(start || '')
        setQuietEnd(end || '')
      }

      setLoading(false)
    }

    load()
  }, [me])

  async function toggleEventEnabled(eventKey: string, enabled: boolean) {
    if (!me) return
    const supabase = createClient()

    if (enabled) {
      // Enable: delete the user pref row (use system default)
      const { error } = await supabase
        .from('notification_user_prefs')
        .delete()
        .eq('user_id', me.id)
        .eq('event_key', eventKey)

      if (error) {
        showToast(error.message, 'error')
        return
      }

      setPrefs(prev => {
        const next = { ...prev }
        delete next[eventKey]
        return next
      })
      showToast('เปิดการแจ้งเตือนแล้ว')
    } else {
      // Disable: insert user pref with enabled = false
      const { data, error } = await supabase
        .from('notification_user_prefs')
        .insert({
          user_id: me.id,
          event_key: eventKey,
          enabled: false,
          channels: [],
        })
        .select()
        .single()

      if (error) {
        showToast(error.message, 'error')
        return
      }

      if (data) {
        setPrefs(prev => ({ ...prev, [eventKey]: data }))
      }
      showToast('ปิดการแจ้งเตือนแล้ว')
    }
  }

  async function toggleChannel(eventKey: string, channel: string, enabled: boolean) {
    if (!me) return
    const supabase = createClient()

    const pref = prefs[eventKey]
    const currentChannels = pref?.channels || []
    const newChannels = enabled
      ? [...currentChannels, channel]
      : currentChannels.filter(c => c !== channel)

    const { data, error } = await supabase
      .from('notification_user_prefs')
      .upsert({
        user_id: me.id,
        event_key: eventKey,
        enabled: pref?.enabled ?? true,
        channels: newChannels,
      })
      .select()
      .single()

    if (error) {
      showToast(error.message, 'error')
      return
    }

    if (data) {
      setPrefs(prev => ({ ...prev, [eventKey]: data }))
    }

    showToast(enabled ? `เปิด ${CHANNEL_LABELS[channel]} แล้ว` : `ปิด ${CHANNEL_LABELS[channel]} แล้ว`)
  }

  async function saveQuietHours() {
    if (!me) return
    if (!quietStart || !quietEnd) {
      showToast('กรุณาระบุเวลาเริ่มต้นและสิ้นสุด', 'error')
      return
    }

    setSavingQuiet(true)
    const supabase = createClient()

    const { error } = await supabase
      .from('notification_user_prefs')
      .upsert({
        user_id: me.id,
        event_key: '__quiet_hours',
        enabled: true,
        channels: [],
        quiet_hours_start: quietStart,
        quiet_hours_end: quietEnd,
      })

    setSavingQuiet(false)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    showToast('บันทึกเวลาเงียบแล้ว')
  }

  async function clearQuietHours() {
    if (!me) return
    const supabase = createClient()

    const { error } = await supabase
      .from('notification_user_prefs')
      .delete()
      .eq('user_id', me.id)
      .eq('event_key', '__quiet_hours')

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setQuietStart('')
    setQuietEnd('')
    showToast('ล้างเวลาเงียบแล้ว')
  }

  if (loading) {
    return (
      <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
        <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0">
            <IconBell />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-[var(--color-text)]">การแจ้งเตือน</h2>
            <p className="text-xs text-[var(--color-text-faint)] mt-0.5">กำลังโหลด...</p>
          </div>
        </div>
      </div>
    )
  }

  // Group events by category
  const eventsByCategory = events.reduce((acc, e) => {
    if (!acc[e.category]) acc[e.category] = []
    acc[e.category].push(e)
    return acc
  }, {} as Record<string, EventType[]>)

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center gap-3">
        <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0">
          <IconBell />
        </div>
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">การแจ้งเตือน</h2>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">
            เลือกแจ้งเตือนที่คุณต้องการรับ — ไม่กระทบการตั้งค่าของคนอื่น
          </p>
        </div>
      </div>

      <div className="p-5 space-y-6">
        {/* Quiet Hours */}
        <div className="border-b border-[var(--color-border-soft)] pb-6">
          <h3 className="text-sm font-medium text-[var(--color-text)] mb-3">เวลาเงียบ (Quiet Hours)</h3>
          <p className="text-xs text-[var(--color-text-muted)] mb-3 leading-relaxed">
            ระบุช่วงเวลาที่ไม่ต้องการรับการแจ้งเตือนแบบ push และอีเมล (inbox ยังรับปกติ)
          </p>
          <div className="flex items-end gap-3 flex-wrap">
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-1.5">เริ่ม</label>
              <input
                type="time"
                value={quietStart}
                onChange={e => setQuietStart(e.target.value)}
                className="px-3 py-2 text-sm rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[var(--color-text-muted)] mb-1.5">สิ้นสุด</label>
              <input
                type="time"
                value={quietEnd}
                onChange={e => setQuietEnd(e.target.value)}
                className="px-3 py-2 text-sm rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-text)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] focus:border-transparent"
              />
            </div>
            <button
              onClick={saveQuietHours}
              disabled={savingQuiet}
              className="px-4 py-2 text-sm font-medium rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] active:scale-[0.97] transition-all disabled:opacity-60"
            >
              {savingQuiet ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
            {(quietStart || quietEnd) && (
              <button
                onClick={clearQuietHours}
                className="px-3 py-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
              >
                ล้าง
              </button>
            )}
          </div>
        </div>

        {/* Event toggles by category */}
        {Object.keys(CATEGORY_LABELS).map(category => {
          const categoryEvents = eventsByCategory[category] || []
          if (categoryEvents.length === 0) return null

          return (
            <div key={category}>
              <h3 className="text-sm font-medium text-[var(--color-text)] mb-3">
                {CATEGORY_LABELS[category]}
              </h3>
              <div className="space-y-3">
                {categoryEvents.map(event => {
                  const rule = rules[event.event_key]
                  const pref = prefs[event.event_key]
                  
                  // Admin locked this event?
                  const isLocked = rule?.locked ?? false
                  
                  // Effective enabled state: user pref > rule > event default
                  const effectiveEnabled = pref ? (pref.enabled ?? true) : (rule?.enabled ?? (event.default_enabled ?? true))
                  
                  // User has explicitly disabled?
                  const userDisabled = pref && pref.enabled === false

                  // Available channels
                  const availableChannels = rule?.channels || event.default_channels || []
                  const userChannels = pref?.channels || []

                  return (
                    <div
                      key={event.event_key}
                      className="border border-[var(--color-border-soft)] rounded-[var(--radius-md)] p-4 bg-[var(--color-canvas)] space-y-2"
                    >
                      {/* Event row */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <p className="text-sm font-medium text-[var(--color-text)]">
                            {event.display_name}
                            {isLocked && (
                              <span className="ml-2 text-xs text-[var(--color-text-faint)]">🔒 ล็อกโดย admin</span>
                            )}
                          </p>
                          {event.description && (
                            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{event.description}</p>
                          )}
                        </div>
                        
                        {/* Enable/disable toggle */}
                        {!isLocked && (
                          <button
                            onClick={() => toggleEventEnabled(event.event_key, userDisabled)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all active:scale-95 ${
                              effectiveEnabled
                                ? 'bg-[var(--color-success-soft)] text-[var(--color-success)] border border-[var(--color-success-soft)]'
                                : 'bg-[var(--color-border-soft)] text-[var(--color-text-muted)] border border-[var(--color-border)]'
                            }`}
                          >
                            {effectiveEnabled ? 'เปิด' : 'ปิด'}
                          </button>
                        )}
                      </div>

                      {/* Channel toggles (only if event is enabled) */}
                      {effectiveEnabled && availableChannels.length > 0 && (
                        <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-[var(--color-border-soft)]">
                          <span className="text-xs text-[var(--color-text-faint)]">ช่องทาง:</span>
                          {availableChannels.map(ch => {
                            const channelEnabled = userChannels.length === 0 || userChannels.includes(ch)
                            return (
                              <button
                                key={ch}
                                onClick={() => toggleChannel(event.event_key, ch, !channelEnabled)}
                                disabled={isLocked}
                                className={`text-xs px-2.5 py-1 rounded-full transition-all active:scale-95 ${
                                  channelEnabled
                                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] border border-[var(--color-accent-soft)]'
                                    : 'bg-[var(--color-border-soft)] text-[var(--color-text-faint)] border border-[var(--color-border)]'
                                } ${isLocked ? 'opacity-60 cursor-not-allowed' : ''}`}
                              >
                                {CHANNEL_LABELS[ch] || ch}
                              </button>
                            )
                          })}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
