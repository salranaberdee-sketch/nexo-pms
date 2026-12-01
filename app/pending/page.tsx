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
    <div className="min-h-dvh flex items-center justify-center bg-[var(--color-canvas)]">
      <div className="flex flex-col items-center gap-4">
        <div
          className="size-11 rounded-[var(--radius-lg)] flex items-center justify-center font-bold text-white text-lg font-ibm"
          style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 4px 16px var(--color-accent-ring)' }}
        >
          N
        </div>
        <div
          className="size-5 border-2 border-t-transparent rounded-full animate-spin"
          style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }}
        />
      </div>
    </div>
  )

  const isRejected = profile?.approval_status === 'rejected'
  const checkedLabel = lastChecked
    ? lastChecked.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    : ''

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 bg-[var(--color-canvas)]">
      <div className="max-w-sm w-full mx-auto animate-[fade-up_300ms_var(--ease-out)_both]">

        {/* Logo */}
        <div className="text-center mb-8">
          <div
            className="size-11 rounded-[var(--radius-lg)] flex items-center justify-center mx-auto mb-4 font-bold text-white text-lg font-ibm"
            style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 4px 16px var(--color-accent-ring)' }}
          >
            N
          </div>
          <p className="text-sm font-semibold text-[var(--color-text)] font-ibm">Nexo PMS</p>
        </div>

        <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-xl)] border border-[var(--color-border)] p-7 shadow-[var(--shadow-md)]">
          {isRejected ? (
            /* ── Rejected ── */
            <>
              <div className="size-14 bg-[var(--color-danger-soft)] rounded-full flex items-center justify-center mx-auto mb-5">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-danger)]">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="15" y1="9" x2="9" y2="15" /><line x1="9" y1="9" x2="15" y2="15" />
                </svg>
              </div>
              <h1 className="text-[17px] font-semibold mb-2 text-center text-[var(--color-text)] font-ibm">คำขอถูกปฏิเสธ</h1>
              <p className="text-[13px] leading-relaxed text-center text-[var(--color-text-muted)] mb-6">
                สวัสดี <span className="font-semibold text-[var(--color-text)]">{profile?.name}</span>
                <br />ผู้ดูแลระบบปฏิเสธคำขอเข้าใช้งานของคุณ
              </p>
              <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] px-4 py-3.5 text-xs space-y-1.5 mb-6 border border-[var(--color-border-soft)]">
                <p className="font-semibold text-[var(--color-text)] font-ibm mb-1">ตัวเลือก</p>
                <p className="text-[var(--color-text-muted)]">• ติดต่อผู้ดูแลระบบโดยตรงเพื่อขอสิทธิ์เพิ่มเติม</p>
                <p className="text-[var(--color-text-muted)]">• สมัครด้วยอีเมลอื่นหากต้องการ</p>
              </div>
              <button
                onClick={signOut}
                disabled={signingOut}
                className="w-full py-2.5 rounded-[var(--radius-md)] text-[13px] font-semibold transition-[transform,opacity] active:scale-[0.97] disabled:opacity-50 bg-[var(--color-text)] text-[var(--color-canvas)]"
              >
                {signingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ / สมัครใหม่'}
              </button>
            </>
          ) : (
            /* ── Pending ── */
            <>
              <div className="size-14 bg-[var(--color-warning-soft)] rounded-full flex items-center justify-center mx-auto mb-5">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-warning)]">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <h1 className="text-[17px] font-semibold mb-2 text-center text-[var(--color-text)] font-ibm">รอการอนุมัติ</h1>
              <p className="text-[13px] leading-relaxed text-center text-[var(--color-text-muted)] mb-6">
                สวัสดี <span className="font-semibold text-[var(--color-text)]">{profile?.name}</span>
                <br />บัญชีของคุณกำลังรอผู้ดูแลระบบอนุมัติ
                <br />หน้านี้จะเปลี่ยนไป Dashboard อัตโนมัติเมื่ออนุมัติ
              </p>

              {/* Polling indicator */}
              <div className="bg-[var(--color-warning-soft)] rounded-[var(--radius-md)] px-4 py-3 text-center mb-5">
                <div className="flex items-center justify-center gap-2 text-xs text-[var(--color-warning)]">
                  <span className="size-1.5 bg-[var(--color-warning)] rounded-full animate-pulse" />
                  ตรวจสอบสถานะอัตโนมัติทุก 15 วินาที
                </div>
                {checkedLabel && (
                  <p className="text-[10px] text-[var(--color-warning)] mt-1 font-ibm">ตรวจสอบล่าสุด {checkedLabel}</p>
                )}
              </div>

              <button
                onClick={check}
                className="w-full border border-[var(--color-border)] py-2.5 rounded-[var(--radius-md)] text-[13px] font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)] active:scale-[0.97] transition-[transform,background-color,color,border-color] duration-150 mb-3"
              >
                ตรวจสอบสถานะตอนนี้
              </button>
            </>
          )}
        </div>

        {!isRejected && (
          <div className="text-center mt-5">
            <button
              onClick={signOut}
              disabled={signingOut}
              className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text)] disabled:opacity-50 transition-colors duration-150"
            >
              {signingOut ? 'กำลังออกจากระบบ...' : 'ออกจากระบบ'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
