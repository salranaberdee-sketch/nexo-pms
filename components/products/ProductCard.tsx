'use client'
/**
 * ProductCard — การ์ดสินค้า minimal 4-row design
 *
 * Row 1: icon (product type) + ชื่อสินค้า + ⋯ menu
 * Row 2: Product ID (คลิกคัดลอก, copy icon hover-only)
 * Row 3: ข้อมูลรอง 1 บรรทัด (notes หรือ brand · product_type)
 * Row 4: badge สถานะ (คลิกเปลี่ยน) + avatar stack ผู้รับผิดชอบ
 *
 * - ไม่มี action buttons มองเห็นตลอดเวลา (ซ่อนใน ⋯)
 * - ความสูงเท่ากันทุกใบ (flex-col h-full)
 * - สีเฉพาะที่ badge สถานะ ส่วนอื่นใช้ neutral
 */
import { useRef, useState } from 'react'
import StatusSelect from '@/components/StatusSelect'
import { ProductActionsMenu } from './ProductActionsMenu'
import { AssigneePopover } from './AssigneePopover'
import { getProductTypeIcon } from './productTypeIcons'
import { showToast } from '@/components/Toast'
import { IconCopy } from '@/lib/icons'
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

interface ProductCardProps {
  product: Product
  profiles: ProfileOption[]
  canUpdate: boolean
  canDelete: boolean
  onEdit: (p: Product) => void
  onDelete: (id: number) => void
  onDuplicate: (p: Product) => void
  onStatusChange: (id: number, newStatus: string, oldStatus: string) => void
  onAssignSave: (id: number, primaryId: string, primaryName: string, extraIds: string[], extraNames: string[]) => void
  onClick: (p: Product) => void
}

