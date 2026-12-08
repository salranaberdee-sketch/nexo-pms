/**
 * PushNotificationSetup.tsx
 * Phase 7: Web push notification permission and subscription UI
 */

'use client'

import { useEffect, useState } from 'react'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'

function IconBell() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  )
}

type PushStatus = 'unsupported' | 'denied' | 'default' | 'granted' | 'subscribed' | 'loading'

export function PushNotificationSetup() {
  const me = useProfile()
  const [status, setStatus] = useState<PushStatus>('loading')
  const [requesting, setRequesting] = useState(false)

  useEffect(() => {
    checkPushStatus()
  }, [me])

  async function checkPushStatus() {
    if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
      setStatus('unsupported')
      return
    }

    const permission = Notification.permission
    if (permission === 'denied') {
      setStatus('denied')
      return
    }

    if (permission === 'granted') {
      // Check if already subscribed
      try {
        const registration = await navigator.serviceWorker.ready
        const subscription = await registration.pushManager.getSubscription()
        setStatus(subscription ? 'subscribed' : 'granted')
      } catch {
        setStatus('granted')
      }
    } else {
      setStatus('default')
    }
  }

  async function requestPermission() {
    if (!me) return
    setRequesting(true)

    try {
      const permission = await Notification.requestPermission()

      if (permission === 'denied') {
        setStatus('denied')
        showToast('คุณปฏิเสธการแจ้งเตือน สามารถเปิดได้ในการตั้งค่าเบราว์เซอร์', 'error')
        setRequesting(false)
        return
      }

      if (permission === 'granted') {
        await subscribeToPush()
      }

      setRequesting(false)
    } catch (err) {
      console.error('[Push] Permission error:', err)
      showToast('ไม่สามารถขออนุญาตได้', 'error')
      setRequesting(false)
    }
  }

  async function subscribeToPush() {
    if (!me) return

    try {
      const registration = await navigator.serviceWorker.ready

      // Check for existing subscription
      let subscription = await registration.pushManager.getSubscription()

      if (!subscription) {
        // Create new subscription
        const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
        const convertedKey = urlBase64ToUint8Array(vapidPublicKey)

        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: convertedKey as unknown as BufferSource,
        })
      }

      // Save to backend
      const response = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: subscription.toJSON(),
          userId: me.id,
        }),
      })

      if (!response.ok) {
        throw new Error('Failed to save subscription')
      }

      setStatus('subscribed')
      showToast('เปิดการแจ้งเตือนแล้ว')
    } catch (err) {
      console.error('[Push] Subscribe error:', err)
      showToast('ไม่สามารถสมัครรับการแจ้งเตือนได้', 'error')
    }
  }

  async function unsubscribe() {
    try {
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.getSubscription()

      if (subscription) {
        await subscription.unsubscribe()
        setStatus('granted')
        showToast('ยกเลิกการแจ้งเตือนแล้ว')
      }
    } catch (err) {
      console.error('[Push] Unsubscribe error:', err)
      showToast('ไม่สามารถยกเลิกได้', 'error')
    }
  }

  if (status === 'loading') {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0">
            <IconBell />
          </div>
          <p className="text-sm text-[var(--color-text-muted)]">กำลังตรวจสอบ...</p>
        </div>
      </div>
    )
  }

  if (status === 'unsupported') {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-surface)] p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-border-soft)] text-[var(--color-text-faint)] flex items-center justify-center shrink-0">
            <IconBell />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-[var(--color-text)]">ไม่รองรับการแจ้งเตือนแบบ Push</p>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">เบราว์เซอร์นี้ไม่รองรับ Web Push Notifications</p>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'denied') {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-danger-soft)] bg-[var(--color-danger-soft)] p-4">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-danger)] text-white flex items-center justify-center shrink-0">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-[var(--color-danger)]">การแจ้งเตือนถูกปิด</p>
            <p className="text-xs text-[var(--color-danger)] mt-0.5">
              คุณปฏิเสธการแจ้งเตือนไปแล้ว กรุณาเปิดในการตั้งค่าเบราว์เซอร์ แล้วรีเฟรชหน้านี้
            </p>
          </div>
        </div>
      </div>
    )
  }

  if (status === 'subscribed') {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-success-soft)] bg-[var(--color-success-soft)] p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1">
            <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-success)] text-white flex items-center justify-center shrink-0">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-[var(--color-success)]">เปิดการแจ้งเตือนแล้ว</p>
              <p className="text-xs text-[var(--color-success)] mt-0.5">คุณจะได้รับการแจ้งเตือนบนหน้าจอ</p>
            </div>
          </div>
          <button
            onClick={unsubscribe}
            className="text-xs text-[var(--color-success)] hover:text-[var(--color-danger)] hover:underline transition-colors"
          >
            ยกเลิก
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 flex-1">
          <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0">
            <IconBell />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium text-[var(--color-text)]">การแจ้งเตือนบนหน้าจอ</p>
            <p className="text-xs text-[var(--color-text-muted)] mt-0.5">
              รับการแจ้งเตือนแม้ปิดเว็บไซต์ (ต้องอนุญาตก่อน)
            </p>
          </div>
        </div>
        <button
          onClick={requestPermission}
          disabled={requesting}
          className="px-4 py-2 text-sm font-medium rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] active:scale-[0.97] transition-all disabled:opacity-60"
        >
          {requesting ? 'กำลังขออนุญาต...' : 'เปิดใช้งาน'}
        </button>
      </div>
    </div>
  )
}

/** Convert VAPID public key from base64 to Uint8Array */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}
