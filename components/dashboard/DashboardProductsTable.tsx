'use client'

import React from 'react'
import Link from 'next/link'
import { productStatusStyle } from '@/lib/status-styles'

type PanelType = 'sales' | 'ads' | 'leads' | 'contents' | 'product' | 'roi' | 'orders' | null

interface DashboardProductsTableProps {
  products:          any[]
  salesByProduct:    Map<string, any>
  contentsByProduct: Map<string, any[]>
  adsByProduct:      Map<string, any[]>
  activePanel:       PanelType
  activePanelProduct: string | null
  openPanel:         (type: PanelType, productId?: string) => void
  today:             string
  todayMs:           number
  showAll:           boolean
  onToggleShowAll:   () => void
  search:            string
  onSearchChange:    (v: string) => void
}

export function DashboardProductsTable({
  products, salesByProduct, contentsByProduct, adsByProduct,
  activePanel, activePanelProduct, openPanel,
  today, todayMs, showAll, onToggleShowAll, search, onSearchChange,
}: DashboardProductsTableProps) {
  // ── Build enriched rows ──────────────────────────────────────
  const rows = products.map(p => {
    const s            = salesByProduct.get(p.product_id)
    const c            = contentsByProduct.get(p.product_id) || []
    const adsForProduct = adsByProduct.get(p.product_id) || []
    const target       = Number(s?.sales_target_amount || 0)
    const actual       = Number(s?.actual_sales || 0)
    const rowPct       = target > 0 ? Math.round((actual / target) * 100) : 0
    const adsSpent     = adsForProduct.reduce((sum: number, a: any) => sum + Number(a.budget_spent || 0), 0)
    const overdueContents = c.filter((x: any) => x.status !== 'โพสต์แล้ว' && x.deadline && x.deadline < today)
    const contentDone  = c.filter((x: any) => x.status === 'โพสต์แล้ว').length
    // "เหลือวัน" แสดงเฉพาะสถานะ "เปิดขาย"
    const daysLeft = (p.status === 'เปิดขาย' && s?.period_end)
      ? Math.max(0, Math.round((new Date(s.period_end).getTime() - todayMs) / 86400000))
      : null
    // Warning: สถานะไม่ตรง — ไม่ใช่ "เปิดขาย" แต่มียอดขาย หรือ period_end ผ่านแล้ว
    const statusMismatch = p.status !== 'เปิดขาย' && (
      actual > 0 ||
      (s?.period_end && new Date(s.period_end).getTime() < todayMs)
    )
    const isInactive = actual === 0 && adsSpent === 0 && c.length === 0
    const priority   = overdueContents.length > 0 ? 0 : actual > 0 ? 1 : adsSpent > 0 ? 2 : c.length > 0 ? 3 : 4
    return { p, s, c, target, actual, rowPct, adsSpent, overdueContents, contentDone, daysLeft, statusMismatch, isInactive, priority }
  })

  // ── Filter + sort ────────────────────────────────────────────
  const q          = search.trim().toLowerCase()
  const filtered   = rows.filter(r =>
    !q ||
    r.p.name.toLowerCase().includes(q) ||
    r.p.product_id.toLowerCase().includes(q) ||
    (r.p.brand || '').toLowerCase().includes(q),
  )
  const hiddenCount = filtered.filter(r => r.isInactive).length
  const visible     = showAll ? filtered : filtered.filter(r => !r.isInactive)
  const sorted      = visible.slice().sort((a, b) => a.priority - b.priority || a.p.name.localeCompare(b.p.name, 'th'))

  // ── TH helper ────────────────────────────────────────────────
  const TH = ({ children, right }: { children: React.ReactNode; right?: boolean }) => (
    <th className={`${right ? 'text-right' : 'text-left'} px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm`}>
      {children}
    </th>
  )

  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
      {/* ── Header ── */}
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)]">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">สินค้า</p>
            <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">สถานะทุก Product</h2>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            {/* Search */}
            <div className="relative">
              <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)]" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                value={search}
                onChange={e => onSearchChange(e.target.value)}
                placeholder="ค้นหาสินค้า..."
                className="pl-7 pr-3 py-1.5 text-xs rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-text)] placeholder:text-[var(--color-text-faint)] focus:outline-none focus:border-[var(--color-accent)] w-40"
              />
            </div>
            {hiddenCount > 0 && (
              <button onClick={onToggleShowAll}
                className="text-xs px-3 py-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text)] hover:bg-[var(--color-canvas)] transition-colors whitespace-nowrap">
                {showAll ? 'ซ่อนแถวว่าง' : `แสดงทั้งหมด (+${hiddenCount})`}
              </button>
            )}
            <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">
              {sorted.length} รายการ
            </span>
          </div>
        </div>
      </div>

      {/* ── Empty states ── */}
      {products.length === 0 ? (
        <div className="px-5 py-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--color-text-muted)]">ยังไม่มี Product ในระบบ</p>
          <p className="text-xs text-[var(--color-text-faint)]">เพิ่มสินค้าแรกได้ที่หน้า Products</p>
          <Link href="/products" className="inline-block mt-1 text-xs text-[var(--color-accent-text)] underline underline-offset-2">ไปหน้า Products →</Link>
        </div>
      ) : sorted.length === 0 ? (
        <div className="px-5 py-8 text-center text-sm text-[var(--color-text-faint)]">
          ไม่พบสินค้าที่ตรงกับ &ldquo;{search}&rdquo;
        </div>
      ) : (
        <>
          {/* ── Desktop table — 8 คอลัมน์ ── */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--color-border-soft)] bg-[var(--color-canvas)]">
                  <TH>ชื่อสินค้า</TH>
                  <TH>แบรนด์</TH>
                  <TH>สถานะ</TH>
                  <TH right>ยอดจริง / เป้า</TH>
                  <TH right>งบ Ads</TH>
                  <TH right>เหลือวัน</TH>
                  <TH right>Content</TH>
                  <TH right>เกินกำหนด</TH>
                </tr>
              </thead>
              <tbody>
                {sorted.map(({ p, c, target, actual, rowPct, adsSpent, overdueContents, contentDone, daysLeft, statusMismatch }) => {
                  const barColor = rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'
                  const isActive = activePanel === 'product' && activePanelProduct === p.product_id
                  return (
                    <tr key={p.id}
                      onClick={() => openPanel(isActive ? null : 'product', p.product_id)}
                      className={`border-b border-[var(--color-border-soft)]/60 transition-colors cursor-pointer last:border-0 ${isActive ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-canvas)]'}`}>
                      <td className="px-4 py-3 max-w-[220px]">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-[var(--color-text)] truncate" title={`${p.product_id} · ${p.name}`}>{p.name}</span>
                          {statusMismatch && (
                            <span title="สถานะอาจไม่ตรงกับข้อมูลยอดขาย" className="shrink-0 text-[var(--color-warning)] cursor-help">
                              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                                <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                              </svg>
                            </span>
                          )}
                          {isActive && (
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-[var(--color-accent-text)] shrink-0">
                              <polyline points="9 18 15 12 9 6"/>
                            </svg>
                          )}
                        </div>
                        <div className="text-[11px] text-[var(--color-text-faint)] mt-0.5 font-mono">{p.product_id}</div>
                      </td>
                      <td className="px-4 py-3 text-[13px] text-[var(--color-text-muted)]">
                        {p.brand || <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2 py-0.5 rounded-md text-[11px] font-medium ${productStatusStyle[p.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <div className="w-12 h-1 rounded-full overflow-hidden bg-[var(--color-surface)] shrink-0">
                            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(rowPct, 100)}%` }}/>
                          </div>
                          <div className="text-right tabular-nums">
                            <div className="text-[13px] font-medium text-[var(--color-text)]">฿{actual.toLocaleString()}</div>
                            <div className="text-[11px] text-[var(--color-text-faint)]">/ ฿{target.toLocaleString()}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right text-[13px] tabular-nums text-[var(--color-text-muted)]">
                        {adsSpent > 0 ? `฿${adsSpent.toLocaleString()}` : <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {daysLeft !== null
                          ? <span className={`text-[12px] tabular-nums font-medium ${daysLeft <= 3 ? 'text-[var(--color-danger)]' : daysLeft <= 7 ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]'}`}>{daysLeft} วัน</span>
                          : <span className="text-[var(--color-text-faint)] text-[12px]">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right text-[12px] text-[var(--color-text-faint)] tabular-nums">
                        {contentDone}/{c.length}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {overdueContents.length > 0 ? (
                          <span className="text-[11px] font-semibold text-[var(--color-danger)] bg-[var(--color-danger-soft)] px-2 py-0.5 rounded-md tabular-nums">
                            {overdueContents.length} ชิ้น
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {/* ── Mobile cards ── */}
          <div className="md:hidden divide-y divide-[var(--color-border-soft)]">
            {sorted.map(({ p, c, actual, rowPct, adsSpent, overdueContents, contentDone, daysLeft, statusMismatch }) => {
              const barColor = rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'
              const isActive = activePanel === 'product' && activePanelProduct === p.product_id
              return (
                <button key={p.id} type="button"
                  onClick={() => openPanel(isActive ? null : 'product', p.product_id)}
                  className={`w-full text-left px-4 py-3.5 min-h-[44px] transition-colors ${isActive ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-canvas)]'}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`text-[11px] px-1.5 py-0.5 rounded font-medium ${productStatusStyle[p.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>
                          {p.status}
                        </span>
                        {overdueContents.length > 0 && (
                          <span className="text-[11px] font-semibold text-[var(--color-danger)] bg-[var(--color-danger-soft)] px-1.5 py-0.5 rounded">
                            เกิน {overdueContents.length}
                          </span>
                        )}
                        {statusMismatch && (
                          <span className="text-[11px] text-[var(--color-warning)] bg-[var(--color-warning-soft)] px-1.5 py-0.5 rounded font-medium">
                            ⚠ ตรวจสถานะ
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] font-semibold text-[var(--color-text)] mt-1 truncate">{p.name}</p>
                      <p className="text-[11px] text-[var(--color-text-faint)] font-mono">{p.product_id}{p.brand ? ` · ${p.brand}` : ''}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-semibold text-[var(--color-text)]">฿{actual.toLocaleString()}</p>
                      <p className="text-[11px] text-[var(--color-text-faint)]">{rowPct}%</p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <div className="w-full h-1 rounded-full overflow-hidden bg-[var(--color-surface)]">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(rowPct, 100)}%` }}/>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 mt-1.5 text-[11px] text-[var(--color-text-faint)]">
                    <span>Content {contentDone}/{c.length}</span>
                    {adsSpent > 0 && <span>งบ Ads ฿{adsSpent.toLocaleString()}</span>}
                    {daysLeft !== null && (
                      <span className={daysLeft <= 3 ? 'text-[var(--color-danger)] font-medium' : daysLeft <= 7 ? 'text-[var(--color-warning)] font-medium' : ''}>
                        เหลือ {daysLeft} วัน
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
