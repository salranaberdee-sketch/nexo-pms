'use client'

import React from 'react'
import Link from 'next/link'

interface ActionItem {
  key:    string
  icon:   React.ReactNode
  text:   string
  sub:    string
  href:   string
  urgent: boolean
}

interface DashboardActionStripProps {
  contents:        any[]
  myContents:      any[]
  closedLeadsInfo: { unlinkedCount: number; totalClosed: number }
  today:           string
  todayMs:         number
}

export function DashboardActionStrip({
  contents, myContents, closedLeadsInfo, today,
}: DashboardActionStripProps) {
  // Content เกิน deadline (ทั้งระบบ)
  const overdueAll = contents.filter(
    c => c.status !== 'โพสต์แล้ว' && c.deadline && c.deadline < today,
  )
  // งานของฉันที่เกินกำหนด
  const overdueMyTasks = myContents.filter(
    c => c.status !== 'โพสต์แล้ว' && c.deadline && c.deadline < today,
  )
  const unlinkedLeads = closedLeadsInfo.unlinkedCount

  const items: ActionItem[] = []

  if (overdueMyTasks.length > 0) {
    items.push({
      key: 'my-overdue',
      icon: (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
        </svg>
      ),
      text: `งานของฉัน ${overdueMyTasks.length} ชิ้นเกินกำหนดแล้ว`,
      sub:  overdueMyTasks.slice(0, 2).map((c: any) => c.title).join(', ') + (overdueMyTasks.length > 2 ? ` +${overdueMyTasks.length - 2}` : ''),
      href: '/my-tasks',
      urgent: true,
    })
  }

  if (overdueAll.length > overdueMyTasks.length) {
    const other = overdueAll.length - overdueMyTasks.length
    items.push({
      key: 'team-overdue',
      icon: (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
          <path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
        </svg>
      ),
      text:   `Content ทีมอีก ${other} ชิ้นเกินกำหนด`,
      sub:    'ตรวจสอบที่หน้า Content',
      href:   '/contents',
      urgent: false,
    })
  }

  if (unlinkedLeads > 0) {
    items.push({
      key: 'unlinked-leads',
      icon: (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>
        </svg>
      ),
      text:   `${unlinkedLeads} Leads ปิดการขายแต่ยังไม่บันทึกยอด`,
      sub:    'กดปุ่ม "บันทึกยอดขาย" ที่หน้า Leads',
      href:   '/leads',
      urgent: false,
    })
  }

  if (items.length === 0) return null

  return (
    <div className="rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden">
      {/* Header */}
      <div className="px-4 py-2.5 bg-[var(--color-warning-soft)] border-b border-[var(--color-border-soft)] flex items-center gap-2">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-warning)] shrink-0">
          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
          <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
        </svg>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-warning)] font-ibm">
          ต้องจัดการ — {items.length} รายการ
        </p>
      </div>

      {/* Items */}
      <div className="divide-y divide-[var(--color-border-soft)] bg-[var(--color-surface-raised)]">
        {items.map(item => (
          <Link
            key={item.key}
            href={item.href}
            className="flex items-start gap-3 px-4 py-3 hover:bg-[var(--color-canvas)] transition-colors group"
          >
            <span className={`mt-0.5 shrink-0 ${item.urgent ? 'text-[var(--color-danger)]' : 'text-[var(--color-warning)]'}`}>
              {item.icon}
            </span>
            <div className="flex-1 min-w-0">
              <p className={`text-[13px] font-medium leading-tight ${item.urgent ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'}`}>
                {item.text}
              </p>
              <p className="text-[12px] text-[var(--color-text-faint)] mt-0.5 truncate">{item.sub}</p>
            </div>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-[var(--color-text-faint)] shrink-0 mt-1 group-hover:text-[var(--color-text-muted)] transition-colors">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          </Link>
        ))}
      </div>
    </div>
  )
}
