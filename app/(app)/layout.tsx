'use client'

import { useEffect, useState, useRef } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import type { User, AuthChangeEvent, Session } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase'
import Sidebar from '@/components/Sidebar'
import { ProfileProvider, useIsAdmin, type Profile } from '@/lib/profile-context'
import { AppSettingsProvider } from '@/lib/app-settings'
import { ToastContainer } from '@/components/Toast'
import CommandPalette, { openCommandPalette } from '@/components/CommandPalette'
import { Search } from 'lucide-react'
import { openCache } from '@/lib/offline-cache'
import {
  IconDashboard, IconBox, IconFileText, IconBarChart,
  IconTrendingUp, IconCheckSquare, IconUser,
} from '@/lib/icons'

// ── Offline status chip ───────────────────────────────────────────────────────
// A compact, non-blocking indicator that sits in the mobile top-bar when offline.
// It does NOT replace the full offline banner from InstallPrompt (which covers the
// top of the page and is shown/hidden by usePwa). This chip is only visible inside
// the authenticated app layout and is scoped to the top-bar on mobile.
function OfflineChip() {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    setOnline(navigator.onLine)
    const on  = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off) }
  }, [])
  if (online) return null
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded-full shrink-0"
      style={{ background: 'var(--color-warning-soft)', color: 'var(--color-warning)' }}
      aria-label="ออฟไลน์อยู่"
    >
      <span className="size-1.5 rounded-full bg-current opacity-80" />
      ออฟไลน์
    </span>
  )
}

// ─── Page label map ───────────────────────────────────────────────────────────
const PAGE_LABELS: Record<string, string> = {
  '/dashboard':  'Dashboard',
  '/products':   'Products',
  '/contents':   'Content',
  '/my-tasks':   'งานของฉัน',
  '/ads':        'Ads',
  '/leads':      'Leads',
  '/customers':  'ลูกค้า / ผู้ป่วย',
  '/orders':     'Orders',
  '/sales':      'Sales',
  '/report':     'Report',
  '/team':       'ทีม',
  '/settings':   'ตั้งค่า',
  '/backup':     'สำรองข้อมูล',
  '/profile':    'โปรไฟล์',
}

const BOTTOM_TABS = [
  { path: '/dashboard', label: 'หน้าหลัก', Icon: IconDashboard },
  { path: '/contents',  label: 'Content',   Icon: IconFileText },
  { path: '/my-tasks',  label: 'งานของฉัน', Icon: IconCheckSquare },
  { path: '/ads',       label: 'Ads',        Icon: IconBarChart },
  { path: '/profile',   label: 'โปรไฟล์',   Icon: IconUser },
]

