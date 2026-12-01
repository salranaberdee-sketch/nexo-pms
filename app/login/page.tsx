'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { Eye, EyeOff, Mail, Lock, User, ArrowRight, CheckCircle } from 'lucide-react'

const TEST_ACCOUNTS = [
  {
    label: 'Admin',
    email: 'admin@nexo.dev',
    dot: 'bg-[var(--color-accent)]',
    cls: 'border-[var(--color-border)] hover:border-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)]',
    textCls: 'text-[var(--color-accent-text)]',
  },
  {
    label: 'Manager',
    email: 'manager@nexo.dev',
    dot: 'bg-[var(--color-info)]',
    cls: 'border-[var(--color-border)] hover:border-[var(--color-info-soft)] hover:bg-[var(--color-info-soft)]',
    textCls: 'text-[var(--color-info)]',
  },
  {
    label: 'Editor',
    email: 'editor@nexo.dev',
    dot: 'bg-[var(--color-teal)]',
    cls: 'border-[var(--color-border)] hover:border-[var(--color-teal-soft)] hover:bg-[var(--color-teal-soft)]',
    textCls: 'text-[var(--color-teal)]',
  },
  {
    label: 'Viewer',
    email: 'viewer@nexo.dev',
    dot: 'bg-[var(--color-text-faint)]',
    cls: 'border-[var(--color-border)] hover:border-[var(--color-border)] hover:bg-[var(--color-canvas)]',
    textCls: 'text-[var(--color-text-muted)]',
  },
]

type Mode = 'login' | 'register' | 'forgot' | 'registered'