export function ProductCard({
  product: p,
  profiles,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
  onDuplicate,
  onStatusChange,
  onAssignSave,
  onClick,
}: ProductCardProps) {
  const [assignOpen, setAssignOpen] = useState(false)
  const [idCopied, setIdCopied] = useState(false)
  const avatarBtnRef = useRef<HTMLButtonElement>(null)

  // Build owners list for display
  const owners = [
    ...(p.owner_id && p.owner ? [{ id: p.owner_id, name: p.owner }] : []),
    ...((p.extra_owner_ids || []) as string[]).map((id, i) => ({
      id,
      name: ((p.extra_owners || []) as string[])[i] || id,
    })),
  ]

  // Row 3 text — prefer notes, fallback to brand · product_type
  const subText = p.notes?.trim()
    || [p.brand, p.product_type].filter(Boolean).join(' · ')
    || null

  // Type icon
  const TypeIcon = getProductTypeIcon(p.product_type || p.business_type)

  function copyId(e: React.MouseEvent) {
    e.stopPropagation()
    navigator.clipboard.writeText(p.product_id).then(() => {
      setIdCopied(true)
      showToast(`คัดลอก ${p.product_id} แล้ว`)
      setTimeout(() => setIdCopied(false), 2000)
    })
  }

  function handleStatusChange(newStatus: string) {
    onStatusChange(p.id, newStatus, p.status ?? 'กำลังพัฒนา')
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`ดูรายละเอียด ${p.name}`}
      onClick={() => onClick(p)}
      onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick(p) } }}
      className="group relative bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] p-5 flex flex-col gap-3 h-full cursor-pointer hover:border-[var(--color-accent-ring)] hover:shadow-[var(--shadow-sm)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] transition-[border-color,box-shadow] duration-150"
    >
      {/* ── Row 1: icon + ชื่อ + ⋯ ── */}
      <div className="flex items-start gap-3">
        {/* Type icon — neutral bg */}
        <div
          className="size-9 rounded-[var(--radius-md)] bg-[var(--color-canvas)] border border-[var(--color-border-soft)] flex items-center justify-center shrink-0 text-[var(--color-text-faint)]"
          aria-hidden="true"
        >
          <TypeIcon size={16} strokeWidth={1.75} />
        </div>

        {/* Name */}
        <div className="flex-1 min-w-0 pt-0.5">
          <h3
            className="text-[15px] font-semibold text-[var(--color-text)] leading-snug line-clamp-2"
            title={p.name}
          >
            {p.name}
          </h3>
        </div>

        {/* ⋯ actions menu */}
        <div className="shrink-0 -mt-0.5 -mr-1 relative">
          <ProductActionsMenu
            canUpdate={canUpdate}
            canDelete={canDelete}
            onEdit={() => onEdit(p)}
            onAssign={() => setAssignOpen(true)}
            onDuplicate={() => onDuplicate(p)}
            onDelete={() => onDelete(p.id)}
          />
        </div>
      </div>

      {/* ── Row 2: Product ID (copy on click) ── */}
      <button
        type="button"
        onClick={copyId}
        title="คัดลอก Product ID"
        className="flex items-center gap-1.5 w-fit font-mono text-[12px] text-[var(--color-text-faint)] hover:text-[var(--color-accent)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] rounded"
        aria-label={`คัดลอก ${p.product_id}`}
      >
        <span>{p.product_id}</span>
        <span className={`transition-opacity duration-150 ${idCopied ? 'opacity-100 text-[var(--color-success)]' : 'opacity-0 [@media(hover:hover)]:group-hover:opacity-60 [@media(not_(hover:hover))]:opacity-40'}`}>
          {idCopied
            ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
            : <IconCopy size={11} />
          }
        </span>
      </button>

      {/* ── Row 3: ข้อมูลรอง ── */}
      {subText ? (
        <p
          className="text-[13px] text-[var(--color-text-muted)] leading-snug line-clamp-1 -mt-1"
          title={subText}
          style={{ minHeight: '1.25rem' }}
        >
          {subText}
        </p>
      ) : (
        <div style={{ minHeight: '1.25rem' }} />
      )}

      {/* ── Row 4 (footer): badge + avatars ── */}
      <div className="flex items-center justify-between gap-2 mt-auto pt-3 border-t border-[var(--color-border-soft)]">
        {/* Status badge — คลิกเปลี่ยนได้ */}
        <div onClick={e => e.stopPropagation()}>
          {canUpdate ? (
            <StatusSelect
              value={p.status ?? 'กำลังพัฒนา'}
              options={STATUS_OPTIONS}
              styleMap={STATUS_STYLE}
              onChange={handleStatusChange}
            />
          ) : (
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-[var(--radius-sm)] text-xs font-medium ${STATUS_STYLE[p.status ?? ''] || 'bg-[var(--color-border)] text-[var(--color-text-faint)]'}`}
            >
              {p.status}
            </span>
          )}
        </div>

        {/* Avatar stack + assign popover */}
        <div className="relative" onClick={e => e.stopPropagation()}>
          <button
            ref={avatarBtnRef}
            type="button"
            aria-label="ผู้รับผิดชอบ"
            onClick={() => { if (canUpdate) setAssignOpen(v => !v) }}
            className={`flex items-center ${canUpdate ? 'cursor-pointer hover:opacity-80' : 'cursor-default'} focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] rounded`}
          >
            {owners.length === 0 ? (
              <span className="text-[12px] text-[var(--color-text-faint)] italic">ไม่มี</span>
            ) : (
              <div className="flex -space-x-1.5">
                {owners.slice(0, 3).map(o => (
                  <span
                    key={o.id}
                    title={o.name}
                    className="size-6 rounded-full bg-[var(--color-surface)] border-2 border-[var(--color-surface-raised)] flex items-center justify-center text-[10px] font-semibold text-[var(--color-text-muted)] font-ibm shrink-0"
                  >
                    {o.name[0]?.toUpperCase() || '?'}
                  </span>
                ))}
                {owners.length > 3 && (
                  <span className="size-6 rounded-full bg-[var(--color-canvas)] border-2 border-[var(--color-surface-raised)] flex items-center justify-center text-[9px] font-medium text-[var(--color-text-faint)] shrink-0">
                    +{owners.length - 3}
                  </span>
                )}
              </div>
            )}
          </button>

          <AssigneePopover
            open={assignOpen}
            onClose={() => setAssignOpen(false)}
            primaryId={p.owner_id || ''}
            primaryName={p.owner || ''}
            extraIds={(p.extra_owner_ids || []) as string[]}
            extraNames={(p.extra_owners || []) as string[]}
            profiles={profiles}
            onSave={(pid, pname, eids, enames) => {
              onAssignSave(p.id, pid, pname, eids, enames)
              setAssignOpen(false)
            }}
          />
        </div>
      </div>
    </div>
  )
}
