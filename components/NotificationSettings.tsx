/**
 * NotificationSettings.tsx
 * Admin-only page for managing notification rules
 * Phase 4: Admin UI
 */

'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'
import type { Tables } from '@/src/types/database'

type EventType = Tables<'notification_event_types'>
type NotificationRule = Tables<'notification_rules'>

const CATEGORY_LABELS: Record<string, string> = {
  content: 'งาน Content',
  product: 'สินค้า',
  ad: 'โฆษณา',
  sales: 'ยอดขาย',
  team: 'ทีมและบัญชี',
  system: 'ระบบ',
}

export default function NotificationSettings() {
  const { role } = useProfile()
  const canManage = role === 'admin'
  const [events, setEvents] = useState<EventType[]>([])
  const [rules, setRules] = useState<Record<string, NotificationRule>>({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!canManage) {
      setLoading(false)
      return
    }
    
    async function load() {
      const supabase = createClient()
      
      const [eventsRes, rulesRes] = await Promise.all([
        supabase.from('notification_event_types').select('*').order('category').order('event_key'),
        supabase.from('notification_rules').select('*'),
      ])

      if (eventsRes.data) setEvents(eventsRes.data)
      if (rulesRes.data) {
        const rulesMap: Record<string, NotificationRule> = {}
        rulesRes.data.forEach((r: any) => rulesMap[r.event_key] = r)
        setRules(rulesMap)
      }
      setLoading(false)
    }
    
    load()
  }, [canManage])

  async function toggleEventEnabled(eventKey: string, currentEnabled: boolean | null) {
    const supabase = createClient()
    const rule = rules[eventKey]
    const isEnabled = currentEnabled ?? false

    if (rule) {
      // Update existing rule
      const { error } = await supabase
        .from('notification_rules')
        .update({ enabled: !isEnabled })
        .eq('event_key', eventKey)
      
      if (error) {
        showToast(error.message, 'error')
        return
      }

      setRules(prev => ({
        ...prev,
        [eventKey]: { ...prev[eventKey]!, enabled: !isEnabled },
      }))
    } else {
      // Create new rule from event default
      const event = events.find(e => e.event_key === eventKey)
      if (!event) return

      const { data, error } = await supabase
        .from('notification_rules')
        .insert({
          event_key: eventKey,
          enabled: !isEnabled,
          audience_type: event.default_audience_type,
          audience_config: event.default_audience_config,
          channels: event.default_channels || ['in-app'],
          priority: event.default_priority,
          visibility: event.default_visibility,
          locked: false,
        })
        .select()
        .single()

      if (error) {
        showToast(error.message, 'error')
        return
      }

      setRules(prev => ({ ...prev, [eventKey]: data }))
    }

    showToast('บันทึกการตั้งค่าแล้ว')
  }

  async function toggleLocked(eventKey: string) {
    const supabase = createClient()
    const rule = rules[eventKey]
    if (!rule) return

    const { error } = await supabase
      .from('notification_rules')
      .update({ locked: !rule.locked })
      .eq('event_key', eventKey)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setRules(prev => ({
      ...prev,
      [eventKey]: { ...prev[eventKey]!, locked: !rule.locked },
    }))

    showToast(rule.locked ? 'ปลดล็อกแล้ว ผู้ใช้สามารถปรับได้เอง' : 'ล็อกแล้ว ผู้ใช้ปรับไม่ได้')
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[var(--color-text-muted)]">
        <p>หน้านี้สำหรับ Admin เท่านั้น</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="inline-block animate-spin h-8 w-8 border-4 border-[var(--color-border)] border-t-[var(--color-accent)] rounded-full" />
      </div>
    )
  }

  const groupedEvents = events.reduce((acc, event) => {
    if (!acc[event.category]) acc[event.category] = []
    acc[event.category].push(event)
    return acc
  }, {} as Record<string, EventType[]>)

  return (
    <div className="max-w-6xl mx-auto p-6 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-[var(--color-text)] mb-2">
          การตั้งค่าการแจ้งเตือน
        </h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          กำหนดว่า event ไหนจะส่งการแจ้งเตือน และผู้ใช้สามารถปรับแต่งเองได้หรือไม่
        </p>
      </div>

      {Object.keys(groupedEvents).map(category => (
        <section key={category} className="space-y-4">
          <h2 className="text-lg font-semibold text-[var(--color-text)] border-b border-[var(--color-border)] pb-2">
            {CATEGORY_LABELS[category] || category}
          </h2>

          <div className="space-y-2">
            {groupedEvents[category].map(event => {
              const rule = rules[event.event_key]
              const isEnabled = rule ? rule.enabled : event.default_enabled
              const isLocked = rule?.locked || false

              return (
                <div
                  key={event.event_key}
                  className="flex items-center justify-between p-4 bg-[var(--color-surface)] rounded-[var(--radius-lg)] border border-[var(--color-border)] hover:border-[var(--color-accent-soft)] transition-colors"
                >
                  <div className="flex-1 min-w-0 mr-4">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="text-sm font-semibold text-[var(--color-text)]">
                        {event.display_name}
                      </h3>
                      {isLocked && (
                        <span className="inline-flex items-center gap-1 text-[10px] text-[var(--color-warning)] bg-[var(--color-warning-soft)] px-2 py-0.5 rounded-full">
                          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                            <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                          </svg>
                          ล็อก
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--color-text-muted)] truncate">
                      {event.description}
                    </p>
                    <div className="flex items-center gap-2 mt-2 text-[10px] text-[var(--color-text-faint)]">
                      <span>ช่องทาง: {rule?.channels?.join(', ') || (event.default_channels || []).join(', ')}</span>
                      <span>•</span>
                      <span>ระดับ: {rule?.priority || event.default_priority}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      onClick={() => toggleLocked(event.event_key)}
                      className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-accent)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface-raised)] transition-colors"
                      title={isLocked ? 'ปลดล็อก (ผู้ใช้ปรับได้เอง)' : 'ล็อก (ผู้ใช้ปรับไม่ได้)'}
                    >
                      {isLocked ? 'ปลดล็อก' : 'ล็อก'}
                    </button>

                    <button
                      onClick={() => toggleEventEnabled(event.event_key, isEnabled)}
                      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                        isEnabled ? 'bg-[var(--color-accent)]' : 'bg-[var(--color-border)]'
                      }`}
                      role="switch"
                      aria-checked={isEnabled ? 'true' : 'false'}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          isEnabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ))}

      <div className="p-4 bg-[var(--color-info-soft)] border border-[var(--color-info)] rounded-[var(--radius-lg)] text-sm text-[var(--color-info)]">
        <p className="font-semibold mb-1">หมายเหตุ:</p>
        <ul className="space-y-1 text-xs">
          <li>• <strong>เปิด/ปิด event:</strong> ควบคุมว่าจะส่งการแจ้งเตือนหรือไม่</li>
          <li>• <strong>ล็อก:</strong> ผู้ใช้จะปิดเองไม่ได้ (เช่น deadline เลยกำหนด ควรล็อกเพื่อบังคับส่ง)</li>
          <li>• <strong>ปลดล็อก:</strong> ผู้ใช้สามารถปรับในหน้าตั้งค่าส่วนตัวได้</li>
        </ul>
      </div>
    </div>
  )
}
