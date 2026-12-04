'use client'
/**
 * ProductActionsMenu — "⋯" dropdown สำหรับแต่ละการ์ด/แถว
 * รายการ: แก้ไข / มอบหมาย / ทำซ้ำ / ─── / ลบ (แดง)
 */
import { useEffect, useRef, useState } from 'react'
import { IconPencil, IconTrash, IconCopy } from '@/lib/icons'

interface ProductActionsMenuProps {
  canUpdate: boolean
  canDelete: boolean
  onEdit: () => void
  onAssign: () => void
  onDuplicate: () => void
  onDelete: () => void
}

export function ProductActionsMenu({
  canUpdate,
  canDelete,
  onEdit,
  onAssign,
  onDuplicate,
  onDelete,
}: ProductActionsMenuProps) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  if (!canUpdate && !canDelete) return null

  return (
    <div ref={ref} className="relative" onClick={e => e.stopPropagation()}>
      <button
        type="button"
        aria-label="เมนูเพิ่มเติม"
        onClick={() => setOpen(v => !v)}
        className="size-7 flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-faint)] hover:text-[var(--color-text)] hover:bg-[var(--color-canvas)] opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] transition-[opacity,background-color,color] duration-150 active:scale-[0.90]"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.5" />
          <circle cx="12" cy="12" r="1.5" />
          <circle cx="19" cy="12" r="1.5" />
        </svg>
      </button>

      {open && (
        <div
          className="absolute right-0 top-full mt-1 z-50 w-44 overflow-hidden"
          style={{
            background: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {canUpdate && (
            <>
              <MenuItem
                icon={<IconPencil size={13} />}
                label="แก้ไข"
                onClick={() => { onEdit(); setOpen(false) }}
              />
              <MenuItem
                icon={
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/>
                    <line x1="23" y1="11" x2="17" y2="11"/><line x1="20" y1="8" x2="20" y2="14"/>
                  </svg>
                }
                label="มอบหมาย"
                onClick={() => { onAssign(); setOpen(false) }}
              />
              <MenuItem
                icon={<IconCopy size={13} />}
                label="ทำซ้ำ"
                onClick={() => { onDuplicate(); setOpen(false) }}
              />
            </>
          )}
          {canDelete && (
            <>
              <div className="mx-2 my-1 border-t border-[var(--color-border-soft)]" />
              <MenuItem
                icon={<IconTrash size={13} />}
                label="ลบ"
                onClick={() => { onDelete(); setOpen(false) }}
                danger
              />
            </>
          )}
        </div>
      )}
    </div>
  )
}

function MenuItem({
  icon,
  label,
  onClick,
  danger = false,
}: {
  icon: React.ReactNode
  label: string
  onClick: () => void
  danger?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] font-medium text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--color-accent-ring)] ${
        danger
          ? 'text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)]'
          : 'text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)]'
      }`}
    >
      <span className="shrink-0 opacity-70">{icon}</span>
      {label}
    </button>
  )
}
