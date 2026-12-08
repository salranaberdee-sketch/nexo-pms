'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AuthChangeEvent } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase'

// Landing page for the password-reset email link (redirectTo in app/login/page.tsx).
// The Supabase browser client exchanges the code/token in the URL on load and
// emits PASSWORD_RECOVERY; the user then sets a new password with updateUser().
// Without this page the link only signed the user in — the password never changed.

type Stage = 'checking' | 'ready' | 'invalid' | 'done'

const MIN_LENGTH = 6 // same rule as registration in app/login/page.tsx

function readLinkError(): string | null {
  // Errors come back in the query (PKCE) or the hash (implicit flow)
  const query = new URLSearchParams(window.location.search)
  const hash  = new URLSearchParams(window.location.hash.replace(/^#/, ''))
  const code  = query.get('error_code') || hash.get('error_code')
  const desc  = query.get('error_description') || hash.get('error_description')
  if (!code && !desc) return null
  if (code === 'otp_expired') return 'ลิงก์รีเซ็ตรหัสผ่านหมดอายุหรือถูกใช้ไปแล้ว'
  return desc || 'ลิงก์รีเซ็ตรหัสผ่านไม่ถูกต้อง'
}

export default function ResetPasswordPage() {
  const router   = useRouter()
  const supabase = createClient()

  const [stage, setStage]       = useState<Stage>('checking')
  const [linkError, setLinkError] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [error, setError]       = useState('')
  const [saving, setSaving]     = useState(false)

  useEffect(() => {
    let settled = false

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: AuthChangeEvent) => {
      if (event === 'PASSWORD_RECOVERY') {
        settled = true
        setStage('ready')
      }
    })

    // getSession() waits for the client to finish exchanging the code in the URL
    supabase.auth.getSession().then(({ data }: { data: { session: unknown } }) => {
      if (settled) return
      const urlError = readLinkError()
      if (urlError) {
        setLinkError(urlError)
        setStage('invalid')
      } else if (data.session) {
        setStage('ready')
      } else {
        setLinkError('ลิงก์ไม่ถูกต้องหรือหมดอายุ — ต้องเปิดลิงก์ในเบราว์เซอร์เดียวกับที่ขอรีเซ็ตรหัสผ่าน')
        setStage('invalid')
      }
    })

    return () => subscription.unsubscribe()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    if (password.length < MIN_LENGTH) { setError(`รหัสผ่านต้องมีอย่างน้อย ${MIN_LENGTH} ตัวอักษร`); return }
    if (password !== confirm)         { setError('รหัสผ่านทั้งสองช่องไม่ตรงกัน'); return }

    setSaving(true)
    const { error: updErr } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (updErr) {
      setError(
        updErr.message.toLowerCase().includes('different from the old')
          ? 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสเดิม'
          : updErr.message,
      )
      return
    }
    setPassword('')
    setConfirm('')
    setStage('done')
  }

  const inputCls =
    'w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-[14px] text-[var(--color-text)] outline-none focus:border-[var(--color-accent)] focus:ring-2 focus:ring-[var(--color-accent-ring)]'
  const primaryCls =
    'w-full py-2.5 rounded-[var(--radius-md)] text-[13px] font-semibold text-white transition-[transform,opacity] active:scale-[0.97] disabled:opacity-50 bg-[var(--color-accent)]'

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 bg-[var(--color-canvas)]">
      <div className="max-w-sm w-full mx-auto animate-[fade-up_300ms_var(--ease-out)_both]">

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
          {stage === 'checking' && (
            <p className="text-[13px] text-center text-[var(--color-text-muted)]">กำลังตรวจสอบลิงก์...</p>
          )}

          {stage === 'invalid' && (
            <>
              <h1 className="text-[17px] font-semibold mb-2 text-center text-[var(--color-text)] font-ibm">ใช้ลิงก์นี้ไม่ได้</h1>
              <p className="text-[13px] leading-relaxed text-center text-[var(--color-text-muted)] mb-6">{linkError}</p>
              <button onClick={() => router.replace('/login')} className={primaryCls}>
                กลับไปขอลิงก์ใหม่
              </button>
            </>
          )}

          {stage === 'ready' && (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <h1 className="text-[17px] font-semibold mb-1 text-[var(--color-text)] font-ibm">ตั้งรหัสผ่านใหม่</h1>
                <p className="text-[13px] text-[var(--color-text-muted)]">อย่างน้อย {MIN_LENGTH} ตัวอักษร</p>
              </div>
              <label className="block">
                <span className="block text-xs font-medium text-[var(--color-text-muted)] mb-1.5">รหัสผ่านใหม่</span>
                <input type="password" autoComplete="new-password" required value={password}
                  onChange={e => setPassword(e.target.value)} className={inputCls} />
              </label>
              <label className="block">
                <span className="block text-xs font-medium text-[var(--color-text-muted)] mb-1.5">ยืนยันรหัสผ่านใหม่</span>
                <input type="password" autoComplete="new-password" required value={confirm}
                  onChange={e => setConfirm(e.target.value)} className={inputCls} />
              </label>
              {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
              <button type="submit" disabled={saving} className={primaryCls}>
                {saving ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่านใหม่'}
              </button>
            </form>
          )}

          {stage === 'done' && (
            <>
              <h1 className="text-[17px] font-semibold mb-2 text-center text-[var(--color-text)] font-ibm">เปลี่ยนรหัสผ่านแล้ว</h1>
              <p className="text-[13px] leading-relaxed text-center text-[var(--color-text-muted)] mb-6">
                ครั้งต่อไปให้เข้าสู่ระบบด้วยรหัสผ่านใหม่
              </p>
              <button onClick={() => router.replace('/dashboard')} className={primaryCls}>
                ไปหน้าหลัก
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
