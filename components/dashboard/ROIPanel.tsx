'use client'

interface ROIPanelProps {
  roiData: any[]
  roiSorted: any[]
  topROIContent: any[]
  totalDealRevenue: number
  totalROI: number
}

export function ROIPanel({ roiData, roiSorted, topROIContent, totalDealRevenue, totalROI }: ROIPanelProps) {
  const hasData = roiData.some(r => Number(r.deal_revenue) > 0 || Number(r.total_leads) > 0)

  return (
    <div className="space-y-4">
      {/* Formula note */}
      <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-3.5 text-xs text-[var(--color-text-muted)] space-y-1">
        <p className="font-semibold text-[var(--color-text)] mb-1.5">สูตร (First-touch Attribution)</p>
        <p>💰 ROI = Revenue – ต้นทุนผลิต – ส่วนแบ่งงบ Ads</p>
        <p>📊 Revenue = leads ที่ปิดการขายที่ link มาจาก content นี้</p>
        <p>🎯 ส่วนแบ่งงบ Ads = budget_spent × attribution_pct จาก ad_contents</p>
      </div>

      {/* Summary */}
      {totalDealRevenue > 0 && (
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-[var(--color-success-soft)] rounded-[var(--radius-md)] p-3.5">
            <p className="text-xs text-[var(--color-text-muted)] mb-1">Revenue รวม</p>
            <p className="text-xl font-bold text-[var(--color-success)]">฿{totalDealRevenue.toLocaleString()}</p>
          </div>
          <div className={`rounded-[var(--radius-md)] p-3.5 ${totalROI >= 0 ? 'bg-[var(--color-success-soft)]' : 'bg-[var(--color-danger-soft)]'}`}>
            <p className="text-xs text-[var(--color-text-muted)] mb-1">ROI รวม</p>
            <p className={`text-xl font-bold ${totalROI >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
              {totalROI >= 0 ? '+' : ''}฿{totalROI.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {/* Leaderboard */}
      <div>
        <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">
          {hasData ? 'Content ที่ทำเงินสูงสุด' : 'Content ทั้งหมด (ยังไม่มี lead data)'}
        </p>
        {roiData.length === 0 ? (
          <p className="text-sm text-[var(--color-text-faint)] text-center py-8">
            รัน migration แล้วเพิ่ม Lead เพื่อดูข้อมูล ROI
          </p>
        ) : (
          <div className="space-y-2">
            {(hasData ? topROIContent : roiSorted.slice(0, 8)).map((r, i) => {
              const roi = Number(r.roi || 0)
              const isPositive = roi > 0
              const roiPct = r.roi_pct !== null ? Number(r.roi_pct) : null
              return (
                <div key={r.content_id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                  <div className="flex items-start gap-2.5">
                    {/* Rank */}
                    <span className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold
                      ${i === 0 ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]' : i === 1 ? 'bg-[var(--color-surface)] text-[var(--color-text-muted)]' : i === 2 ? 'bg-[var(--color-orange-soft)] text-[var(--color-orange)]' : 'bg-[var(--color-canvas)] text-[var(--color-text-faint)]'}`}>
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono text-xs text-[var(--color-text-faint)]">{r.product_id}</span>
                        <span className="text-sm font-semibold text-[var(--color-text)] truncate">{r.title}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                        {Number(r.deal_revenue) > 0 && (
                          <span className="text-xs text-[var(--color-success)] font-medium">
                            ฿{Number(r.deal_revenue).toLocaleString()} revenue
                          </span>
                        )}
                        {Number(r.total_leads) > 0 && (
                          <span className="text-xs text-[var(--color-info)]">
                            {r.total_leads} leads ({r.closed_leads} ปิด)
                          </span>
                        )}
                        {Number(r.production_cost) > 0 && (
                          <span className="text-xs text-[var(--color-text-faint)]">
                            ต้นทุน ฿{Number(r.production_cost).toLocaleString()}
                          </span>
                        )}
                      </div>
                    </div>
                    {/* ROI badge */}
                    {Number(r.total_cost) > 0 && (
                      <div className="shrink-0 text-right">
                        <span className={`text-sm font-bold ${isPositive ? 'text-[var(--color-success)]' : roi < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'}`}>
                          {roi < 0 ? `-฿${Math.abs(roi).toLocaleString()}` : roi > 0 ? `+฿${roi.toLocaleString()}` : '฿0'}
                        </span>
                        {roiPct !== null && (
                          <p className={`text-xs font-medium ${isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}`}>
                            {roiPct > 0 ? '+' : ''}{roiPct}%
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