// Shared input style
const inputCls =
  'w-full border border-[var(--color-border)] rounded-[var(--radius-md)] ' +
  'px-4 py-2.5 pl-10 text-[13px] ' +
  'bg-[var(--color-surface-raised)] text-[var(--color-text)] ' +
  'placeholder:text-[var(--color-text-faint)] ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'transition-[border-color,box-shadow] duration-150'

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

  useEffect(() => {
    async function check() {
      const { data } = await supabase.auth.getSession()
      if (data.session?.user) {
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
    if (next === 'login') setPassword('nexo1234')
    else setPassword('')
  }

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
    const { data: profile } = await supabase
      .from('profiles')
      .select('approval_status')
      .eq('id', data.user.id)
      .single()
    // Reset loading before navigate — prevents spinner stuck if navigation is slow
    setLoading(false)
    if (profile?.approval_status === 'approved') {
      router.replace('/dashboard')
    } else {
      router.replace('/pending')
    }
  }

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
      if (error.message.includes('already registered') || error.message.includes('User already registered')) {
        setError('อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบแทน')
      } else {
        setError(error.message)
      }
      return
    }
    setMode('registered')
  }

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

  // ── Loading ───────────────────────────────────────────────────
  if (checking) return (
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

  // ── Registered success ────────────────────────────────────────
  if (mode === 'registered') {
    return (
      <div className="min-h-dvh flex items-center justify-center px-4 bg-[var(--color-canvas)]">
        <div className="w-full max-w-sm text-center animate-[fade-up_300ms_var(--ease-out)_both]">
          <div className="size-16 bg-[var(--color-success-soft)] rounded-full flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="text-[var(--color-success)]" size={30} strokeWidth={1.5} />
          </div>
          <h1 className="text-xl font-semibold text-[var(--color-text)] mb-2 font-ibm">สมัครสำเร็จแล้ว!</h1>
          <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed mb-1">
            ยินดีต้อนรับ <span className="font-semibold text-[var(--color-text)]">{name}</span>
          </p>
          <p className="text-[13px] text-[var(--color-text-muted)] leading-relaxed mb-8">
            บัญชีของคุณกำลังรอผู้ดูแลระบบอนุมัติ
          </p>
          <div className="bg-[var(--color-warning-soft)] rounded-[var(--radius-lg)] px-5 py-4 text-left mb-6">
            <p className="text-xs font-semibold text-[var(--color-warning)] mb-2 font-ibm uppercase tracking-wide">ขั้นตอนถัดไป</p>
            <ol className="text-[12px] text-[var(--color-warning)] space-y-1 list-decimal list-inside leading-relaxed">
              <li>ผู้ดูแลระบบจะตรวจสอบคำขอของคุณ</li>
              <li>เมื่ออนุมัติแล้ว คุณจะเข้าใช้งานได้ทันที</li>
            </ol>
          </div>
          <button
            onClick={() => {
              void supabase.auth.signInWithPassword({ email, password }).then(() => {
                router.replace('/pending')
              }).catch(() => router.replace('/login'))
            }}
            className="w-full text-white py-3 rounded-[var(--radius-md)] text-[13px] font-semibold flex items-center justify-center gap-2 mb-3 active:scale-[0.97] transition-[transform,opacity] duration-150"
            style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 2px 12px var(--color-accent-ring)' }}
          >
            ดูสถานะการอนุมัติ
            <ArrowRight size={14} strokeWidth={2} />
          </button>
          <button
            onClick={() => switchMode('login')}
            className="text-[12px] text-[var(--color-text-faint)] hover:text-[var(--color-text)] transition-colors duration-150"
          >
            กลับหน้าเข้าสู่ระบบ
          </button>
        </div>
      </div>
    )
  }

  // ── Forgot password ───────────────────────────────────────────
  if (mode === 'forgot') {
    const isSent = error.startsWith('__success__')
    return (
      <div className="min-h-dvh flex items-center justify-center px-4 bg-[var(--color-canvas)]">
        <div className="w-full max-w-sm animate-[fade-up_300ms_var(--ease-out)_both]">
          {/* Brand mark */}
          <div className="text-center mb-10">
            <div
              className="size-11 rounded-[var(--radius-lg)] flex items-center justify-center mx-auto mb-5 font-bold text-white text-lg font-ibm"
              style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 4px 16px var(--color-accent-ring)' }}
            >
              N
            </div>
            <h1 className="text-xl font-semibold text-[var(--color-text)] font-ibm">รีเซ็ตรหัสผ่าน</h1>
            <p className="text-[13px] text-[var(--color-text-muted)] mt-1.5">ระบุอีเมลที่ใช้สมัคร เราจะส่งลิงก์ให้</p>
          </div>

          {isSent ? (
            <div className="bg-[var(--color-success-soft)] border border-[var(--color-success-soft)] rounded-[var(--radius-lg)] px-5 py-6 text-center">
              <CheckCircle className="text-[var(--color-success)] mx-auto mb-3" size={26} strokeWidth={1.5} />
              <p className="text-[13px] font-semibold text-[var(--color-success)] mb-1">ส่งลิงก์แล้ว!</p>
              <p className="text-xs text-[var(--color-success)]">{error.replace('__success__', '')}</p>
            </div>
          ) : (
            <form onSubmit={handleForgot} className="space-y-5">
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] font-ibm">อีเมล</label>
                <div className="relative">
                  <Mail size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)]" />
                  <input
                    type="email" value={email} onChange={e => setEmail(e.target.value)} required
                    placeholder="your@email.com"
                    className={inputCls}
                  />
                </div>
              </div>
              {error && !error.startsWith('__success__') && (
                <p className="text-[12px] text-[var(--color-danger)] bg-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5">{error}</p>
              )}
              <button
                type="submit" disabled={loading}
                className="w-full text-white py-2.5 rounded-[var(--radius-md)] text-[13px] font-semibold flex items-center justify-center gap-2 active:scale-[0.97] disabled:opacity-70 transition-[transform,opacity] duration-150"
                style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 2px 12px var(--color-accent-ring)' }}
              >
                {loading
                  ? <span className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  : <>ส่งลิงก์รีเซ็ต <ArrowRight size={14} /></>
                }
              </button>
            </form>
          )}

          <div className="text-center mt-6">
            <button
              onClick={() => switchMode('login')}
              className="text-[12px] text-[var(--color-text-faint)] hover:text-[var(--color-text)] transition-colors duration-150"
            >
              ← กลับหน้าเข้าสู่ระบบ
            </button>
          </div>
        </div>
      </div>
    )
  }

  // ── Main login / register ─────────────────────────────────────
  const isRegister = mode === 'register'
  const handleSubmit = isRegister ? handleRegister : handleLogin

  return (
    <div className="min-h-dvh flex bg-[var(--color-canvas)]">

      {/* ── Left panel — decorative (desktop only) ── */}
      <div
        className="hidden lg:flex flex-col justify-between w-[420px] shrink-0 p-10 relative overflow-hidden"
        style={{ background: 'var(--color-text)' }}
      >
        {/* Subtle texture overlay — faint grid */}
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg,transparent,transparent 39px,white 39px,white 40px),' +
              'repeating-linear-gradient(90deg,transparent,transparent 39px,white 39px,white 40px)',
          }}
        />

        {/* Top: logo + brand */}
        <div className="relative z-10">
          <div
            className="size-10 rounded-[var(--radius-md)] flex items-center justify-center font-bold text-white text-base font-ibm mb-6"
            style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 4px 16px var(--color-accent-ring)' }}
          >
            N
          </div>
          <h2 className="text-2xl font-semibold text-white font-ibm leading-tight">
            Nexo PMS
          </h2>
          <p className="text-[13px] text-white/50 mt-2 leading-relaxed">
            จัดการสินค้า, Content, Ads<br />และยอดขาย ในที่เดียว
          </p>
        </div>

        {/* Middle: feature list */}
        <div className="relative z-10 space-y-4">
          {[
            { icon: '📦', label: 'Products', desc: 'ติดตามสถานะสินค้าทุกชิ้น' },
            { icon: '📝', label: 'Content', desc: 'Pipeline ตั้งแต่ผลิตถึงโพสต์' },
            { icon: '📊', label: 'Ads & Sales', desc: 'วัดผล ROI และยอดขายจริง' },
          ].map(({ icon, label, desc }) => (
            <div key={label} className="flex items-center gap-3">
              <div className="size-9 rounded-[var(--radius-md)] bg-white/8 flex items-center justify-center text-base shrink-0">
                {icon}
              </div>
              <div>
                <p className="text-[13px] font-semibold text-white/90 font-ibm leading-none">{label}</p>
                <p className="text-[11px] text-white/40 mt-0.5">{desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Bottom: caption */}
        <p className="relative z-10 text-[11px] text-white/25">
          © 2025 Nexo PMS — Internal tool
        </p>
      </div>

      {/* ── Right panel — form ── */}
      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-[380px] animate-[fade-up_300ms_var(--ease-out)_both]">

          {/* Mobile brand mark */}
          <div className="lg:hidden text-center mb-10">
            <div
              className="size-11 rounded-[var(--radius-lg)] flex items-center justify-center mx-auto mb-4 font-bold text-white text-lg font-ibm"
              style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 4px 16px var(--color-accent-ring)' }}
            >
              N
            </div>
            <h1 className="text-xl font-semibold text-[var(--color-text)] font-ibm">Nexo PMS</h1>
          </div>

          {/* Desktop heading */}
          <div className="hidden lg:block mb-8">
            <h1 className="text-[22px] font-semibold text-[var(--color-text)] font-ibm leading-tight">
              {isRegister ? 'สร้างบัญชีใหม่' : 'ยินดีต้อนรับ'}
            </h1>
            <p className="text-[13px] text-[var(--color-text-muted)] mt-1.5">
              {isRegister
                ? 'กรอกข้อมูลเพื่อสมัครใช้งาน Nexo PMS'
                : 'เข้าสู่ระบบเพื่อจัดการธุรกิจของคุณ'}
            </p>
          </div>

          {/* Tab toggle */}
          <div
            className="flex items-center rounded-[var(--radius-md)] p-1 mb-7 border"
            style={{
              backgroundColor: 'var(--color-canvas)',
              borderColor: 'var(--color-border)',
            }}
          >
            <button
              onClick={() => switchMode('login')}
              className="flex-1 py-2 rounded-[var(--radius-sm)] text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200 active:scale-[0.97]"
              style={!isRegister
                ? { backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text)', boxShadow: 'var(--shadow-xs)' }
                : { color: 'var(--color-text-faint)' }
              }
            >
              เข้าสู่ระบบ
            </button>
            <button
              onClick={() => switchMode('register')}
              className="flex-1 py-2 rounded-[var(--radius-sm)] text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200 active:scale-[0.97]"
              style={isRegister
                ? { backgroundColor: 'var(--color-surface-raised)', color: 'var(--color-text)', boxShadow: 'var(--shadow-xs)' }
                : { color: 'var(--color-text-faint)' }
              }
            >
              สมัครสมาชิก
            </button>
          </div>

          {/* Test account chips — login only */}
          {!isRegister && (
            <div className="mb-7">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] mb-2.5 font-ibm">
                บัญชีทดสอบ
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {TEST_ACCOUNTS.map(({ label, email: acc, dot, cls, textCls }) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => { setEmail(acc); setPassword('nexo1234') }}
                    className={`flex items-center gap-2 border px-3 py-2 rounded-[var(--radius-md)] text-xs font-medium transition-[background-color,border-color] duration-150 active:scale-[0.96] ${cls}`}
                  >
                    <span className={`size-1.5 rounded-full shrink-0 ${dot}`} />
                    <span className={`font-semibold ${textCls}`}>{label}</span>
                    <span className="text-[var(--color-text-faint)] font-normal ml-auto truncate text-[10px]">
                      {acc.split('@')[0]}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Name — register only */}
            {isRegister && (
              <div className="space-y-1.5">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] font-ibm">ชื่อเต็ม *</label>
                <div className="relative">
                  <User size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)]" />
                  <input
                    type="text" value={name} onChange={e => setName(e.target.value)} required
                    placeholder="ชื่อนามสกุล"
                    className={inputCls}
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] font-ibm">อีเมล *</label>
              <div className="relative">
                <Mail size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)]" />
                <input
                  type="email" value={email} onChange={e => setEmail(e.target.value)} required
                  placeholder="your@email.com"
                  className={inputCls}
                />
              </div>
            </div>

            {/* Password */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--color-text-muted)] font-ibm">รหัสผ่าน *</label>
              <div className="relative">
                <Lock size={15} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  minLength={6}
                  placeholder={isRegister ? 'อย่างน้อย 6 ตัวอักษร' : '••••••••'}
                  className={`${inputCls} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--color-text-faint)] hover:text-[var(--color-accent)] active:scale-[0.90] transition-[color,transform] duration-150"
                >
                  {showPassword ? <EyeOff size={14} strokeWidth={1.5} /> : <Eye size={14} strokeWidth={1.5} />}
                </button>
              </div>
              {isRegister && password.length > 0 && password.length < 6 && (
                <p className="text-[11px] text-[var(--color-danger)]">รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร</p>
              )}
            </div>

            {/* Register note */}
            {isRegister && (
              <div className="bg-[var(--color-info-soft)] rounded-[var(--radius-md)] px-3.5 py-3 text-[12px] text-[var(--color-info)]">
                <p className="font-semibold font-ibm mb-0.5">หมายเหตุ</p>
                <p className="leading-relaxed">หลังสมัครสำเร็จ บัญชีจะอยู่ในสถานะ "รอการอนุมัติ"</p>
              </div>
            )}

            {/* Error */}
            {error && (
              <div className={`rounded-[var(--radius-md)] px-3.5 py-3 text-[12px] flex items-start gap-2 ${
                error.startsWith('__success__')
                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                  : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
              }`}>
                <span className="shrink-0 font-bold mt-px">{error.startsWith('__success__') ? '✓' : '!'}</span>
                <span className="leading-relaxed">{error.startsWith('__success__') ? error.replace('__success__', '') : error}</span>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full text-white py-2.5 rounded-[var(--radius-md)] text-[13px] font-semibold flex items-center justify-center gap-2 active:scale-[0.97] hover:-translate-y-px disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:translate-y-0 transition-[transform,opacity] duration-150"
              style={{ backgroundColor: 'var(--color-accent)', boxShadow: '0 2px 12px var(--color-accent-ring)' }}
            >
              {loading ? (
                <span className="size-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  {isRegister ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
                  <ArrowRight size={13} strokeWidth={2} />
                </>
              )}
            </button>

            {/* Forgot password */}
            {!isRegister && (
              <button
                type="button"
                onClick={() => switchMode('forgot')}
                className="w-full text-center text-[12px] text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] active:scale-[0.97] transition-[color,transform] duration-150 py-1"
              >
                ลืมรหัสผ่าน?
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  )
}
