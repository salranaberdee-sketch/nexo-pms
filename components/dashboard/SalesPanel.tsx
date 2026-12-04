'use client'

import { salesStatusStyle } from '@/lib/status-styles'

interface SalesPanelProps {
  sales: any[]
  products: any[]
  totalTarget: number
  totalActual: number
  pct: number
  closedLeadsInfo: {
    linkedCount: number
    unlinkedCount: number
    totalLeadRevenue: number
    totalClosed: number
  }
}

export function SalesPanel({ sales, products, totalTarget, totalActual, pct, closedLeadsInfo }: SalesPanelProps) {
  const sorted = [...sales].sort((a, b) => {
    const pa = Number(a.sales_target_amount) || 0
    const pb = Number(b.sales_target_amount) || 0
    return pb - pa
  })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[var(--color-success-soft)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">ยอดขายรวม</p>
          <p className="text-xl font-bold text-[var(--color-success)]">฿{totalActual.toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{pct}% ของเป้า ฿{totalTarget.toLocaleString()}</p>
        </div>
        <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">ยังขาดอยู่</p>
          <p className="text-xl font-bold text-[var(--color-danger)]">฿{Math.max(0, totalTarget - totalActual).toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{sales.length} product</p>
        </div>
      </div>

      {/* Lead-linked revenue summary */}
      {closedLeadsInfo.totalLeadRevenue > 0 && (
        <div className="bg-[var(--color-accent-soft)] rounded-[var(--radius-md)] p-3.5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[var(--color-accent-text)]">มาจาก Leads</p>
            <p className="text-xs text-[var(--color-accent-text)] mt-0.5">{closedLeadsInfo.linkedCount} leads ปิดการขาย</p>
          </div>
          <p className="text-lg font-bold text-[var(--color-accent-text)]">฿{closedLeadsInfo.totalLeadRevenue.toLocaleString()}</p>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">รายละเอียดแต่ละ Product</p>
        <div className="space-y-2">
          {sorted.map(s => {
            const prod = products.find(p => p.product_id === s.product_id)
            const target = Number(s.sales_target_amount) || 0
            const actual = Number(s.actual_sales) || 0
            const rowPct = target > 0 ? Math.round((actual / target) * 100) : 0
            const barColor = rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'
            return (
              <div key={s.product_id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <span className="font-semibold text-[var(--color-text)] text-sm">{prod?.name || s.product_id}</span>
                    <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-md font-medium ${salesStatusStyle[s.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{s.status}</span>
                  </div>
                  <span className="text-xs text-[var(--color-text-faint)] tabular-nums">{rowPct}%</span>
                </div>
                <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--color-surface)] mb-1.5">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(rowPct, 100)}%` }} />
                </div>
                <div className="flex justify-between text-xs text-[var(--color-text-faint)]">
                  <span>จริง ฿{actual.toLocaleString()}</span>
                  <span>เป้า ฿{target.toLocaleString()}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
