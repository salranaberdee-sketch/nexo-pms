'use client'

interface LeadsPanelProps {
  ads: any[]
  totalLeads: number
  totalSpent: number
  closedLeadsInfo: {
    linkedCount: number
    unlinkedCount: number
    totalLeadRevenue: number
    totalClosed: number
  }
}

export function LeadsPanel({ ads, totalLeads, totalSpent, closedLeadsInfo }: LeadsPanelProps) {
  const sorted = [...ads].filter(a => Number(a.leads) > 0).sort((a, b) => Number(b.leads) - Number(a.leads))
  const maxLeads = sorted.length ? Number(sorted[0].leads) : 1

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-[var(--color-info-soft)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">Leads รวม (Ads)</p>
          <p className="text-xl font-bold text-[var(--color-info)]">{totalLeads.toLocaleString()}</p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{ads.length} campaigns</p>
        </div>
        <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-4">
          <p className="text-xs text-[var(--color-text-muted)] mb-1">CPL เฉลี่ย</p>
          <p className="text-xl font-bold text-[var(--color-text)]">
            ฿{totalLeads > 0 ? Math.round(totalSpent / totalLeads).toLocaleString() : '—'}
          </p>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5">บาท/lead</p>
        </div>
      </div>

      {/* Leads CRM summary */}
      {closedLeadsInfo.totalClosed > 0 && (
        <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-4 space-y-3">
          <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide">ปิดการขาย (CRM Leads)</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-2xl font-bold text-[var(--color-success)]">{closedLeadsInfo.totalClosed}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">Lead ปิดแล้วทั้งหมด</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-[var(--color-accent-text)]">฿{closedLeadsInfo.totalLeadRevenue.toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">บันทึกใน Sales แล้ว</p>
            </div>
          </div>
          {closedLeadsInfo.unlinkedCount > 0 && (
            <div className="flex items-center gap-2.5 bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[var(--color-warning)] shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <p className="text-xs text-[var(--color-warning)]">
                <span className="font-semibold">{closedLeadsInfo.unlinkedCount} Lead</span> ยังไม่เชื่อมกับ Sales — ไปกดปุ่ม "บันทึกยอดขาย" ที่หน้า Leads
              </p>
            </div>
          )}
        </div>
      )}

      <div>
        <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Leads แต่ละแคมเปญ (Ads)</p>
        {sorted.length === 0 ? (
          <p className="text-sm text-[var(--color-text-faint)] text-center py-6">ยังไม่มีข้อมูล Leads</p>
        ) : (
          <div className="space-y-2">
            {sorted.map(a => (
              <div key={a.id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                <div className="flex items-center justify-between mb-2">
                  <div className="min-w-0">
                    <span className="font-semibold text-[var(--color-text)] text-sm truncate block">{a.campaign_name}</span>
                    <span className="text-xs text-[var(--color-text-faint)]">{a.product_id} · {a.month} · {a.managed_by || '—'}</span>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-[var(--color-info)] ml-3">{Number(a.leads).toLocaleString()}</span>
                </div>
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)]">
                  <div className="h-full rounded-full bg-[var(--color-info)]" style={{ width: `${Math.min(Number(a.leads) / maxLeads * 100, 100)}%` }} />
                </div>
                <div className="flex justify-between text-xs text-[var(--color-text-faint)] mt-1.5">
                  <span>CPL ฿{Number(a.cpl) > 0 ? Math.round(Number(a.cpl)).toLocaleString() : '—'}</span>
                  <span>ROAS {Number(a.roas) > 0 ? `${Number(a.roas).toFixed(2)}×` : '—'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
