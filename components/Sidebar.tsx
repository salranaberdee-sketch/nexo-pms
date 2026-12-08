'use client'

import { openCommandPalette } from '@/components/CommandPalette'
import { Search } from 'lucide-react'
import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { createClient, resetClient } from '@/lib/supabase'
import { useIsAdmin, type Profile } from '@/lib/profile-context'
import { useSettings } from '@/lib/app-settings'
import { showToast } from './Toast'
import { NotificationInbox, useUnreadCount } from './NotificationInbox'
import {
  IconDashboard, IconBox, IconFileText, IconBarChart, IconBarChart2,
  IconTrendingUp, IconUserPlus, IconUsers, IconSettings, IconCheckSquare,
  IconLogOut, IconChevronLeft, IconChevronRight, IconUser, IconDatabase, IconShoppingCart,
} from '@/lib/icons'
import { roleStyle } from '@/lib/status-styles'

// ─────────────────────────────────────────────────────────────
//  CSS Variable Tokens (Design System v2.0)
// ─────────────────────────────────────────────────────────────
const V = {
  // Text colors
  text: 'var(--color-text)',
  textMuted: 'var(--color-text-muted)',
  textFaint: 'var(--color-text-faint)',
  // Surface colors
  canvas: 'var(--color-canvas)',
  surface: 'var(--color-surface)',
  surfaceRaised: 'var(--color-surface-raised)',
  // Border colors
  border: 'var(--color-border)',
  borderSoft: 'var(--color-border-soft)',
  // Accent colors
  accent: 'var(--color-accent)',
  accentSoft: 'var(--color-accent-soft)',
  accentText: 'var(--color-accent-text)',
  // Semantic colors
  danger: 'var(--color-danger)',
  dangerSoft: 'var(--color-danger-soft)',
  warning: 'var(--color-warning)',
  warningSoft: 'var(--color-warning-soft)',
  // Border radius
  radiusSm: 'var(--radius-sm)',
  radiusMd: 'var(--radius-md)',
  radiusLg: 'var(--radius-lg)',
  // Shadows
  shadowMd: 'var(--shadow-md)',
} as const

// ─── Sidebar ──────────────────────────────────────────────────────────────────

