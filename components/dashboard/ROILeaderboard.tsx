'use client'

import Link from 'next/link'

interface ROILeaderboardProps {
  roiData: any[]
  roiSorted: any[]
  activePanel: string | null
  onTogglePanel: () => void
}

export function ROILeaderboard({ roiData, roiSorted, activePanel, onTogglePanel }: ROILeaderboardProps) {
  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ประสิทธิภาพ</p>
          <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">ROI ต่อ Content</h2>
        </div>
        <button onClick={onTogglePanel}
          className={`text-xs px-3 py-1.5 rounded-[var(--radius-md)] font-medium transition-[background-color,color] duration-150
            ${activePanel === 'roi' ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-hover)]'}`}>
          {activePanel === 'roi' ? 'ปิด ✕' : 'ดูทั้งหมด →'}
        </button>
      </div>
      {roiData.length === 0 ? (
        <div className="px-5 py-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--color-text-muted)]">ยังไม่มีข้อมูล ROI</p>
          <p className="text-xs text-[var(--color-text-faint)]">เพิ่ม Lead แล้วระบุ Content ที่ทำให้เกิด Lead เพื่อดูประสิทธิภาพ</p>
          <Link href="/leads" className="inline-block mt-1 text-xs text-[var(--color-accent-text)] underline underline-offset-2">ไปหน้า Leads →</Link>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border-soft)] bg-[var(--color-canvas)]">
                  <th className="text-left px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">#</th>
                  <th className="text-left px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">Content</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">Leads</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">รายได้</th>
                  <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">ต้นทุน</th>
                  <th className="text-right px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">ROI</th>
                </tr>
              </thead>
              <tbody>
                {roiSorted.slice(0, 5).map((r, i) => {
                  const roi = Number(r.roi || 0)
                  const roiPct = r.roi_pct !== null ? Number(r.roi_pct) : null
                  const isPositive = roi > 0
                  return (
                    <tr key={r.content_id} className="hover:bg-[var(--color-canvas)]/60 transition-colors last:border-0 border-b border-[var(--color-border-soft)]/60">
                      <td className="px-5 py-3 text-xs text-[var(--color-text-faint)] tabular-nums">{i + 1}</td>
                      <td className="px-4 py-3 max-w-[200px]">
                        <div className="truncate font-medium text-[var(--color-text)]" title={r.title}>{r.title}</div>
                        <div className="text-xs text-[var(--color-text-faint)]">{r.product_id} · {r.type}</div>
                      </td>
                      <td className="px-4 py-3 text-right text-sm tabular-nums text-[var(--color-text-muted)]">
                        {Number(r.total_leads) > 0 ? (
                          <span>{r.closed_leads}<span className="text-[var(--color-text-faint)]">/{r.total_leads}</span></span>
                        ) : <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-sm tabular-nums font-medium text-[var(--color-success)]">
                        {Number(r.deal_revenue) > 0 ? `฿${Number(r.deal_revenue).toLocaleString()}` : <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-sm tabular-nums text-[var(--color-text-muted)]">
                        {Number(r.total_cost) > 0 ? `฿${Number(r.total_cost).toLocaleString()}` : <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">
                        {Number(r.total_cost) > 0 ? (
                          <div>
                            <span className={`text-sm font-bold ${isPositive ? 'text-[var(--color-success)]' : roi < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'}`}>
                              {roi < 0 ? `-฿${Math.abs(roi).toLocaleString()}` : roi > 0 ? `+฿${roi.toLocaleString()}` : '฿0'}
                            </span>
                            {roiPct !== null && (
                              <p className={`text-xs ${isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}`}>
                                {roiPct > 0 ? '+' : ''}{roiPct}%
                              </p>
                            )}
                          </div>
                        ) : <span className="text-[var(--color-text-faint)] text-sm">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile card list */}
          <div className="md:hidden divide-y divide-[var(--color-border-soft)]">
            {roiSorted.slice(0, 5).map((r, i) => {
              const roi = Number(r.roi || 0)
              const roiPct = r.roi_pct !== null ? Number(r.roi_pct) : null
              const isPositive = roi > 0
              return (
                <div key={r.content_id} className="px-4 py-3 flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-[var(--color-surface)] text-[var(--color-text-faint)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[var(--color-text)] truncate">{r.title}</p>
                    <p className="text-xs text-[var(--color-text-faint)]">{r.product_id} · {r.type}</p>
                    <div className="flex items-center gap-3 mt-1.5">
                      {Number(r.total_leads) > 0 && (
                        <span className="text-xs text-[var(--color-text-muted)]">{r.closed_leads}/{r.total_leads} leads</span>
                      )}
                      {Number(r.deal_revenue) > 0 && (
                        <span className="text-xs text-[var(--color-success)] font-medium">฿{Number(r.deal_revenue).toLocaleString()}</span>
                      )}
                    </div>
                  </div>
                  {Number(r.total_cost) > 0 && (
                    <div className="shrink-0 text-right">
                      <span className={`text-sm font-bold ${isPositive ? 'text-[var(--color-success)]' : roi < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'}`}>
                        {roi < 0 ? `-฿${Math.abs(roi).toLocaleString()}` : roi > 0 ? `+฿${roi.toLocaleString()}` : '฿0'}
                      </span>
                      {roiPct !== null && (
                        <p className={`text-xs ${isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}`}>
                          {roiPct > 0 ? '+' : ''}{roiPct}%
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
