'use client'

import React, { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase'
import { useIsAdmin, type Profile } from '@/lib/profile-context'
import { useSettings } from '@/lib/app-settings'
import {
  IconDashboard, IconBox, IconFileText, IconBarChart, IconBarChart2,
  IconTrendingUp, IconUserPlus, IconUsers, IconSettings, IconCheckSquare,
  IconLogOut, IconChevronLeft, IconChevronRight, IconUser, IconDatabase, IconShoppingCart, IconActivity,
} from '@/lib/icons'
import { roleStyle } from '@/lib/status-styles'

// ─── Sidebar ──────────────────────────────────────────────────────────────────

export default function Sidebar({
  user, profile, onCollapse,
}: {
  user: User | null
  profile: Profile | null
  onCollapse?: (collapsed: boolean) => void
}) {
  const pathname  = usePathname()
  const supabase  = createClient()
  const isAdmin   = useIsAdmin()
  const { companyName, companyTagline } = useSettings()

  const [collapsed, setCollapsed] = useState(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('sidebar-collapsed') === '1'
  })
  const [pendingCount, setPendingCount] = useState(0)
  const [myTaskCount, setMyTaskCount]   = useState(0)
  const [confirmLogout, setConfirmLogout] = useState(false)

  useEffect(() => {
    onCollapse?.(collapsed)
    if (typeof window !== 'undefined') {
      localStorage.setItem('sidebar-collapsed', collapsed ? '1' : '0')
    }
  }, [collapsed]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isAdmin) return
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('approval_status', 'pending')
      .then(({ count, error }: { count: number | null; error: { message: string } | null }) => {
        if (!error) setPendingCount(count ?? 0)
      })
  }, [isAdmin]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!profile?.id) return
    supabase
      .from('contents')
      .select('id', { count: 'exact', head: true })
      .or(`producer_id.eq.${profile.id},approver_id.eq.${profile.id},assigned_to_id.eq.${profile.id},poster_id.eq.${profile.id}`)
      .is('acknowledged_at', null)
      .neq('status', 'โพสต์แล้ว')
      .then(({ count, error }: { count: number | null; error: { message: string } | null }) => {
        if (!error) setMyTaskCount(count ?? 0)
      })
  }, [profile?.id]) // eslint-disable-line react-hooks/exhaustive-deps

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
        { path: '/customers', label: 'ลูกค้า', Icon: IconActivity },
        { path: '/orders',    label: 'Orders',  Icon: IconShoppingCart },
        { path: '/sales',     label: 'Sales',   Icon: IconTrendingUp },
      ],
    },
    { label: 'รายงาน', items: [{ path: '/report', label: 'Report', Icon: IconBarChart2 }] },
    {
      label: 'จัดการ',
      adminOnly: true,
      items: [
        { path: '/team',     label: 'ทีม',          Icon: IconUsers },
        { path: '/settings', label: 'ตั้งค่า',      Icon: IconSettings },
        { path: '/backup',   label: 'สำรองข้อมูล', Icon: IconDatabase },
      ],
    },
  ]

  const visibleGroups = useMemo(
    () => navGroups.filter(g => !g.adminOnly || isAdmin),
    [isAdmin], // eslint-disable-line react-hooks/exhaustive-deps
  )

  const initials = (profile?.name?.[0] || user?.email?.[0] || '?').toUpperCase()

  function NavContent() {
    return (
      <>
        {/* ── Logo ── */}
        <div className={`border-b border-[var(--color-border-soft)] flex items-center ${
          collapsed ? 'px-3 py-4 justify-center' : 'px-4 py-4 justify-between'
        }`}>
          <Link href="/dashboard" className="flex items-center gap-2.5 min-w-0 group/logo">
            <div className="size-8 rounded-xl bg-[var(--color-accent)] flex items-center justify-center shrink-0 shadow-[0_2px_8px_var(--color-accent-ring)] transition-transform duration-150 group-hover/logo:scale-[1.04] group-active/logo:scale-[0.94]">
              <span className="text-white font-bold text-sm leading-none select-none">N</span>
            </div>
            {!collapsed && (
              <div className="min-w-0 overflow-hidden">
                <p className="font-semibold text-[var(--color-text)] text-sm leading-none whitespace-nowrap">{companyName}</p>
                <p className="text-[11px] text-[var(--color-text-faint)] mt-0.5 truncate">{companyTagline}</p>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              onClick={() => setCollapsed(true)}
              title="ย่อ sidebar"
              className="shrink-0 ml-2 size-6 rounded-lg flex items-center justify-center text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] active:scale-[0.88] transition-[transform,background-color,color] duration-150"
            >
              <IconChevronLeft />
            </button>
          )}
        </div>

        {collapsed && (
          <button
            onClick={() => setCollapsed(false)}
            title="ขยาย sidebar"
            className="mx-auto mt-3 mb-1 w-9 h-7 rounded-lg flex items-center justify-center text-[var(--color-text-faint)] hover:text-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] active:scale-[0.90] transition-[transform,background-color,color] duration-150"
          >
            <IconChevronRight />
          </button>
        )}

        {/* ── Nav ── */}
        <nav className="flex-1 py-2 overflow-y-auto overflow-x-hidden px-2">
          {visibleGroups.map((group, gi) => (
            <div key={gi} className={gi > 0 ? 'mt-1' : ''}>
              {!collapsed && group.label && (
                <p className="px-3 pt-3 pb-1 text-[10px] font-medium tracking-wide text-[var(--color-text-faint)] select-none">
                  {group.label}
                </p>
              )}
              {collapsed && gi > 0 && (
                <div className="my-1.5 mx-1 border-t border-[var(--color-border-soft)]" />
              )}
              <div className="space-y-0.5">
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
                        className={`flex items-center gap-2.5 rounded-xl text-sm font-medium active:scale-[0.97] transition-[transform,background-color,color,box-shadow] duration-150 ${
                          collapsed ? 'px-2.5 py-2.5 justify-center' : 'px-3 py-2.5'
                        } ${
                          active
                            ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] shadow-[var(--shadow-xs)]'
                            : 'text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)]'
                        }`}
                      >
                        <span className="shrink-0 relative">
                          <Icon />
                          {collapsed && badge > 0 && (
                            <span className="absolute -top-1.5 -right-1.5 size-3.5 bg-[var(--color-accent)] text-white text-[8px] font-bold rounded-full flex items-center justify-center tabular-nums">
                              {badge > 9 ? '9+' : badge}
                            </span>
                          )}
                        </span>
                        {!collapsed && (
                          <>
                            <span className="truncate">{label}</span>
                            {badge > 0 && (
                              <span className={`ml-auto text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums ${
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

                      {/* Tooltip — only when collapsed */}
                      {collapsed && (
                        <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 group-hover/nav:opacity-100 transition-opacity duration-100">
                          <div className="bg-[var(--color-text)] text-white text-xs font-medium px-2.5 py-1.5 rounded-lg whitespace-nowrap shadow-[var(--shadow-md)]">
                            {label}
                            {badge > 0 && (
                              <span className="ml-1.5 bg-[var(--color-accent)] text-white text-[9px] font-bold px-1 py-0.5 rounded-full tabular-nums">
                                {badge}
                              </span>
                            )}
                          </div>
                          <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[var(--color-text)]" />
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* ── User ── */}
        <div className="border-t border-[var(--color-border-soft)] py-3 px-2">
          {!collapsed ? (
            <Link
              href="/profile"
              className={`flex items-center gap-2 rounded-xl px-2 py-2 mb-1 active:scale-[0.97] transition-[transform,background-color] duration-150 ${
                pathname === '/profile' ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-canvas)]'
              }`}
            >
              <div className="size-7 rounded-full flex items-center justify-center font-semibold text-xs shrink-0 bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] border border-[var(--color-border)]">
                {initials}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-[var(--color-text)] truncate">{profile?.name || user?.email}</p>
                {profile && (
                  <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-medium ${roleStyle[profile.role] || 'bg-[var(--color-border)] text-[var(--color-text-faint)]'}`}>
                    {profile.role}
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <div className="relative group/profile-tip mb-1 flex justify-center">
              <Link
                href="/profile"
                className={`size-7 rounded-full flex items-center justify-center font-semibold text-xs bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] border border-[var(--color-border)] active:scale-[0.90] transition-transform duration-150 ${
                  pathname === '/profile' ? 'ring-2 ring-[var(--color-accent)] ring-offset-1' : ''
                }`}
              >
                {initials}
              </Link>
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 group-hover/profile-tip:opacity-100 transition-opacity duration-100">
                <div className="bg-[var(--color-text)] text-white text-xs font-medium px-2.5 py-1.5 rounded-lg whitespace-nowrap shadow-[var(--shadow-md)]">
                  {profile?.name || 'โปรไฟล์ของฉัน'}
                </div>
                <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[var(--color-text)]" />
              </div>
            </div>
          )}

          {collapsed ? (
            <div className="relative group/logout">
              <button
                onClick={() => supabase.auth.signOut()}
                className="w-full flex justify-center p-2.5 rounded-xl text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] active:scale-[0.90] transition-[transform,background-color,color] duration-150"
                title="ออกจากระบบ"
              >
                <IconLogOut />
              </button>
              <div className="pointer-events-none absolute left-full top-1/2 -translate-y-1/2 ml-2.5 z-50 opacity-0 group-hover/logout:opacity-100 transition-opacity duration-100">
                <div className="bg-[var(--color-text)] text-white text-xs font-medium px-2.5 py-1.5 rounded-lg whitespace-nowrap shadow-[var(--shadow-md)]">
                  ออกจากระบบ
                </div>
                <div className="absolute right-full top-1/2 -translate-y-1/2 border-4 border-transparent border-r-[var(--color-text)]" />
              </div>
            </div>
          ) : confirmLogout ? (
            <div className="flex items-center gap-1.5 px-3 py-2">
              <span className="text-[11px] text-[var(--color-danger)] flex-1">ออกจากระบบ?</span>
              <button
                onClick={() => supabase.auth.signOut()}
                className="text-[11px] bg-[var(--color-danger)] text-white px-2 py-0.5 rounded-md hover:opacity-90 active:scale-[0.95] transition-[transform,opacity] duration-150 font-medium"
              >
                ยืนยัน
              </button>
              <button
                onClick={() => setConfirmLogout(false)}
                className="text-[11px] text-[var(--color-text-faint)] px-2 py-0.5 rounded-md hover:bg-[var(--color-canvas)] active:scale-[0.95] transition-[transform,background-color] duration-150"
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmLogout(true)}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] active:scale-[0.97] transition-[transform,background-color,color] duration-150"
            >
              <IconLogOut />
              ออกจากระบบ
            </button>
          )}
        </div>
      </>
    )
  }

  return (
    <aside
      className="relative hidden md:flex flex-col h-dvh shrink-0 bg-[var(--color-surface-raised)] border-r border-[var(--color-border-soft)] transition-[width] duration-200"
      style={{ width: collapsed ? '64px' : '208px' }}
    >
      <NavContent />
    </aside>
  )
}
