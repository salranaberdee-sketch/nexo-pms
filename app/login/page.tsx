'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { Eye, EyeOff, Mail, Lock, User, ArrowRight, CheckCircle } from 'lucide-react'

const TEST_ACCOUNTS = [
  {
    label: 'Admin',
    email: 'admin@nexo.dev',
    color: 'text-[var(--color-accent-text)] border-[var(--color-accent-soft)] bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]',
  },
  {
    label: 'Manager',
    email: 'manager@nexo.dev',
    color: 'text-[var(--color-info)] border-[var(--color-info-soft)] bg-[var(--color-info-soft)] hover:bg-[var(--color-info-soft)]',
  },
  {
    label: 'Editor',
    email: 'editor@nexo.dev',
    color: 'text-teal-600 border-teal-100 bg-teal-50 hover:bg-teal-100',
  },
  {
    label: 'Viewer',
    email: 'viewer@nexo.dev',
    color: 'text-[var(--color-text-muted)] border-[var(--color-border)] bg-[var(--color-canvas)] hover:bg-[var(--color-canvas)]',
  },
]

type Mode = 'login' | 'register' | 'forgot' | 'registered'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [mode, setMode]             = useState<Mode>('login')
  const [email, setEmail]           = useState('admin@nexo.dev')
  const [password, setPassword]     = useState('nexo1234')
  const [name, setName]             = useState('')
  const [error, setError]           = useState('')
  const [loading, setLoading]       = useState(false)
  const [checking, setChecking]     = useState(true)
  const [showPassword, setShowPassword] = useState(false)

  // Check if already logged in — redirect away immediately
  useEffect(() => {
    async function check() {
      const { data } = await supabase.auth.getSession()
      if (data.session?.user) {
        // Check approval status before redirecting
        const { data: profile } = await supabase
          .from('profiles')
          .select('approval_status')
          .eq('id', data.session.user.id)
          .single()
        if (profile?.approval_status === 'approved') {
          router.replace('/dashboard')
        } else {
          router.replace('/pending')
        }
      } else {
        setChecking(false)
      }
    }
    check()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function switchMode(next: Mode) {
    setMode(next)
    setError('')
    // Keep email across mode switch so user doesn't retype
    if (next === 'login') {
      setPassword('nexo1234')
    } else {
      setPassword('')
    }
  }

  // ── Login ──────────────────────────────────────────────────────
  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) {
      setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง')
      setLoading(false)
      return
    }

    // Check approval status after successful auth — before redirect
    const { data: profile } = await supabase
      .from('profiles')
      .select('approval_status')
      .eq('id', data.user.id)
      .single()

    if (profile?.approval_status === 'approved') {
      router.replace('/dashboard')
    } else {
      // pending or rejected — layout.tsx will also catch this, but be explicit
      router.replace('/pending')
    }
  }

  // ── Register ──────────────────────────────────────────────────
  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) { setError('กรุณากรอกชื่อเต็ม'); return }
    if (password.length < 6) { setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'); return }
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name: name.trim() } },
    })

    setLoading(false)

    if (error) {
      // Handle common errors with Thai messages
      if (error.message.includes('already registered') || error.message.includes('User already registered')) {
        setError('อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบแทน')
      } else {
        setError(error.message)
      }
      return
    }

    // Success — show confirmation state (do NOT redirect to /dashboard)
    setMode('registered')
  }

  // ── Forgot password ───────────────────────────────────────────
  async function handleForgot(e: React.FormEvent) {
    e.preventDefault()
    if (!email) { setError('กรุณากรอกอีเมล'); return }
    setLoading(true)
    setError('')

    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    })

    setLoading(false)

    if (error) {
      setError(error.message)
    } else {
      setError('__success__ส่งลิงก์รีเซ็ตรหัสผ่านไปที่อีเมลของคุณแล้ว กรุณาตรวจสอบกล่องจดหมาย')
    }
  }

  // ── Loading spinner ───────────────────────────────────────────
  if (checking) return (
    <div
      className="min-h-dvh flex items-center justify-center"
      style={{ backgroundColor: 'var(--color-canvas)' }}
    >
      <div className="flex flex-col items-center gap-2.5">
        <div
          className="w-10 h-10 rounded-2xl flex items-center justify-center"
          style={{
            backgroundColor: 'var(--color-accent)',
            boxShadow: '0 4px 14px var(--color-accent-ring)',
          }}
        >
          <span className="text-white text-lg font-bold">N</span>
        </div>
        <div
          className="w-5 h-5 border-2 border-t-transparent rounded-full animate-spin mt-1"
          style={{ borderColor: 'var(--color-accent)', borderTopColor: 'transparent' }}
        />
      </div>
    </div>
  )

  // ── Registered success state ──────────────────────────────────
  if (mode === 'registered') {
    return (
      <div
        className="min-h-dvh flex items-center justify-center px-4"
        style={{ backgroundColor: 'var(--color-canvas)' }}
      >
        <div className="w-full max-w-md text-center">
          <div className="w-16 h-16 bg-[var(--color-success-soft)] rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle className="text-[var(--color-success)]" size={32} strokeWidth={1.5} />
          </div>
          <h1 className="text-2xl font-bold mb-2" style={{ color: 'var(--color-text)' }}>สมัครสำเร็จแล้ว!</h1>
          <p className="text-sm leading-relaxed mb-1" style={{ color: 'var(--color-text-muted)' }}>
            ยินดีต้อนรับ <span className="font-semibold" style={{ color: 'var(--color-text)' }}>{name}</span>
          </p>
          <p className="text-sm leading-relaxed mb-8" style={{ color: 'var(--color-text-muted)' }}>
            บัญชีของคุณกำลังรอผู้ดูแลระบบอนุมัติ<br />
            คุณจะได้รับการแจ้งเตือนเมื่อได้รับการอนุมัติ
          </p>
          <div className="bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] rounded-2xl px-5 py-4 text-left mb-6">
            <p className="text-xs font-semibold text-[var(--color-warning)] mb-1">ขั้นตอนถัดไป</p>
            <ol className="text-xs text-[var(--color-warning)] space-y-1 list-decimal list-inside">
              <li>ผู้ดูแลระบบจะตรวจสอบคำขอของคุณ</li>
              <li>เมื่ออนุมัติแล้ว คุณจะเข้าใช้งานได้ทันที</li>
              <li>เข้าสู่ระบบและกดรอที่หน้ารออนุมัติได้เลย</li>
            </ol>
          </div>
          <button
            onClick={() => {
              // Auto-sign-in then redirect to pending page
              void supabase.auth.signInWithPassword({ email, password }).then(() => {
                router.replace('/pending')
              }).catch(() => router.replace('/login'))
            }}
            className="w-full text-white py-3.5 rounded-2xl text-sm font-bold transition-[transform,opacity,background-color,box-shadow] active:scale-[0.96] hover:-translate-y-0.5 flex items-center justify-center gap-2 mb-3"
            style={{
              backgroundColor: 'var(--color-accent)',
              boxShadow: '0 4px 14px var(--color-accent-ring)',
            }}
          >
            ดูสถานะการอนุมัติ
            <ArrowRight size={14} strokeWidth={2} />
          </button>
          <button
            onClick={() => switchMode('login')}
            className="text-xs transition-colors"
            style={{ color: 'var(--color-text-faint)' }}
            onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text)')}
            onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-faint)')}
          >
            กลับหน้าเข้าสู่ระบบ
          </button>
        </div>
      </div>
    )
  }

  // ── Forgot password form ──────────────────────────────────────
  if (mode === 'forgot') {
    const isSent = error.startsWith('__success__')
    return (
      <div
        className="min-h-dvh flex items-center justify-center px-4"
        style={{ backgroundColor: 'var(--color-canvas)' }}
      >
        <div className="w-full max-w-md">
          <div className="text-center mb-10">
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4"
              style={{
                backgroundColor: 'var(--color-accent)',
                boxShadow: '0 4px 14px var(--color-accent-ring)',
              }}
            >
              <span className="text-white text-xl font-bold tracking-tighter">N</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>รีเซ็ตรหัสผ่าน</h1>
            <p className="text-sm mt-2" style={{ color: 'var(--color-text-muted)' }}>ระบุอีเมลที่ใช้สมัคร เราจะส่งลิงก์ให้</p>
          </div>

          {isSent ? (
            <div className="bg-[var(--color-success-soft)] border border-[var(--color-success-soft)] rounded-2xl px-5 py-6 text-center">
              <CheckCircle className="text-[var(--color-success)] mx-auto mb-3" size={28} strokeWidth={1.5} />
              <p className="text-sm font-semibold text-[var(--color-success)] mb-1">ส่งลิงก์แล้ว!</p>
              <p className="text-xs text-[var(--color-success)]">{error.replace('__success__', '')}</p>
            </div>
          ) : (
            <form onSubmit={handleForgot} className="space-y-5">
              <div className="space-y-1.5">
                <label
                  className="block text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--color-text-muted)' }}
                >
                  อีเมล
                </label>
                <div className="relative group">
                  <Mail
                    size={16}
                    strokeWidth={1.5}
                    className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                    style={{ color: 'var(--color-text-faint)' }}
                  />
                  <input
                    type="email" value={email} onChange={e => setEmail(e.target.value)} required
                    placeholder="your@email.com"
                    className="w-full border rounded-xl px-4 py-3 pl-10 text-sm transition-all placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2"
                    style={{
                      borderColor: 'var(--color-border)',
                      backgroundColor: 'var(--color-surface-raised)',
                      color: 'var(--color-text)',
                      '--tw-ring-color': 'var(--color-accent-ring)',
                    } as React.CSSProperties}
                    onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-accent)' }}
                    onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
                  />
                </div>
              </div>
              {error && !error.startsWith('__success__') && (
                <p className="text-sm text-[var(--color-danger)] bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-xl px-3.5 py-2.5">{error}</p>
              )}
              <button
                type="submit"
                disabled={loading}
                className="w-full text-white py-3.5 rounded-2xl text-sm font-bold transition-[transform,opacity,background-color,box-shadow] active:scale-[0.96] disabled:opacity-70 flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--color-accent)',
                  boxShadow: '0 4px 14px var(--color-accent-ring)',
                }}
              >
                {loading
                  ? <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <>ส่งลิงก์รีเซ็ต <ArrowRight size={14} /></>
                }
              </button>
            </form>
          )}

          <div className="text-center mt-6">
            <button
              onClick={() => switchMode('login')}
              className="text-xs transition-colors"
              style={{ color: 'var(--color-text-faint)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-text)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-faint)')}
            >
              ← กลับหน้าเข้าสู่ระบบ
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Main login / register form ────────────────────────────────
  const isRegister = mode === 'register'
  const handleSubmit = isRegister ? handleRegister : handleLogin

  return (
    <div
      className="min-h-dvh flex items-center justify-center px-4"
      style={{ backgroundColor: 'var(--color-canvas)' }}
    >
      <div className="w-full max-w-md">

        {/* Brand */}
        <div className="text-center mb-10">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center mx-auto mb-4"
            style={{
              backgroundColor: 'var(--color-accent)',
              boxShadow: '0 4px 14px var(--color-accent-ring)',
            }}
          >
            <span className="text-white text-xl font-bold tracking-tighter">N</span>
          </div>
          <h1 className="text-3xl font-bold tracking-tight" style={{ color: 'var(--color-text)' }}>Nexo PMS</h1>
          <p className="text-sm mt-2" style={{ color: 'var(--color-text-muted)' }}>เข้าสู่ระบบเพื่อจัดการธุรกิจของคุณ</p>
        </div>

        {/* Test account chips — login only */}
        {!isRegister && (
          <div className="mb-8 space-y-2">
            <p
              className="text-[10px] font-semibold uppercase tracking-widest mb-3"
              style={{ color: 'var(--color-text-faint)' }}
            >
              บัญชีทดสอบ
            </p>
            <div className="grid grid-cols-2 gap-2">
              {TEST_ACCOUNTS.map(({ label, email: acc, color }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => { setEmail(acc); setPassword('nexo1234') }}
                  className={`flex items-center justify-between gap-2 border px-3 py-2.5 rounded-xl text-xs font-medium transition-[transform,background-color,border-color,color] active:scale-[0.96] duration-200 ${color}`}
                >
                  <span className="flex items-center gap-1.5">
                    <span className="font-bold">{label}</span>
                    <span className="font-normal opacity-60 truncate">{acc.split('@')[0]}</span>
                  </span>
                  <ArrowRight size={12} strokeWidth={2} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab toggle */}
        <div
          className="flex items-center justify-center rounded-2xl p-1 mb-8 border"
          style={{
            backgroundColor: 'var(--color-canvas)',
            borderColor: 'var(--color-border)',
          }}
        >
          <button
            onClick={() => switchMode('login')}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-[transform,background-color,color,box-shadow] active:scale-[0.96] duration-200"
            style={
              !isRegister
                ? {
                    backgroundColor: 'var(--color-surface-raised)',
                    color: 'var(--color-text)',
                    boxShadow: 'var(--shadow-xs)',
                  }
                : { color: 'var(--color-text-faint)' }
            }
          >
            เข้าสู่ระบบ
          </button>
          <button
            onClick={() => switchMode('register')}
            className="flex-1 py-2.5 rounded-xl text-sm font-medium transition-[transform,background-color,color,box-shadow] active:scale-[0.96] duration-200"
            style={
              isRegister
                ? {
                    backgroundColor: 'var(--color-surface-raised)',
                    color: 'var(--color-text)',
                    boxShadow: 'var(--shadow-xs)',
                  }
                : { color: 'var(--color-text-faint)' }
            }
          >
            สมัครสมาชิก
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Name field — register only */}
          {isRegister && (
            <div className="space-y-1.5">
              <label
                className="block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                ชื่อเต็ม
              </label>
              <div className="relative group">
                <User
                  size={16}
                  strokeWidth={1.5}
                  className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: 'var(--color-text-faint)' }}
                />
                <input
                  type="text" value={name} onChange={e => setName(e.target.value)} required
                  placeholder="ชื่อนามสกุล"
                  className="w-full border rounded-xl px-4 py-3 pl-10 text-sm transition-all placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2"
                  style={{
                    borderColor: 'var(--color-border)',
                    backgroundColor: 'var(--color-surface-raised)',
                    color: 'var(--color-text)',
                    '--tw-ring-color': 'var(--color-accent-ring)',
                  } as React.CSSProperties}
                  onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-accent)' }}
                  onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
                />
              </div>
            </div>
          )}

          {/* Email */}
          <div className="space-y-1.5">
            <label
              className="block text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--color-text-muted)' }}
            >
              อีเมล
            </label>
            <div className="relative group">
              <Mail
                size={16}
                strokeWidth={1.5}
                className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                style={{ color: 'var(--color-text-faint)' }}
              />
              <input
                type="email" value={email} onChange={e => setEmail(e.target.value)} required
                placeholder="your@email.com"
                className="w-full border rounded-xl px-4 py-3 pl-10 text-sm transition-all placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-surface-raised)',
                  color: 'var(--color-text)',
                  '--tw-ring-color': 'var(--color-accent-ring)',
                } as React.CSSProperties}
                onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-accent)' }}
                onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
              />
            </div>
          </div>

          {/* Password */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                className="block text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--color-text-muted)' }}
              >
                รหัสผ่าน
              </label>
            </div>
            <div className="relative group">
              <Lock
                size={16}
                strokeWidth={1.5}
                className="absolute left-3 top-1/2 -translate-y-1/2 transition-colors"
                style={{ color: 'var(--color-text-faint)' }}
              />
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={6}
                placeholder={isRegister ? 'อย่างน้อย 6 ตัวอักษร' : '••••••••'}
                className="w-full border rounded-xl px-4 py-3 pl-10 pr-12 text-sm transition-all placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2"
                style={{
                  borderColor: 'var(--color-border)',
                  backgroundColor: 'var(--color-surface-raised)',
                  color: 'var(--color-text)',
                  '--tw-ring-color': 'var(--color-accent-ring)',
                } as React.CSSProperties}
                onFocus={e => { e.currentTarget.style.borderColor = 'var(--color-accent)' }}
                onBlur={e => { e.currentTarget.style.borderColor = 'var(--color-border)' }}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 transition-[transform,color] active:scale-[0.96]"
                style={{ color: 'var(--color-text-faint)' }}
                onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-accent)')}
                onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-faint)')}
              >
                {showPassword ? <EyeOff size={15} strokeWidth={1.5} /> : <Eye size={15} strokeWidth={1.5} />}
              </button>
            </div>
            {isRegister && password.length > 0 && password.length < 6 && (
              <p className="text-[11px] text-[var(--color-danger)] mt-1">รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร</p>
            )}
          </div>

          {/* Register note */}
          {isRegister && (
            <div className="bg-[var(--color-info-soft)] border border-[var(--color-info-soft)] rounded-xl px-3.5 py-3 text-xs text-[var(--color-info)] space-y-0.5">
              <p className="font-semibold">หมายเหตุ</p>
              <p>หลังสมัครสำเร็จ บัญชีจะอยู่ในสถานะ "รอการอนุมัติ" จนกว่าผู้ดูแลระบบจะอนุมัติ</p>
            </div>
          )}

          {/* Error message */}
          {error && (
            <div className={`rounded-xl border px-3.5 py-3 text-sm flex items-start gap-2.5 ${
              error.startsWith('__success__')
                ? 'bg-[var(--color-success-soft)] border-[var(--color-success-soft)] text-[var(--color-success)]'
                : 'bg-[var(--color-danger-soft)] border-[var(--color-danger-soft)] text-[var(--color-danger)]'
            }`}>
              <span className="shrink-0 mt-0.5">
                {error.startsWith('__success__') ? '✓' : '!'}
              </span>
              <span>{error.startsWith('__success__') ? error.replace('__success__', '') : error}</span>
            </div>
          )}

          {/* Submit button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full text-white py-3.5 rounded-2xl text-sm font-bold transition-[transform,opacity,background-color,box-shadow] active:scale-[0.96] hover:-translate-y-0.5 duration-200 disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0 flex items-center justify-center gap-2"
            style={{
              backgroundColor: 'var(--color-accent)',
              boxShadow: '0 4px 14px var(--color-accent-ring)',
            }}
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                กำลังดำเนินการ…
              </span>
            ) : (
              <>
                {isRegister ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
                <ArrowRight size={14} strokeWidth={2} />
              </>
            )}
          </button>

          {/* Forgot password link — login only, below submit for visibility */}
          {!isRegister && (
            <button
              type="button"
              onClick={() => switchMode('forgot')}
              className="w-full text-center text-sm py-1 transition-[transform,color] active:scale-[0.96]"
              style={{ color: 'var(--color-text-faint)' }}
              onMouseEnter={e => (e.currentTarget.style.color = 'var(--color-accent)')}
              onMouseLeave={e => (e.currentTarget.style.color = 'var(--color-text-faint)')}
            >
              ลืมรหัสผ่าน?
            </button>
          )}
        </form>
      </div>
    </div>
  )
}