function BottomNav({ myTaskCount, pendingCount }: {
  profile: Profile | null
  myTaskCount: number
  pendingCount: number
}) {
  const pathname = usePathname()
  const isAdmin  = useIsAdmin()

  return (
    <nav
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-[var(--color-surface-raised)] border-t border-[var(--color-border)]"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <div className="flex">
        {BOTTOM_TABS.map(({ path, label, Icon }) => {
          const active = pathname === path
          const badge =
            path === '/my-tasks' && myTaskCount > 0 ? myTaskCount :
            path === '/team'     && pendingCount > 0 && isAdmin ? pendingCount : 0

          return (
            <Link
              key={path}
              href={path}
              prefetch={true}
              className={`flex-1 flex flex-col items-center justify-center py-2.5 gap-0.5 relative
                active:scale-[0.90] transition-[transform,color] duration-150
                ${active ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-text-faint)]'}`}
            >
              {/* Active top bar */}
              {active && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-[2px] bg-[var(--color-accent)] rounded-b-full" />
              )}
              <span className="relative">
                <Icon size={20} />
                {badge > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 size-3.5 bg-[var(--color-accent)] text-white text-[8px] font-bold rounded-full flex items-center justify-center tabular-nums">
                    {badge > 9 ? '9+' : badge}
                  </span>
                )}
              </span>
              <span className={`text-[9px] font-semibold leading-none font-ibm tracking-wide ${active ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-text-faint)]'}`}>
                {label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser]       = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [myTaskCount, setMyTaskCount] = useState(0)
  const [pendingCount, setPendingCount] = useState(0)
  const router    = useRouter()
  const pathname  = usePathname()
  const supabase  = createClient()
  const initializing = useRef(false)

  // ── App Badging API: show pending task count on app icon ──────────────────
  // Supported on Chrome/Edge installed PWA on Android & Windows.
  // Silently ignored on unsupported platforms (Safari, Firefox).
  useEffect(() => {
    if (!('setAppBadge' in navigator)) return
    if (myTaskCount > 0) {
      navigator.setAppBadge(myTaskCount).catch(() => {})
    } else {
      navigator.clearAppBadge().catch(() => {})
    }
  }, [myTaskCount])

  async function init(sessionUser: User) {
    if (initializing.current) return
    initializing.current = true
    setUser(sessionUser)


    const { data, error } = await supabase
      .from('profiles')
      .select('id, name, email, role, approval_status, brand_access')
      .eq('id', sessionUser.id)
      .single()

    initializing.current = false

    if (error || !data) { router.replace('/pending'); return }
    if (data.approval_status !== 'approved') { router.replace('/pending'); return }
    setProfile(data as Profile)
    setLoading(false)

    if (data.role === 'admin') {
      supabase.from('profiles').select('id', { count: 'exact', head: true })
        .eq('approval_status', 'pending')
        .then(({ count, error }: { count: number | null; error: { message: string } | null }) => {
          if (!error) setPendingCount(count ?? 0)
        })
    }
    supabase.from('contents').select('id', { count: 'exact', head: true })
      .or(`producer_id.eq.${data.id},approver_id.eq.${data.id},assigned_to_id.eq.${data.id},poster_id.eq.${data.id}`)
      .is('acknowledged_at', null)
      .neq('status', 'โพสต์แล้ว')
      .then(({ count, error }: { count: number | null; error: { message: string } | null }) => {
        if (!error) setMyTaskCount(count ?? 0)
      })
  }

  useEffect(() => {
    async function bootstrap() {
      const { data } = await supabase.auth.getSession()
      const session: Session | null = data.session
      if (!session?.user) { router.replace('/login'); return }
      await init(session.user)
    }
    bootstrap()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event: AuthChangeEvent, session: Session | null) => {
        if (event === 'SIGNED_OUT' || !session?.user) {
          // Clear IDB cache for the previous user before the next login
          if (profile) {
            openCache().then(idb => idb?.clearForUser(profile.id)).catch(() => {})
          }
          // Reset the guard so the next login attempt in this tab can run init()
          initializing.current = false
          router.replace('/login')
          return
        }
        if (event === 'TOKEN_REFRESHED') { initializing.current = false; init(session.user) }
      },
    )
    return () => subscription.unsubscribe()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || !user || !profile) return (
    <div className="min-h-dvh flex items-center justify-center" style={{ backgroundColor: 'var(--color-canvas)' }}>
      <div className="flex items-center gap-1.5">
        {[0, 1, 2].map(i => (
          <span
            key={i}
            className="size-1.5 rounded-full animate-pulse"
            style={{
              backgroundColor: 'var(--color-text-faint)',
              animationDelay: `${i * 150}ms`,
              animationDuration: '900ms',
            }}
          />
        ))}
      </div>
    </div>
  )

  const pageLabel = PAGE_LABELS[pathname] || 'Nexo'

  return (
    <ProfileProvider profile={profile}>
      <AppSettingsProvider>
        {/* ── Mobile top bar ── */}
        <header
          className="md:hidden fixed top-0 left-0 right-0 z-30 h-13 bg-[var(--color-surface-raised)] border-b border-[var(--color-border)] flex items-center px-4 gap-3"
          style={{ paddingTop: 'env(safe-area-inset-top)' }}
        >
          {/* Logo + page title */}
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div
              className="size-7 rounded-[var(--radius-md)] flex items-center justify-center shrink-0 font-bold text-white text-[11px] font-ibm"
              style={{
                backgroundColor: 'var(--color-accent)',
                boxShadow: '0 1px 6px var(--color-accent-ring)',
              }}
            >
              N
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[var(--color-text)] truncate leading-none font-ibm">{pageLabel}</p>
            </div>
          </div>
          {/* Search / command palette */}
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="ค้นหา"
            className="shrink-0 size-8 rounded-full flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] active:scale-[0.92] transition-[transform,background-color] duration-150"
          >
            <Search size={17} />
          </button>
          {/* Profile avatar — tap to go to /profile */}
          <Link href="/profile" className="shrink-0">
            <div className="size-7 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center font-semibold text-[11px] font-ibm border border-[var(--color-border-soft)]">
              {(profile.name?.[0] || user.email?.[0] || '?').toUpperCase()}
            </div>
          </Link>
          <OfflineChip />
        </header>

        <div className="flex h-dvh overflow-hidden bg-[var(--color-canvas)]">
          <Sidebar user={user} profile={profile} onCollapse={setSidebarCollapsed} myTaskCount={myTaskCount} pendingCount={pendingCount} />
          {/* page-enter stagger — content fades up on route change */}
          <main className="flex-1 overflow-y-auto min-w-0 pt-13 pb-16 md:pt-0 md:pb-0 page-enter">
            {children}
          </main>
        </div>

        <BottomNav profile={profile} myTaskCount={myTaskCount} pendingCount={pendingCount} />
        <ToastContainer />
        <CommandPalette />
      </AppSettingsProvider>
    </ProfileProvider>
  )
}
