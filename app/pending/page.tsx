'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { createClient, resetClient } from '@/lib/supabase'

// Pending approval page — shown when a logged-in user has not yet been approved.
// Polls every 15s and redirects automatically once approved.
// Also handles rejected state with clear next steps.
export default function PendingPage() {
  const router = useRouter()
  const supabase = createClient()

  const [profile, setProfile] = useState<{ name: string; email: string; approval_status: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [signingOut, setSigningOut] = useState(false)
  const [lastChecked, setLastChecked] = useState<Date | null>(null)

  const check = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.user) {
      router.replace('/login')
      return
    }

    const { data } = await supabase
      .from('profiles')
      .select('name, email, approval_status')
      .eq('id', session.user.id)
      .single()

    setLastChecked(new Date())

    if (!data) {
      // Profile row not yet created by trigger (edge case — trigger runs async)
      setProfile({ name: session.user.email?.split('@')[0] || 'ผู้ใช้', email: session.user.email || '', approval_status: 'pending' })
    } else if (data.approval_status === 'approved') {
      // Auto-redirect on approval
      router.replace('/dashboard')
      return
    } else {
      setProfile(data)
    }
    setLoading(false)
  }, [router, supabase])

  useEffect(() => {
    check()
    // Poll every 15 seconds — fast enough to feel responsive, light enough for Supabase hobby tier
    const interval = setInterval(check, 15_000)
    return () => clearInterval(interval)
  }, [check])

  async function signOut() {
    setSigningOut(true)
    resetClient()
    await supabase.auth.signOut()
    router.replace('/login')
  }

  if (loading) return (
    <div className="min-h-dvh flex items-center justify-center" style={{ backgroundColor: 'var(--color-canvas)' }}>
      <div className="text-center">
        <div
          className="w-9 h-9 border-[3px] border-t-transparent rounded-full animate-spin mx-auto mb-3"
          style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }}
        />
        <p className="text-sm" style={{ color: 'var(--color-text-faint)' }}>กำลังโหลด...</p>
      </div>
    </div>
  )

  const isRejected = profile?.approval_status === 'rejected'
  const checkedLabel = lastChecked
    ? lastChecked.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : ''

  return (
    <div className="min-h-dvh flex items-center justify-center px-4" style={{ backgroundColor: 'var(--color-canvas)' }}>
      <div className="max-w-md w-full mx-auto">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4"
            style={{ background: 'var(--color-accent)' }}>
            <span className="text-white font-bold text-lg tracking-tight">N</span>
          </div>
          <p className="text-sm font-semibold" style={{ color: 'var(--color-text)' }}>Nexo PMS</p>
        </div>

        <div
          className="rounded-2xl border p-8"
          style={{
            backgroundColor: 'var(--color-surface-raised)',
            borderColor: 'var(--color-border)',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          {isRejected ? (
            /* ── Rejected state ──────────────────────────────── */
            <>
              <div className="w-14 h-14 bg-[var(--color-danger-soft)] rounded-full flex items-center justify-center mx-auto mb-4">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-danger)]">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                </svg>
              </div>
              <h1 className="text-lg font-semibold mb-2 text-center" style={{ color: 'var(--color-text)' }}>คำขอถูกปฏิเสธ</h1>
              <p className="text-sm leading-relaxed text-center mb-1" style={{ color: 'var(--color-text-muted)' }}>
                สวัสดี <span className="font-medium" style={{ color: 'var(--color-text)' }}>{profile?.name}</span>
              </p>
              <p className="text-sm leading-relaxed text-center mb-6" style={{ color: 'var(--color-text-muted)' }}>
                ผู้ดูแลระบบปฏิเสธคำขอเข้าใช้งานของคุณ
              </p>
              <div
                className="rounded-xl px-4 py-3.5 text-xs space-y-1.5 mb-6"
                style={{
                  backgroundColor: 'var(--color-surface)',
                  borderWidth: '1px',
                  borderStyle: 'solid',
                  borderColor: 'var(--color-border-soft)',
                  color: 'var(--color-text-muted)',
                }}
              >
                <p className="font-semibold" style={{ color: 'var(--color-text)' }}>ตัวเลือกของคุณ</p>
                <p>• ติดต่อผู้ดูแลระบบโดยตรงเพื่อขอสิทธิ์เพิ่มเติม</p>
                <p>• สมัครด้วยอีเมลอื่นหากต้องการ</p>
              </div>
              <button
                onClick={signOut}
                disabled={signingOut}
                className="w-full py-3 rounded-xl text-sm font-semibold transition-[transform,opacity,background-color] active:scale-[0.96] disabled:opacity-50"
                style={{ backgroundColor: 'var(--color-text)', color: 'var(--color-canvas)' }}
              >
                {signingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ / สมัครใหม่'}
              </button>
            </>
          ) : (
            /* ── Pending state ───────────────────────────────── */
            <>
              <div className="w-14 h-14 bg-[var(--color-warning-soft)] rounded-full flex items-center justify-center mx-auto mb-4">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-warning)]">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <h1 className="text-lg font-semibold mb-2 text-center" style={{ color: 'var(--color-text)' }}>รอการอนุมัติ</h1>
              <p className="text-sm leading-relaxed text-center mb-1" style={{ color: 'var(--color-text-muted)' }}>
                สวัสดี <span className="font-medium" style={{ color: 'var(--color-text)' }}>{profile?.name}</span>
              </p>
              <p className="text-sm leading-relaxed text-center mb-6" style={{ color: 'var(--color-text-muted)' }}>
                บัญชีของคุณกำลังรอผู้ดูแลระบบอนุมัติ<br />
                หน้านี้จะเปลี่ยนไป Dashboard อัตโนมัติเมื่อได้รับการอนุมัติ
              </p>

              {/* Status indicator */}
              <div className="bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] rounded-xl px-4 py-3 text-center mb-6">
                <div className="flex items-center justify-center gap-2 text-xs text-[var(--color-warning)]">
                  <span className="w-1.5 h-1.5 bg-[var(--color-warning)] rounded-full animate-pulse" />
                  <span>ตรวจสอบสถานะอัตโนมัติทุก 15 วินาที</span>
                </div>
                {checkedLabel && (
                  <p className="text-[10px] text-[var(--color-warning)] mt-1">ตรวจสอบล่าสุด {checkedLabel}</p>
                )}
              </div>

              {/* Manual refresh */}
              <button
                onClick={check}
                className="w-full border py-2.5 rounded-xl text-sm font-medium transition-[transform,background-color,border-color,color] active:scale-[0.96] mb-3"
                style={{
                  borderColor: 'var(--color-border)',
                  color: 'var(--color-text-muted)',
                  backgroundColor: 'transparent',
                }}
                onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-surface)')}
                onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
              >
                ตรวจสอบสถานะตอนนี้
              </button>
            </>
          )}
        </div>

        {/* Sign out link */}
        {!isRejected && (
          <div className="text-center mt-5">
            <button
              onClick={signOut}
              disabled={signingOut}
              className="text-xs transition-colors disabled:opacity-50"
              style={{ color: 'var(--color-text-faint)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-faint)')}
            >
              {signingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
