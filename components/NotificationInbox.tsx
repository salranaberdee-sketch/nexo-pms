/**
 * NotificationInbox.tsx
 * Phase 6: In-app notification inbox
 * Shows all notifications for current user with mark as read, deep linking, real-time updates
 */

'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'
import type { Tables } from '@/src/types/database'

type Notification = Tables<'notifications'>

function timeAgo(date: string | null): string {
  if (!date) return ''
  const seconds = Math.floor((Date.now() - new Date(date).getTime()) / 1000)
  if (seconds < 60) return 'เมื่อสักครู่'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} นาทีที่แล้ว`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} ชั่วโมงที่แล้ว`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} วันที่แล้ว`
  const weeks = Math.floor(days / 7)
  return `${weeks} สัปดาห์ที่แล้ว`
}

export function NotificationInbox({ onClose }: { onClose: () => void }) {
  const me = useProfile()
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    if (!me) return
    const supabase = createClient()
    const { data, error } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', me.id)
      .order('created_at', { ascending: false })
      .limit(50)

    if (error) {
      showToast(error.message, 'error')
      setLoading(false)
      return
    }

    setNotifications(data || [])
    setLoading(false)
  }, [me])

  useEffect(() => {
    load()
  }, [load])

  // Real-time subscription
  useEffect(() => {
    if (!me) return
    const supabase = createClient()
    const channel = supabase
      .channel('notifications-inbox')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${me.id}`,
        },
        (payload: any) => {
          setNotifications(prev => [payload.new as Notification, ...prev].slice(0, 50))
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${me.id}`,
        },
        (payload: any) => {
          setNotifications(prev =>
            prev.map(n => (n.id === (payload.new as Notification).id ? (payload.new as Notification) : n))
          )
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [me])

  async function markAsRead(id: number) {
    const supabase = createClient()
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
    )
  }

  async function markAllAsRead() {
    if (!me) return
    const supabase = createClient()
    const unreadIds = notifications.filter(n => !n.read_at).map(n => n.id)

    if (unreadIds.length === 0) return

    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('user_id', me.id)
      .is('read_at', null)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setNotifications(prev =>
      prev.map(n => (n.read_at ? n : { ...n, read_at: new Date().toISOString() }))
    )
    showToast('อ่านทั้งหมดแล้ว')
  }

  async function deleteNotification(id: number) {
    const supabase = createClient()
    const { error } = await supabase.from('notifications').delete().eq('id', id)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setNotifications(prev => prev.filter(n => n.id !== id))
    showToast('ลบแจ้งเตือนแล้ว')
  }

  async function clearAll() {
    if (!me) return
    if (!confirm('ลบการแจ้งเตือนทั้งหมด?')) return

    const supabase = createClient()
    const { error } = await supabase.from('notifications').delete().eq('user_id', me.id)

    if (error) {
      showToast(error.message, 'error')
      return
    }

    setNotifications([])
    showToast('ลบทั้งหมดแล้ว')
  }

  function handleDeepLink(notif: Notification) {
    if (notif.action_url) {
      window.location.href = notif.action_url
    }
    if (!notif.read_at) {
      markAsRead(notif.id)
    }
  }

  const unreadCount = notifications.filter(n => !n.read_at).length

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/20 z-40"
        style={{ animation: 'fadeIn 0.15s ease-out' }}
        onClick={onClose}
      />

      {/* Panel */}
      <div
        className="fixed top-0 right-0 h-screen w-full max-w-md bg-[var(--color-surface-raised)] shadow-2xl z-50 flex flex-col"
        style={{ animation: 'slideInRight 0.2s ease-out' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border)]">
          <div>
            <h2 className="text-base font-semibold text-[var(--color-text)]">การแจ้งเตือน</h2>
            {unreadCount > 0 && (
              <p className="text-xs text-[var(--color-text-muted)] mt-0.5">{unreadCount} ยังไม่ได้อ่าน</p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-xs text-[var(--color-accent)] hover:underline"
              >
                อ่านทั้งหมด
              </button>
            )}
            {notifications.length > 0 && (
              <button
                onClick={clearAll}
                className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-danger)]"
              >
                ลบทั้งหมด
              </button>
            )}
            <button
              onClick={onClose}
              className="text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition-colors"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="p-5 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-16 bg-[var(--color-surface)] rounded-[var(--radius-md)] animate-pulse" />
              ))}
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center px-6">
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-[var(--color-text-faint)] mb-3">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
              </svg>
              <p className="text-sm text-[var(--color-text-muted)]">ไม่มีการแจ้งเตือน</p>
            </div>
          ) : (
            <div className="p-3 space-y-2">
              {notifications.map(notif => (
                <div
                  key={notif.id}
                  className={`relative rounded-[var(--radius-md)] p-4 border transition-all ${
                    notif.read_at
                      ? 'bg-[var(--color-surface)] border-[var(--color-border-soft)]'
                      : 'bg-[var(--color-accent-soft)] border-[var(--color-accent-soft)]'
                  } ${notif.action_url ? 'cursor-pointer hover:border-[var(--color-accent)]' : ''}`}
                  onClick={() => notif.action_url && handleDeepLink(notif)}
                >
                  {/* Unread dot */}
                  {!notif.read_at && (
                    <div className="absolute top-4 left-4 w-2 h-2 rounded-full bg-[var(--color-accent)]" />
                  )}

                  <div className={notif.read_at ? '' : 'pl-3'}>
                    <p className="text-sm text-[var(--color-text)] leading-relaxed">{notif.message}</p>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-xs text-[var(--color-text-faint)]">{timeAgo(notif.created_at)}</span>
                      <div className="flex items-center gap-2">
                        {!notif.read_at && (
                          <button
                            onClick={e => {
                              e.stopPropagation()
                              markAsRead(notif.id)
                            }}
                            className="text-xs text-[var(--color-accent)] hover:underline"
                          >
                            ทำเครื่องหมายว่าอ่านแล้ว
                          </button>
                        )}
                        <button
                          onClick={e => {
                            e.stopPropagation()
                            deleteNotification(notif.id)
                          }}
                          className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] transition-colors"
                        >
                          ลบ
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}

/** Hook to get unread count for badge */
export function useUnreadCount(): number {
  const me = useProfile()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!me) return

    async function load() {
      const supabase = createClient()
      const { count: unreadCount } = await supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', me.id)
        .is('read_at', null)

      setCount(unreadCount || 0)
    }

    load()

    // Real-time subscription
    const supabase = createClient()
    const channel = supabase
      .channel('unread-count')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${me.id}`,
        },
        () => load()
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${me.id}`,
        },
        () => load()
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
        },
        () => load()
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [me])

  return count
}
