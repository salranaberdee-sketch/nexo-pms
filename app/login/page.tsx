'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import {
  Eye, EyeOff, AlertCircle, CheckCircle,
  Shield, Users, TrendingUp, Zap, ChevronDown, ChevronUp,
} from 'lucide-react'

/* ─────────────────────────────────────────────────
   DESIGN TOKENS
   All colours, radii, shadows live here — edit once,
   applies everywhere in this file.
───────────────────────────────────────────────── */
const T = {
  /* Brand (Deep Teal) */
  brand:        '#0D6E6E',   /* primary action, active tab underline */
  brandHover:   '#0A5959',   /* button hover */
  brandFocus:   'rgba(13,110,110,0.18)', /* focus ring */
  brandSoft:    '#E6F4F4',   /* chip selected bg, success soft */
  brandPanel1:  '#06454B',   /* gradient start */
  brandPanel2:  '#0A6060',   /* gradient mid  */
  brandPanel3:  '#0D7A7A',   /* gradient end  */

  /* Neutrals */
  canvas:       '#F7F8F9',
  surface:      '#FFFFFF',
  borderNorm:   '#D8DDE2',
  borderFocus:  '#0D6E6E',

  /* Text hierarchy */
  textH:        '#111318',   /* heading */
  textBody:     '#374151',   /* body, label */
  textMuted:    '#6B7280',   /* sub-label */
  textFaint:    '#9CA3AF',   /* placeholder, helper */
  textOnBrand:  '#FFFFFF',

  /* Semantic */
  danger:       '#C0392B',
  dangerSoft:   '#FEF2F2',
  dangerBorder: '#FCA5A5',
  success:      '#059669',
  successSoft:  '#ECFDF5',

  /* Typography */
  fontH:        'var(--font-ibm, "IBM Plex Sans Thai", sans-serif)',
  fontBody:     'var(--font-sarabun, "Sarabun", sans-serif)',

  /* Radii */
  rSm:   '6px',
  rMd:   '10px',
  rLg:   '14px',
  rFull: '9999px',

  /* Shadows */
  cardShadow: '0 1px 3px rgba(0,0,0,0.07), 0 4px 16px rgba(0,0,0,0.06)',
  btnShadow:  '0 1px 2px rgba(13,110,110,0.25)',
} as const

/* ─────────────────────────────────────────────────
   CONSTANTS
───────────────────────────────────────────────── */
type BrandState = { name: string; tagline: string; logo: string }
type Mode = 'login' | 'register' | 'forgot' | 'registered'

const TEST_ACCOUNTS = [
  { label: 'Admin',   email: 'admin@nexo.dev',   desc: 'สิทธิ์สูงสุด' },
  { label: 'Manager', email: 'manager@nexo.dev', desc: 'จัดการสินค้า' },
  { label: 'Editor',  email: 'editor@nexo.dev',  desc: 'แก้ไขคอนเทนต์' },
  { label: 'Viewer',  email: 'viewer@nexo.dev',  desc: 'ดูข้อมูล' },
]

const FEATURES = [
  { Icon: Shield,     text: 'ระบบรักษาความปลอดภัยระดับ Enterprise' },
  { Icon: Users,      text: 'จัดการทีมและสิทธิ์การเข้าถึง 4 ระดับ' },
  { Icon: TrendingUp, text: 'วิเคราะห์ยอดขายและ Ads แบบ Real-time' },
  { Icon: Zap,        text: 'รวม Content · Ads · Sales ไว้ที่เดียว' },
]

