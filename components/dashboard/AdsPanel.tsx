'use client'

interface AdsPanelProps {
  ads: any[]
  totalBudget: number
  totalSpent: number
}

export function AdsPanel({ ads, totalBudget, totalSpent }: AdsPanelProps) {
  const sorted = [...ads].sort((a, b) => Number(b.budget_spent) - Number(a.budget_spent))

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[var(--color-warning-soft)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">งบทั้งหมด</p>
          <p className="text-xl font-bold text-[var(--color-warning)]">฿{totalBudget.toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">ใช้ไป ฿{totalSpent.toLocaleString()}</p>
        </div>
        <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">คงเหลือ</p>
          <p className="text-xl font-bold text-[var(--color-text)]">฿{(totalBudget - totalSpent).toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{totalBudget > 0 ? Math.round((totalBudget - totalSpent) / totalBudget * 100) : 0}%</p>
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">แต่ละแคมเปญ</p>
        <div className="space-y-2">
          {sorted.map(a => {
            const allocated = Number(a.budget_allocated) || 0
            const spent     = Number(a.budget_spent) || 0
            const spentPct  = allocated > 0 ? Math.round(spent / allocated * 100) : 0
            const over      = spent > allocated
            return (
              <div key={a.id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--color-text)] text-sm truncate block">{a.campaign_name}</span>
                    <span className="text-xs text-[var(--color-text-faint)]">{a.product_id} · {a.month}</span>
                  </div>
                  {over && <span className="shrink-0 text-xs bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-[var(--radius-md)] font-semibold ml-2">เกินงบ</span>}
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)] mb-1.5">
                  <div className={`h-full rounded-full ${over ? 'bg-[var(--color-danger)]' : spentPct >= 80 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-accent-soft)]'}`}
                    style={{ width: `${Math.min(spentPct, 100)}%` }} />
                </div>
                <div className="flex justify-between text-xs text-[var(--color-text-faint)]">
                  <span>ใช้ ฿{spent.toLocaleString()}</span>
                  <span>จัดสรร ฿{allocated.toLocaleString()}</span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
