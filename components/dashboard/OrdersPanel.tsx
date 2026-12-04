'use client'

import Link from 'next/link'

interface OrdersPanelProps {
  ordersInfo: {
    todayRevenue: number
    pendingRevenue: number
    todayCount: number
    pendingCount: number
  }
}

export function OrdersPanel({ ordersInfo }: OrdersPanelProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[var(--color-accent-soft)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">รายได้วันนี้</p>
          <p className="text-xl font-bold text-[var(--color-accent-text)]">฿{ordersInfo.todayRevenue.toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{ordersInfo.todayCount} orders</p>
        </div>
        <div className="bg-[var(--color-warning-soft)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">รอรับเงิน</p>
          <p className="text-xl font-bold text-[var(--color-warning)]">฿{ordersInfo.pendingRevenue.toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{ordersInfo.pendingCount} orders</p>
        </div>
      </div>
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-4 text-center">
        <p className="text-sm text-[var(--color-text-muted)] mb-3">ดูรายการขายทั้งหมดได้ที่หน้า Orders</p>
        <Link href="/orders" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)] px-4 py-2 rounded-[var(--radius-md)] transition-colors">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
          </svg>
          ไปหน้า Orders →
        </Link>
      </div>
    </div>
  )
}