/* ─────────────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────────────── */
export default function LoginPage() {
  const router   = useRouter()
  const supabase = createClient()

  const [mounted,     setMounted]     = useState(false)
  const [mode,        setMode]        = useState<Mode>('login')
  const [email,       setEmail]       = useState('admin@nexo.dev')
  const [password,    setPassword]    = useState('nexo1234')
  const [name,        setName]        = useState('')
  const [error,       setError]       = useState('')
  const [successMsg,  setSuccessMsg]  = useState('')
  const [loading,     setLoading]     = useState(false)
  const [checking,    setChecking]    = useState(true)
  const [showPw,      setShowPw]      = useState(false)
  const [remember,    setRemember]    = useState(false)
  const [devOpen,     setDevOpen]     = useState(false)
  const [brand,       setBrand]       = useState<BrandState>({
    name: 'PMS MBGThandland', tagline: 'Product Management System', logo: '',
  })

  /* ── Fetch brand settings ── */
  useEffect(() => {
    setMounted(true)
    supabase.from('app_settings').select('key, value')
      .in('key', ['company_name', 'company_tagline', 'company_logo'])
      .then(({ data }: { data: { key: string; value: string | null }[] | null }) => {
        if (!data) return
        const m: Record<string, string> = {}
        for (const r of data) m[r.key] = r.value ?? ''
        setBrand({
          name:    m.company_name    || 'PMS MBGThandland',
          tagline: m.company_tagline || 'Product Management System',
          logo:    m.company_logo    || '',
        })
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Session redirect ── */
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }: { data: { session: { user: { id: string } } | null } }) => {
      if (!data.session?.user) { setChecking(false); return }
      const { data: p } = await supabase.from('profiles')
        .select('approval_status').eq('id', data.session.user.id).single()
      router.replace(p?.approval_status === 'approved' ? '/dashboard' : '/pending')
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function reset(next: Mode) {
    setMode(next); setError(''); setSuccessMsg('')
    if (next === 'login') setPassword('nexo1234')
    else setPassword('')
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true); setError('')
    const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) {
      setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง')
      setLoading(false); return
    }
    const { data: p } = await supabase.from('profiles')
      .select('approval_status').eq('id', data.user.id).single()
    setLoading(false)
    router.replace(p?.approval_status === 'approved' ? '/dashboard' : '/pending')
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim())        { setError('กรุณากรอกชื่อ-นามสกุล'); return }
    if (password.length < 6) { setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'); return }
    setLoading(true); setError('')
    const { error: regError } = await supabase.auth.signUp({
      email, password, options: { data: { name: name.trim() } },
    })
    setLoading(false)
    if (regError) {
      setError(
        regError.message.includes('already registered') || regError.message.includes('User already registered')
          ? 'อีเมลนี้ถูกใช้งานแล้ว กรุณาเข้าสู่ระบบแทน'
          : regError.message,
      )
      return
    }
    setMode('registered')
  }

  async function handleForgot(e: React.FormEvent) {
    e.preventDefault()
    if (!email) { setError('กรุณากรอกอีเมล'); return }
    setLoading(true); setError(''); setSuccessMsg('')
    const { error: forgotError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/login`,
    })
    setLoading(false)
    if (forgotError) setError(forgotError.message)
    else setSuccessMsg('ส่งลิงก์รีเซ็ตรหัสผ่านไปยังอีเมลของคุณแล้ว กรุณาตรวจสอบกล่องจดหมาย')
  }

  if (!mounted) return null

  /* ── Checking session ── */
  if (checking) return (
    <PageShell>
      <div
        style={{
          minHeight: '100dvh', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          background: T.canvas,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <LogoMark brand={brand} size={48} fontSize={20} />
          <div
            style={{
              width: 20, height: 20, borderRadius: '50%',
              border: `2px solid ${T.brand}`,
              borderTopColor: 'transparent',
              animation: 'spin 0.7s linear infinite',
            }}
          />
        </div>
      </div>
    </PageShell>
  )

  /* ── Registered success ── */
  if (mode === 'registered') return (
    <PageShell>
      <div style={{
        minHeight: '100dvh', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: T.canvas, padding: '20px',
      }}>
        <div style={{
          background: T.surface, borderRadius: T.rLg,
          padding: '48px 40px', maxWidth: 400, width: '100%',
          boxShadow: T.cardShadow, textAlign: 'center',
          animation: 'fadeUp 300ms ease both',
        }}>
          <div style={{
            width: 56, height: 56, borderRadius: '50%',
            background: T.successSoft, margin: '0 auto 24px',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <CheckCircle size={26} strokeWidth={1.5} style={{ color: T.success }} />
          </div>
          <h2 style={{ fontFamily: T.fontH, fontSize: 22, fontWeight: 600, color: T.textH, marginBottom: 10 }}>
            สมัครสำเร็จ! 🎉
          </h2>
          <p style={{ fontFamily: T.fontBody, fontSize: 15, color: T.textMuted, lineHeight: 1.65, marginBottom: 32 }}>
            บัญชีของ <strong style={{ color: T.textBody, fontWeight: 600 }}>{name}</strong> กำลังรอการอนุมัติจาก Admin
            <br/>ระบบจะแจ้งเตือนคุณเมื่ออนุมัติแล้ว
          </p>
          <PrimaryBtn loading={loading} onClick={async () => {
            setLoading(true)
            await supabase.auth.signInWithPassword({ email, password })
            router.replace('/pending')
          }}>ดูสถานะการอนุมัติ</PrimaryBtn>
          <GhostBtn onClick={() => reset('login')} style={{ marginTop: 14 }}>
            กลับหน้าเข้าสู่ระบบ
          </GhostBtn>
        </div>
      </div>
    </PageShell>
  )

  /* ── Forgot password ── */
  if (mode === 'forgot') return (
    <PageShell>
      <div style={{
        minHeight: '100dvh', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: T.canvas, padding: '20px',
      }}>
        <div style={{
          background: T.surface, borderRadius: T.rLg,
          padding: '48px 40px', maxWidth: 420, width: '100%',
          boxShadow: T.cardShadow, animation: 'fadeUp 250ms ease both',
        }}>
          <LogoMark brand={brand} />
          <div style={{ marginTop: 32, marginBottom: 28 }}>
            <h1 style={{ fontFamily: T.fontH, fontSize: 24, fontWeight: 600, color: T.textH, marginBottom: 8 }}>
              รีเซ็ตรหัสผ่าน
            </h1>
            <p style={{ fontFamily: T.fontBody, fontSize: 15, color: T.textMuted, lineHeight: 1.6 }}>
              กรอกอีเมลที่ใช้สมัครเพื่อรับลิงก์รีเซ็ต
            </p>
          </div>

          {successMsg ? (
            <StatusBanner type="success">{successMsg}</StatusBanner>
          ) : (
            <form onSubmit={handleForgot} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <InputField
                id="fe" label="อีเมล" type="email"
                value={email} onChange={setEmail}
                placeholder="your@email.com" required
              />
              {error && <ErrorBanner>{error}</ErrorBanner>}
              <PrimaryBtn loading={loading}>ส่งลิงก์รีเซ็ตรหัสผ่าน</PrimaryBtn>
            </form>
          )}

          <GhostBtn onClick={() => reset('login')} style={{ marginTop: 20 }}>
            ← กลับหน้าเข้าสู่ระบบ
          </GhostBtn>
        </div>
      </div>
    </PageShell>
  )

  /* ═══════════════════════════════════════════════
     MAIN: Login / Register — Split Layout
  ═══════════════════════════════════════════════ */
  return (
    <PageShell>
      <div
        style={{
          minHeight: '100dvh',
          display: 'grid',
          gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)',
        }}
        className="login-grid"
      >
        {/* ── LEFT: Brand Panel ── */}
        <div
          style={{
            background: `linear-gradient(160deg, ${T.brandPanel1} 0%, ${T.brandPanel2} 50%, ${T.brandPanel3} 100%)`,
            padding: '48px 56px',
            display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
            position: 'relative', overflow: 'hidden',
          }}
          className="brand-panel"
        >
          {/* Background pattern */}
          <svg
            aria-hidden
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.04 }}
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="grid" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>

          {/* Accent circle blur */}
          <div style={{
            position: 'absolute', top: -80, right: -80,
            width: 320, height: 320, borderRadius: '50%',
            background: 'rgba(255,255,255,0.06)', filter: 'blur(40px)',
            pointerEvents: 'none',
          }} />
          <div style={{
            position: 'absolute', bottom: -60, left: -60,
            width: 280, height: 280, borderRadius: '50%',
            background: 'rgba(255,255,255,0.04)', filter: 'blur(32px)',
            pointerEvents: 'none',
          }} />

          {/* Top section */}
          <div style={{ position: 'relative', zIndex: 1 }}>
            {/* Hero text */}
            <h2 style={{
              fontFamily: T.fontH, fontSize: 32, fontWeight: 700,
              color: 'white', lineHeight: 1.3, marginBottom: 16,
            }}>
              จัดการธุรกิจของคุณ<br/>
              <span style={{ color: 'rgba(255,255,255,0.75)' }}>ได้ทุกที่ ทุกเวลา</span>
            </h2>
            <p style={{
              fontFamily: T.fontBody, fontSize: 15, lineHeight: 1.75,
              color: 'rgba(255,255,255,0.75)', maxWidth: 360, marginBottom: 48,
            }}>
              ศูนย์กลางการจัดการสินค้า คอนเทนต์ โฆษณา และยอดขาย
              สำหรับทีมมืออาชีพ
            </p>

            {/* Feature list */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {FEATURES.map(({ Icon, text }, i) => (
                <div
                  key={i}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 14,
                    animation: `fadeUp 400ms ${80 + i * 60}ms ease both`,
                  }}
                >
                  <div style={{
                    width: 34, height: 34, borderRadius: T.rSm,
                    background: 'rgba(255,255,255,0.1)',
                    border: '1px solid rgba(255,255,255,0.15)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <Icon size={15} strokeWidth={1.75} style={{ color: 'rgba(255,255,255,0.9)' }} />
                  </div>
                  <span style={{ fontFamily: T.fontBody, fontSize: 14, color: 'rgba(255,255,255,0.8)' }}>
                    {text}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div style={{ position: 'relative', zIndex: 1 }}>
            <p style={{ fontFamily: T.fontBody, fontSize: 12, color: 'rgba(255,255,255,0.4)' }}>
              © 2026 MBGThandland · ระบบภายในสำหรับทีมงาน
            </p>
          </div>
        </div>

        {/* ── RIGHT: Form Panel ── */}
        <div style={{
          background: T.canvas,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          padding: '48px 32px', position: 'relative',
        }}>
          {/* Dev Tools link — top right corner */}
          <button
            type="button"
            onClick={() => setDevOpen(v => !v)}
            style={{
              position: 'absolute', top: 20, right: 24,
              display: 'flex', alignItems: 'center', gap: 4,
              fontFamily: T.fontBody, fontSize: 11.5, color: T.textFaint,
              background: 'none', border: 'none', cursor: 'pointer',
              padding: '4px 8px', borderRadius: T.rSm,
              transition: 'color 150ms, background 150ms',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = T.textMuted; e.currentTarget.style.background = T.borderNorm }}
            onMouseLeave={e => { e.currentTarget.style.color = T.textFaint; e.currentTarget.style.background = 'transparent' }}
          >
            Dev Tools {devOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>

          <div style={{ width: '100%', maxWidth: 400, animation: 'fadeUp 280ms ease both' }}>
            {/* Mobile-only logo */}
            <div className="mobile-logo" style={{ display: 'none', marginBottom: 32 }}>
              <LogoMark brand={brand} />
            </div>

            {/* Card */}
            <div style={{
              background: T.surface, borderRadius: T.rLg,
              padding: '40px 36px', boxShadow: T.cardShadow,
            }}>
              {/* Heading */}
              <div style={{ marginBottom: 28 }}>
                <h1 style={{
                  fontFamily: T.fontH, fontSize: 24, fontWeight: 600,
                  color: T.textH, lineHeight: 1.3, marginBottom: 6,
                }}>
                  {mode === 'register' ? 'สร้างบัญชีใหม่' : 'ยินดีต้อนรับกลับ'}
                </h1>
                <p style={{ fontFamily: T.fontBody, fontSize: 14, color: T.textMuted, lineHeight: 1.6 }}>
                  {mode === 'register'
                    ? 'กรอกข้อมูลเพื่อสมัครใช้งานระบบ'
                    : 'เข้าสู่ระบบเพื่อจัดการธุรกิจของคุณ'}
                </p>
              </div>

              {/* Mode tabs */}
              <div style={{
                display: 'flex',
                borderBottom: `1.5px solid ${T.borderNorm}`,
                marginBottom: 28, gap: 0,
              }}>
                {(['login', 'register'] as const).map(m => (
                  <button key={m} type="button" onClick={() => reset(m)}
                    style={{
                      paddingBottom: 11, marginRight: 24, position: 'relative',
                      fontFamily: mode === m ? T.fontH : T.fontBody,
                      fontSize: 14, fontWeight: mode === m ? 600 : 400,
                      color: mode === m ? T.textH : T.textMuted,
                      background: 'none', border: 'none', cursor: 'pointer',
                      transition: 'color 150ms',
                    }}
                  >
                    {m === 'login' ? 'เข้าสู่ระบบ' : 'สมัครสมาชิก'}
                    {mode === m && (
                      <span style={{
                        position: 'absolute', bottom: -1, left: 0, right: 0,
                        height: 2, borderRadius: T.rFull,
                        background: T.brand,
                      }} />
                    )}
                  </button>
                ))}
              </div>

              {/* Form */}
              <form key={mode} onSubmit={mode === 'register' ? handleRegister : handleLogin}
                style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

                {mode === 'register' && (
                  <InputField
                    id="fn" label="ชื่อ-นามสกุล" value={name} onChange={setName}
                    placeholder="ชื่อนามสกุล" required autoComplete="name"
                  />
                )}
                <InputField
                  id="fe" label="อีเมล" type="email" value={email} onChange={setEmail}
                  placeholder="your@email.com" required autoComplete="email"
                />
                <InputField
                  id="fp" label="รหัสผ่าน"
                  type={showPw ? 'text' : 'password'}
                  value={password} onChange={setPassword}
                  placeholder={mode === 'register' ? 'อย่างน้อย 6 ตัวอักษร' : ''}
                  required minLength={6}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  right={
                    <button type="button" tabIndex={-1} onClick={() => setShowPw(v => !v)}
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        color: T.textFaint, padding: 2, display: 'flex', alignItems: 'center',
                        transition: 'color 150ms',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.color = T.textMuted }}
                      onMouseLeave={e => { e.currentTarget.style.color = T.textFaint }}
                    >
                      {showPw ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                    </button>
                  }
                />

                {/* Login extras */}
                {mode === 'login' && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: -4 }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                      <input
                        type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)}
                        style={{ accentColor: T.brand, width: 14, height: 14, cursor: 'pointer' }}
                      />
                      <span style={{ fontFamily: T.fontBody, fontSize: 13, color: T.textMuted }}>
                        จดจำฉันไว้
                      </span>
                    </label>
                    <button type="button" onClick={() => reset('forgot')}
                      style={{
                        fontFamily: T.fontBody, fontSize: 13, color: T.brand,
                        background: 'none', border: 'none', cursor: 'pointer',
                        transition: 'opacity 150ms',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.opacity = '0.75' }}
                      onMouseLeave={e => { e.currentTarget.style.opacity = '1' }}
                    >
                      ลืมรหัสผ่าน?
                    </button>
                  </div>
                )}

                {/* Register password strength hint */}
                {mode === 'register' && password.length > 0 && password.length < 6 && (
                  <p style={{ fontFamily: T.fontBody, fontSize: 12, color: T.danger, marginTop: -8 }}>
                    รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร
                  </p>
                )}

                {error && <ErrorBanner>{error}</ErrorBanner>}

                <div style={{ marginTop: 4 }}>
                  <PrimaryBtn loading={loading}>
                    {mode === 'register' ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
                  </PrimaryBtn>
                </div>
              </form>
            </div>

            {/* Dev Tools panel */}
            {devOpen && (
              <div style={{
                marginTop: 12, background: T.surface,
                border: `1px solid ${T.borderNorm}`, borderRadius: T.rMd,
                padding: '16px 20px', animation: 'fadeUp 180ms ease both',
              }}>
                <p style={{ fontFamily: T.fontH, fontSize: 11, fontWeight: 600, color: T.textFaint, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 12 }}>
                  🛠 Developer Quick-fill
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {TEST_ACCOUNTS.map(({ label, email: acc, desc }) => {
                    const active = email === acc
                    return (
                      <button key={label} type="button"
                        onClick={() => { setEmail(acc); setPassword('nexo1234'); setMode('login') }}
                        style={{
                          padding: '10px 12px', borderRadius: T.rMd,
                          border: `1.5px solid ${active ? T.brand : T.borderNorm}`,
                          background: active ? T.brandSoft : 'transparent',
                          cursor: 'pointer', textAlign: 'left',
                          transition: 'all 150ms',
                        }}
                        onMouseEnter={e => { if (!active) { e.currentTarget.style.borderColor = T.brand; e.currentTarget.style.background = T.brandSoft } }}
                        onMouseLeave={e => { if (!active) { e.currentTarget.style.borderColor = T.borderNorm; e.currentTarget.style.background = 'transparent' } }}
                      >
                        <p style={{ fontFamily: T.fontH, fontSize: 13, fontWeight: 600, color: active ? T.brand : T.textBody, marginBottom: 2 }}>
                          {label}
                        </p>
                        <p style={{ fontFamily: T.fontBody, fontSize: 11, color: T.textFaint }}>
                          {desc}
                        </p>
                      </button>
                    )
                  })}
                </div>
                <p style={{ fontFamily: T.fontBody, fontSize: 11, color: T.textFaint, marginTop: 10, paddingTop: 10, borderTop: `1px solid ${T.borderNorm}` }}>
                  รหัสผ่านทุก account: <code style={{ fontFamily: 'monospace', background: '#f3f4f6', padding: '1px 5px', borderRadius: 4 }}>nexo1234</code>
                </p>
              </div>
            )}

            {/* Footer links */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 20, marginTop: 24 }}>
              <a href="mailto:support@mbgthandland.com"
                style={{ fontFamily: T.fontBody, fontSize: 12, color: T.textFaint, textDecoration: 'none', transition: 'color 150ms' }}
                onMouseEnter={e => { (e.target as HTMLElement).style.color = T.textMuted }}
                onMouseLeave={e => { (e.target as HTMLElement).style.color = T.textFaint }}
              >
                ติดต่อฝ่ายสนับสนุน
              </a>
              <span style={{ color: T.borderNorm }}>·</span>
              <a href="#"
                style={{ fontFamily: T.fontBody, fontSize: 12, color: T.textFaint, textDecoration: 'none', transition: 'color 150ms' }}
                onMouseEnter={e => { (e.target as HTMLElement).style.color = T.textMuted }}
                onMouseLeave={e => { (e.target as HTMLElement).style.color = T.textFaint }}
              >
                นโยบายความเป็นส่วนตัว
              </a>
              <span style={{ color: T.borderNorm }}>·</span>
              <span style={{ fontFamily: T.fontBody, fontSize: 12, color: T.textFaint }}>v2.0</span>
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  )
}

/* ═══════════════════════════════════════════════════════
   LAYOUT WRAPPER — injects keyframes + responsive CSS
═══════════════════════════════════════════════════════ */
function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <>
      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        @media (prefers-reduced-motion: reduce) {
          * { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
        }
        @media (max-width: 768px) {
          .login-grid  { grid-template-columns: 1fr !important; }
          .brand-panel { display: none !important; }
          .mobile-logo { display: flex !important; }
        }
        input::placeholder { color: #9CA3AF; }
        input:focus { outline: none; }
      `}</style>
      {children}
    </>
  )
}

/* ═══════════════════════════════════════════════════════
   BRAND MARK
═══════════════════════════════════════════════════════ */
function LogoMark({ brand, size = 36, fontSize = 15 }: { brand: BrandState; size?: number; fontSize?: number }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <div style={{
        width: size, height: size, borderRadius: T.rMd, flexShrink: 0,
        background: T.brand, overflow: 'hidden',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontFamily: T.fontH, fontSize: Math.round(size * 0.42), fontWeight: 700, color: 'white',
      }}>
        {brand.logo
          ? <img src={brand.logo} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          : brand.name[0]?.toUpperCase() || 'P'
        }
      </div>
      <div>
        <p style={{ fontFamily: T.fontH, fontSize, fontWeight: 700, color: T.textH, lineHeight: 1.2 }}>
          {brand.name}
        </p>
        <p style={{ fontFamily: T.fontBody, fontSize: 11, color: T.textFaint, marginTop: 2 }}>
          {brand.tagline}
        </p>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════
   FORM PRIMITIVES
═══════════════════════════════════════════════════════ */
function InputField({
  id, label, type = 'text', value, onChange, placeholder,
  required, minLength, autoComplete, right,
}: {
  id: string; label: string; type?: string; value: string
  onChange: (v: string) => void; placeholder?: string
  required?: boolean; minLength?: number; autoComplete?: string
  right?: React.ReactNode
}) {
  const ref = useRef<HTMLInputElement>(null)

  return (
    <div>
      <label htmlFor={id} style={{
        display: 'block', fontFamily: T.fontH, fontSize: 13, fontWeight: 500,
        color: T.textBody, marginBottom: 7, letterSpacing: '0.01em',
      }}>
        {label}
      </label>
      <div style={{ position: 'relative' }}>
        <input
          ref={ref}
          id={id} type={type} value={value} required={required}
          minLength={minLength} placeholder={placeholder} autoComplete={autoComplete}
          onChange={e => onChange(e.target.value)}
          style={{
            width: '100%', boxSizing: 'border-box',
            fontFamily: T.fontBody, fontSize: 15, color: T.textBody,
            background: T.canvas, border: `1.5px solid ${T.borderNorm}`,
            borderRadius: T.rMd,
            padding: `11px ${right ? '44px' : '14px'} 11px 14px`,
            transition: 'border-color 150ms, box-shadow 150ms',
          }}
          onFocus={e => {
            e.currentTarget.style.borderColor = T.brandFocus.replace('rgba', 'rgb').replace(/,.+\)/, ')')
            e.currentTarget.style.borderColor = T.brand
            e.currentTarget.style.boxShadow   = `0 0 0 3.5px ${T.brandFocus}`
          }}
          onBlur={e => {
            e.currentTarget.style.borderColor = T.borderNorm
            e.currentTarget.style.boxShadow   = 'none'
          }}
        />
        {right && (
          <div style={{
            position: 'absolute', right: 12, top: '50%',
            transform: 'translateY(-50%)',
          }}>
            {right}
          </div>
        )}
      </div>
    </div>
  )
}

function ErrorBanner({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      background: T.dangerSoft, border: `1px solid ${T.dangerBorder}`,
      borderRadius: T.rMd, padding: '12px 14px',
    }}>
      <AlertCircle size={15} strokeWidth={1.75} style={{ color: T.danger, flexShrink: 0, marginTop: 1 }} />
      <span style={{ fontFamily: T.fontBody, fontSize: 13.5, lineHeight: 1.55, color: T.danger }}>
        {children}
      </span>
    </div>
  )
}