export default function Sidebar({
  user, profile, onCollapse, myTaskCount = 0, pendingCount = 0,
}: {
  user: User | null
  profile: Profile | null
  onCollapse?: (collapsed: boolean) => void
  myTaskCount?: number
  pendingCount?: number
}) {
  const pathname  = usePathname()
  const supabase  = createClient()
  const isAdmin   = useIsAdmin()
  const { companyName, companyTagline, companyLogo } = useSettings()
  const unreadCount = useUnreadCount()

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('sidebar-collapsed') === '1'
  })
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [inboxOpen, setInboxOpen] = useState(false)

  useEffect(() => {
    onCollapse?.(collapsed)
    if (typeof window !== 'undefined') {
      localStorage.setItem('sidebar-collapsed', collapsed ? '1' : '0')
    }
  }, [collapsed]) // eslint-disable-line react-hooks/exhaustive-deps
  type NavItem = { path: string; label: string; Icon: React.FC<{ size?: number }> }
  type NavGroup = { label: string | null; adminOnly?: boolean; items: NavItem[] }

  const navGroups: NavGroup[] = [
    { label: null, items: [{ path: '/dashboard', label: 'Dashboard', Icon: IconDashboard }] },
    { label: 'สินค้า', items: [{ path: '/products', label: 'Products', Icon: IconBox }] },
    {
      label: 'Content',
      items: [
        { path: '/contents',  label: 'Content',    Icon: IconFileText },
        { path: '/my-tasks',  label: 'งานของฉัน', Icon: IconCheckSquare },
      ],
    },
    {
      label: 'การตลาด',
      items: [
        { path: '/ads',   label: 'Ads',   Icon: IconBarChart },
        { path: '/leads', label: 'Leads', Icon: IconUserPlus },
      ],
    },
    {
      label: 'ยอดขาย',
      items: [
        { path: '/customers', label: 'ลูกค้า', Icon: IconUser },
        { path: '/orders',    label: 'Orders',  Icon: IconShoppingCart },
        { path: '/sales',     label: 'Sales',   Icon: IconTrendingUp },
      ],
    },
    { label: 'รายงาน', items: [{ path: '/report', label: 'Report', Icon: IconBarChart2 }] },
    {
      label: 'จัดการ',
      adminOnly: true,
      items: [
        { path: '/team',                   label: 'ทีม',              Icon: IconUsers },
        { path: '/notifications-settings', label: 'การแจ้งเตือน',    Icon: IconSettings },
        { path: '/settings',               label: 'ตั้งค่า',          Icon: IconSettings },
        { path: '/backup',                 label: 'สำรองข้อมูล',     Icon: IconDatabase },
      ],
    },
  ]

  const visibleGroups = useMemo(
    () => navGroups.filter(g => !g.adminOnly || isAdmin),
    [isAdmin], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const initials = (profile?.name?.[0] || user?.email?.[0] || '?').toUpperCase()
  // Sign out with error handling — signOut failure means session cookie may persist
  async function handleSignOut() {
    resetClient()
    const { error } = await supabase.auth.signOut()
    if (error) showToast(`ออกจากระบบไม่สำเร็จ: ${error.message}`, 'error')
  }

  function NavContent() {
    return (
      <>
        {/* ── Logo ── */}
        <div className={`flex items-center ${
          collapsed ? 'px-3 pt-4 pb-3 justify-center' : 'px-4 pt-5 pb-4 justify-between'
        }`}>
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 group/logo">
            {/* Logo mark */}
            <div className="size-8 rounded-[var(--radius-md)] bg-[var(--color-accent)] flex items-center justify-center shrink-0 overflow-hidden transition-transform duration-150 group-hover/logo:scale-[1.04] group-active/logo:scale-[0.94]">
              {companyLogo
                ? <img src={companyLogo} alt="logo" className="w-full h-full object-contain" />
                : <span className="text-white font-bold text-sm leading-none select-none font-ibm">N</span>
              }
            </div>
            {!collapsed && (
              <div className="min-w-0 overflow-hidden">
                <p className="font-semibold text-[var(--color-text)] text-[13px] leading-tight whitespace-nowrap font-ibm truncate" title={companyName}>{companyName}</p>
                <p className="text-[10px] text-[var(--color-text-faint)] mt-0.5 truncate leading-none tracking-wide">{companyTagline}</p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <div className="flex items-center gap-1">
              {/* Search / command palette */}
              <button
                type="button"
                onClick={openCommandPalette}
                title="ค้นหา (⌘K)"
                className="shrink-0 size-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--color-text-faint)] hover:text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] active:scale-[0.88] transition-[transform,background-color,color] duration-150"
              >
                <Search size={15} />
              </button>
              {/* Bell icon */}
              <button
                onClick={() => setInboxOpen(true)}
                title="การแจ้งเตือน"
                className="relative shrink-0 size-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--color-text-faint)] hover:text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] active:scale-[0.88] transition-[transform,background-color,color] duration-150"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                  <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                </svg>
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 size-4 rounded-full bg-[var(--color-danger)] text-white text-[9px] font-semibold flex items-center justify-center leading-none">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setCollapsed(true)}
                title="ย่อ sidebar"
                className="shrink-0 size-6 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--color-border)] hover:text-[var(--color-text-faint)] hover:bg-[var(--color-canvas)] active:scale-[0.88] transition-[transform,background-color,color] duration-150"
              >
                <IconChevronLeft />
              </button>
            </div>
          )}
        </div>
        <div className={`mx-4 border-b border-[var(--color-border-soft)] ${collapsed ? 'hidden' : ''}`} />

        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            title="ขยาย sidebar"
            className="mx-auto mt-3 mb-1 w-9 h-7 rounded-[var(--radius-sm)] flex items-center justify-center text-[var(--color-text-faint)] hover:text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] active:scale-[0.90] transition-[transform,background-color,color] duration-150"
          >
            <IconChevronRight />
          </button>
        )}

        {/* ── Nav ── */}
        <nav className="flex-1 py-3 overflow-y-auto overflow-x-hidden px-2">
          {visibleGroups.map((group, gi) => (
            <div key={gi} className={gi > 0 ? 'mt-0.5' : ''}>
              {/* Group label — uppercase, tight tracking */}
              {!collapsed && group.label && (
                <p className="px-2.5 pt-4 pb-1.5 text-[10px] font-semibold tracking-widest text-[var(--color-text-faint)] select-none uppercase font-ibm">
                  {group.label}
                </p>
              )}
              {collapsed && gi > 0 && (
                <div className="my-2 mx-2 border-t border-[var(--color-border-soft)]" />
              )}
              <div className="space-y-px">
                {group.items.map(({ path, label, Icon }) => {
                  const active = pathname === path
                  const badge =
                    path === '/team'     && pendingCount > 0 ? pendingCount :
                    path === '/my-tasks' && myTaskCount  > 0 ? myTaskCount  : 0

                  return (
                    <div key={path} className="relative group/nav">
                      <Link
                        href={path}
                        prefetch={true}
                        className={`flex items-center gap-2.5 rounded-[var(--radius-md)] text-[13px] font-medium active:scale-[0.97] transition-[transform,background-color,color] duration-150 ${
                          collapsed ? 'px-2.5 py-2.5 justify-center' : 'px-2.5 py-2'
                        } ${
                          active
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                            : 'text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        {/* Icon — slightly smaller on active to give badge room */}
                        <span className={`shrink-0 relative transition-[color] duration-150 ${active ? 'text-[var(--color-accent-text)]' : ''}`}>
                          <Icon size={16} />
                          {collapsed && badge > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 size-3.5 bg-[var(--color-accent)] text-white text-[8px] font-semibold rounded-full flex items-center justify-center tabular-nums">
                              {badge > 9 ? '9+' : badge}
                            </span>
                          )}
                        </span>
                        {!collapsed && (
                          <>
                            <span className="truncate flex-1">{label}</span>
                            {badge > 0 && (
                              <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums font-ibm ${
                                path === '/team'
                                  ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                                  : 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                              }`}>
                                {badge}
                              </span>
                            )}
                          </>
                        )}
                      </Link>

                      {/* Tooltip — collapsed mode only */}
                      {collapsed && (
                        <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 group-hover/nav:opacity-100 transition-opacity duration-150">
                          <div
                            className="text-white text-xs font-medium px-2.5 py-1.5 rounded-[var(--radius-sm)] whitespace-nowrap shadow-[var(--shadow-md)]"
                            style={{ backgroundColor: V.text }}
                          >
                            {label}
                            {badge > 0 && (
                              <span
                                className="ml-1.5 text-white text-[9px] font-semibold px-1 py-0.5 rounded-full tabular-nums"
                                style={{ backgroundColor: V.accent }}
                              >
                                {badge > 9 ? '9+' : badge}
                              </span>
                            )}
                          </div>
                          <div
                            className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent"
                            style={{ borderRightColor: V.text }}
                          />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ── User footer ── */}
        <div className="border-t border-[var(--color-border-soft)] py-3 px-2">
          {!collapsed ? (
            <Link
              href="/profile"
              className={`flex items-center gap-2.5 rounded-[var(--radius-md)] px-2.5 py-2 mb-1 active:scale-[0.97] transition-[transform,background-color] duration-150 group/user ${
                pathname === '/profile' ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-canvas)]'
              }`}
            >
              {/* Avatar circle */}
              <div className={`size-7 rounded-full flex items-center justify-center font-semibold text-[11px] shrink-0 font-ibm ${
                pathname === '/profile'
                  ? 'bg-[var(--color-accent)] text-white'
                  : 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
              }`}>
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[var(--color-text)] truncate leading-none">{profile?.name || user?.email}</p>
                {profile && (
                  <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-medium ${roleStyle[profile.role] || 'bg-[var(--color-border)] text-[var(--color-text-faint)]'}`}>
                    {profile.role}
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <div className="relative group/profile-tip mb-1 flex justify-center">
              <Link
                href="/profile"
                className={`size-7 rounded-full flex items-center justify-center font-semibold text-[11px] font-ibm transition-[transform,background-color,color] duration-150 active:scale-[0.90] ${
                  pathname === '/profile'
                    ? 'bg-[var(--color-accent)] text-white ring-2 ring-[var(--color-accent)] ring-offset-1'
                    : 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'
                }`}
              >
                {initials}
              </Link>
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 group-hover/profile-tip:opacity-100 transition-opacity duration-150">
                <div
                  className="text-white text-xs font-medium px-2.5 py-1.5 rounded-[var(--radius-sm)] whitespace-nowrap shadow-[var(--shadow-md)]"
                  style={{ backgroundColor: V.text }}
                >
                  {profile?.name || 'โปรไฟล์ของฉัน'}
                </div>
                <div
                  className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent"
                  style={{ borderRightColor: V.text }}
                />
              </div>
            </div>
          )}

          {/* Logout */}
          {collapsed ? (
            <div className="relative group/logout">
              <button
                onClick={() => { handleSignOut() }}
                className="w-full flex justify-center p-2 rounded-[var(--radius-md)] text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] active:scale-[0.90] transition-[transform,background-color,color] duration-150"
                title="ออกจากระบบ"
              >
                <IconLogOut size={15} />
              </button>
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 group-hover/logout:opacity-100 transition-opacity duration-150">
                <div
                  className="text-white text-xs font-medium px-2.5 py-1.5 rounded-[var(--radius-sm)] whitespace-nowrap shadow-[var(--shadow-md)]"
                  style={{ backgroundColor: V.text }}
                >
                  ออกจากระบบ
                </div>
                <div
                  className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent"
                  style={{ borderRightColor: V.text }}
                />
              </div>
            </div>
          ) : confirmLogout ? (
            <div className="flex items-center gap-1.5 px-2.5 py-2 rounded-[var(--radius-md)] bg-[var(--color-danger-soft)]">
              <span className="text-[11px] text-[var(--color-danger)] flex-1 font-medium">ยืนยันออกจากระบบ?</span>
              <button
                onClick={() => { handleSignOut() }}
                className="text-[11px] bg-[var(--color-danger)] text-white px-2 py-0.5 rounded-[var(--radius-sm)] hover:opacity-90 active:scale-[0.95] transition-[transform,opacity] duration-150 font-medium"
              >
                ยืนยัน
              </button>
              <button
                onClick={() => setConfirmLogout(false)}
                className="text-[11px] text-[var(--color-danger)] px-2 py-0.5 rounded-[var(--radius-sm)] hover:bg-[var(--color-danger-soft)] active:scale-[0.95] transition-[transform,background-color] duration-150"
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmLogout(true)}
              className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[var(--radius-md)] text-[13px] text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] active:scale-[0.97] transition-[transform,background-color,color] duration-150"
            >
              <IconLogOut size={14} />
              ออกจากระบบ
            </button>
          )}
        </div>
      </>
    )
  }

  return (
    <>
      <aside
        className="relative hidden md:flex flex-col h-dvh shrink-0 bg-[var(--color-surface-raised)] border-r border-[var(--color-border)] transition-[width] duration-200 ease-[var(--ease-out)]"
        style={{ width: collapsed ? '60px' : '212px' }}
      >
        <NavContent />
      </aside>
      {inboxOpen && <NotificationInbox onClose={() => setInboxOpen(false)} />}
    </>
  )
}
