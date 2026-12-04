'use client'

import { contentStatusStyle, salesStatusStyle, productStatusStyle } from '@/lib/status-styles'

interface ProductDetailPanelProps {
  product: any | null
  productId: string
  productContents: any[]
  productAds: any[]
  productSales: any | undefined
  TODAY: string
  TODAY_MS: number
}

export function ProductDetailPanel({ product, productId, productContents, productAds, productSales, TODAY, TODAY_MS }: ProductDetailPanelProps) {
  if (!product) return null

  const target = Number(productSales?.sales_target_amount || 0)
  const actual = Number(productSales?.actual_sales || 0)
  const rowPct = target > 0 ? Math.round((actual / target) * 100) : 0
  const STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์', 'โพสต์แล้ว']

  return (
    <div className="space-y-5">
      {/* Product header */}
      <div className="flex items-start gap-3">
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-[var(--color-text)]">{product.name}</span>
            <span className="font-mono text-xs text-[var(--color-text-faint)]">{productId}</span>
            {product.brand && <span className="text-xs bg-[var(--color-surface)] text-[var(--color-text-muted)] px-2 py-0.5 rounded-md">{product.brand}</span>}
          </div>
          {product.status && (
            <span className={`inline-block mt-1.5 text-xs px-2 py-0.5 rounded-md font-medium ${productStatusStyle[product.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{product.status}</span>
          )}
        </div>
      </div>

      {/* Sales */}
      {productSales && (
        <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-4">
          <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-3">ยอดขาย</p>
          <div className="flex items-center justify-between mb-2">
            <span className="text-2xl font-bold text-[var(--color-text)]">฿{actual.toLocaleString()}</span>
            <span className={`text-xs px-2 py-1 rounded-[var(--radius-md)] font-medium ${salesStatusStyle[productSales.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{productSales.status}</span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--color-surface)] mb-1.5">
            <div className={`h-full rounded-full ${rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'}`}
              style={{ width: `${Math.min(rowPct, 100)}%` }} />
          </div>
          <p className="text-xs text-[var(--color-text-faint)]">{rowPct}% ของเป้า ฿{target.toLocaleString()}</p>
        </div>
      )}

      {/* Content pipeline */}
      {productContents.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Content ({productContents.length} ชิ้น)</p>
          <div className="grid grid-cols-2 gap-2 mb-3">
            {STATUSES.filter(s => productContents.some((c: any) => c.status === s)).map(s => (
              <div key={s} className={`rounded-[var(--radius-md)] px-3 py-2 flex items-center justify-between ${contentStatusStyle[s] || 'bg-[var(--color-surface)]'}`}>
                <span className="text-xs font-medium">{s}</span>
                <span className="text-sm font-bold">{productContents.filter((c: any) => c.status === s).length}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5">
            {productContents.slice().sort((a: any, b: any) => a.seq - b.seq).map((c: any) => {
              const overdue = c.deadline && c.deadline < TODAY && c.status !== 'โพสต์แล้ว'
              const daysLate = overdue ? Math.round((TODAY_MS - new Date(c.deadline).getTime()) / 86400000) : 0
              return (
                <div key={c.id} className={`flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] border ${overdue ? 'bg-[var(--color-danger-soft)] border-[var(--color-danger-soft)]' : 'bg-[var(--color-surface-raised)] border-[var(--color-border-soft)]'}`}>
                  <span className="text-xs text-[var(--color-text-faint)] tabular-nums shrink-0 w-5">#{c.seq}</span>
                  <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                  <span className={`text-xs px-1.5 py-0.5 rounded-md shrink-0 ${contentStatusStyle[c.status] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>{c.status}</span>
                  {overdue && <span className="text-xs text-[var(--color-danger)] shrink-0">{daysLate}d</span>}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Ads */}
      {productAds.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Ads ({productAds.length} campaigns)</p>
          <div className="space-y-1.5">
            {productAds.map((a: any) => (
              <div key={a.id} className="flex items-center gap-2 px-3 py-2 bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)]">
                <span className="text-sm text-[var(--color-text)] flex-1 truncate">{a.campaign_name}</span>
                <span className="text-xs text-[var(--color-text-faint)] shrink-0">{a.month}</span>
                <span className="text-xs font-medium text-[var(--color-info)] shrink-0">{Number(a.leads).toLocaleString()} leads</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