function StatusBanner({ type, children }: { type: 'success' | 'error'; children: React.ReactNode }) {
  const isSuccess = type === 'success'
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      background: isSuccess ? T.successSoft : T.dangerSoft,
      border: `1px solid ${isSuccess ? '#6EE7B7' : T.dangerBorder}`,
      borderRadius: T.rMd, padding: '14px 16px',
    }}>
      {isSuccess
        ? <CheckCircle size={16} strokeWidth={1.75} style={{ color: T.success, flexShrink: 0, marginTop: 1 }} />
        : <AlertCircle size={16} strokeWidth={1.75} style={{ color: T.danger, flexShrink: 0, marginTop: 1 }} />
      }
      <span style={{ fontFamily: T.fontBody, fontSize: 14, lineHeight: 1.6, color: isSuccess ? '#065F46' : T.danger }}>
        {children}
      </span>
    </div>
  )
}

function PrimaryBtn({ loading, children, onClick }: {
  loading?: boolean; children: React.ReactNode; onClick?: () => void
}) {
  return (
    <button
      type={onClick ? 'button' : 'submit'}
      onClick={onClick}
      disabled={loading}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        gap: 8, padding: '13px 24px',
        fontFamily: T.fontH, fontSize: 15, fontWeight: 600, color: 'white',
        background: T.brand, border: 'none', borderRadius: T.rMd,
        boxShadow: T.btnShadow, cursor: loading ? 'not-allowed' : 'pointer',
        opacity: loading ? 0.72 : 1,
        transition: 'background 150ms, transform 100ms, opacity 150ms',
      }}
      onMouseEnter={e => { if (!loading) e.currentTarget.style.background = T.brandHover }}
      onMouseLeave={e => { e.currentTarget.style.background = T.brand }}
      onMouseDown={e => { if (!loading) e.currentTarget.style.transform = 'scale(0.985)' }}
      onMouseUp={e => { e.currentTarget.style.transform = 'scale(1)' }}
    >
      {loading ? (
        <>
          <span style={{
            width: 16, height: 16, borderRadius: '50%',
            border: '2px solid rgba(255,255,255,0.35)',
            borderTopColor: 'white',
            animation: 'spin 0.65s linear infinite',
            flexShrink: 0,
          }} />
          <span>กำลังดำเนินการ…</span>
        </>
      ) : children}
    </button>
  )
}

function GhostBtn({
  children, onClick, style: extra = {},
}: {
  children: React.ReactNode; onClick?: () => void; style?: React.CSSProperties
}) {
  return (
    <button type="button" onClick={onClick}
      style={{
        width: '100%', textAlign: 'center', padding: '8px',
        fontFamily: T.fontBody, fontSize: 13.5, color: T.textMuted,
        background: 'none', border: 'none', cursor: 'pointer',
        transition: 'color 150ms',
        ...extra,
      }}
      onMouseEnter={e => { e.currentTarget.style.color = T.textBody }}
      onMouseLeave={e => { e.currentTarget.style.color = T.textMuted }}
    >
      {children}
    </button>
  )
}
