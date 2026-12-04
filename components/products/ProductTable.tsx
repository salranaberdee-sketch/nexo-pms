'use client'
/**
 * ProductTable — มุมมองตาราง sticky header
 * คอลัมน์: ชื่อ / Product ID / หมวดหมู่ / สถานะ / ผู้รับผิดชอบ / อัปเดต / ⋯
 */
import StatusSelect from '@/components/StatusSelect'
import { ProductActionsMenu } from './ProductActionsMenu'
import { thCls, tdCls } from '@/lib/cx'
import type { ProfileOption } from '@/lib/types'
import type { Tables } from '@/src/types/database'

type Product = Tables<'products'>

const STATUS_OPTIONS = ['กำลังพัฒนา', 'เตรียมเปิดตัว', 'เปิดขาย', 'หยุดขาย']
const STATUS_STYLE: Record<string, string> = {
  'เปิดขาย':       'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  'เตรียมเปิดตัว': 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'กำลังพัฒนา':   'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  'หยุดขาย':       'bg-[var(--color-border)] text-[var(--color-text-faint)]',
}

interface ProductTableProps {
  products:         Product[]
  profiles:         ProfileOption[]
  canUpdate:        boolean
  canDelete:        boolean
  onEdit:           (p: Product) => void
  onDelete:         (id: number) => void
  onDuplicate:      (p: Product) => void
  onStatusChange:   (id: number, newStatus: string, oldStatus: string) => void
  onAssign:         (p: Product) => void
  onRowClick:       (p: Product) => void
}

export function ProductTable({
  products,
  profiles,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
  onDuplicate,
  onStatusChange,
  onAssign,
  onRowClick,
}: ProductTableProps) {
  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
      <div className="overflow-x-auto">
        <table className="w-full text-sm border-collapse">
          {/* ── Sticky header ── */}
          <thead>
            <tr className="border-b border-[var(--color-border-soft)] bg-[var(--color-canvas)]">
              <th className={thCls + ' pl-5'}>ชื่อสินค้า</th>
              <th className={thCls}>Product ID</th>
              <th className={thCls}>หมวดหมู่</th>
              <th className={thCls}>สถานะ</th>
              <th className={thCls}>ผู้รับผิดชอบ</th>
              <th className={thCls}>อัปเดต</th>
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {products.map(p => {
              const owners = [
                ...(p.owner_id && p.owner ? [{ id: p.owner_id, name: p.owner }] : []),
                ...((p.extra_owner_ids || []) as string[]).map((id, i) => ({
                  id,
                  name: ((p.extra_owners || []) as string[])[i] || id,
                })),
              ]
              const updatedDate = p.updated_at
                ? new Date(p.updated_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })
                : '—'

              return (
                <tr
                  key={p.id}
                  onClick={() => onRowClick(p)}
                  className="group border-b border-[var(--color-border-soft)]/60 last:border-0 hover:bg-[var(--color-canvas)] transition-colors cursor-pointer"
                >
                  {/* ชื่อ */}
                  <td className={tdCls + ' pl-5 max-w-[200px]'}>
                    <span className="font-medium text-[var(--color-text)] line-clamp-1" title={p.name}>
                      {p.name}
                    </span>
                    {p.brand && (
                      <span className="block text-[11px] text-[var(--color-text-faint)] mt-0.5">{p.brand}</span>
                    )}
                  </td>

                  {/* Product ID */}
                  <td className={tdCls}>
                    <span className="font-mono text-[12px] text-[var(--color-text-faint)]">{p.product_id}</span>
                  </td>

                  {/* หมวดหมู่ */}
                  <td className={tdCls}>
                    <span className="text-[var(--color-text-muted)]">
                      {p.business_type || <span className="text-[var(--color-text-faint)]">—</span>}
                    </span>
                  </td>

                  {/* สถานะ */}
                  <td className={tdCls} onClick={e => e.stopPropagation()}>
                    {canUpdate ? (
                      <StatusSelect
                        value={p.status ?? 'กำลังพัฒนา'}
                        options={STATUS_OPTIONS}
                        styleMap={STATUS_STYLE}
                        onChange={v => onStatusChange(p.id, v, p.status ?? 'กำลังพัฒนา')}
                      />
                    ) : (
                      <span className={`badge text-xs font-medium ${STATUS_STYLE[p.status ?? ''] || 'bg-[var(--color-border)] text-[var(--color-text-faint)]'}`}>
                        {p.status}
                      </span>
                    )}
                  </td>

                  {/* ผู้รับผิดชอบ */}
                  <td className={tdCls}>
                    {owners.length === 0 ? (
                      <span className="text-[var(--color-text-faint)] text-[12px] italic">ไม่มี</span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <div className="flex -space-x-1">
                          {owners.slice(0, 3).map(o => (
                            <span
                              key={o.id}
                              title={o.name}
                              className="size-5 rounded-full bg-[var(--color-surface)] border border-[var(--color-surface-raised)] flex items-center justify-center text-[9px] font-semibold text-[var(--color-text-muted)] font-ibm shrink-0"
                            >
                              {o.name[0]?.toUpperCase() || '?'}
                            </span>
                          ))}
                        </div>
                        <span className="text-[12px] text-[var(--color-text-faint)] truncate max-w-[100px]">
                          {owners[0]?.name}{owners.length > 1 ? ` +${owners.length - 1}` : ''}
                        </span>
                      </div>
                    )}
                  </td>

                  {/* อัปเดต */}
                  <td className={tdCls}>
                    <span className="text-[12px] text-[var(--color-text-faint)] whitespace-nowrap">{updatedDate}</span>
                  </td>

                  {/* ⋯ actions */}
                  <td className="px-2 py-3 text-right" onClick={e => e.stopPropagation()}>
                    <ProductActionsMenu
                      canUpdate={canUpdate}
                      canDelete={canDelete}
                      onEdit={() => onEdit(p)}
                      onAssign={() => onAssign(p)}
                      onDuplicate={() => onDuplicate(p)}
                      onDelete={() => onDelete(p.id)}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
