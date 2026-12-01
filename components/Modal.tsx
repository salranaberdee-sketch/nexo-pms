'use client'

import { useEffect, useRef } from 'react'

// Shared modal dialog — centered overlay, max-h[90vh], animates in.
// Trap Escape + close on backdrop click.
export default function Modal({
  open,
  onClose,
  title,
  children,
  width = 'max-w-lg',
}: {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  width?: string
}) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      style={{ backgroundColor: 'oklch(22% 0.012 260 / 0.45)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        ref={panelRef}
        className={`relative bg-[var(--color-surface-raised)] sm:rounded-[var(--radius-xl)] rounded-t-[var(--radius-xl)] w-full ${width} flex flex-col max-h-[95vh] sm:max-h-[90vh] overscroll-contain`}
        style={{
          boxShadow: 'var(--shadow-lg)',
          animation: 'modalIn 0.2s cubic-bezier(0.23,1,0.32,1) both',
        }}
      >
        {/* Header — uses IBM Plex for heading weight */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--color-border-soft)] shrink-0">
          <h2 className="text-[15px] font-semibold text-[var(--color-text)] font-ibm text-balance">{title}</h2>
          <button
            onClick={onClose}
            className="size-7 flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] active:scale-[0.88] transition-[transform,background-color,color] duration-150"
            aria-label="ปิด"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto overscroll-contain px-6 py-5 flex-1">
          {children}
        </div>
      </div>
    </div>
  )
}

// Reusable field label + input wrapper
export function Field({
  label,
  children,
  hint,
  required,
}: {
  label: string
  children: React.ReactNode
  hint?: string
  required?: boolean
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wide font-ibm">
        {label}{required && <span className="text-[var(--color-danger)] ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="text-[11px] text-[var(--color-text-faint)] leading-relaxed">{hint}</p>}
    </div>
  )
}

// Confirm delete / destructive modal
export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  loading,
  title = 'ยืนยันการลบ',
  message,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  loading: boolean
  title?: string
  message: React.ReactNode
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} width="max-w-sm">
      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed mb-6">{message}</p>
      <div className="flex gap-2 justify-end">
        <button
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-canvas)] active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-40"
        >
          ยกเลิก
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium bg-[var(--color-danger)] text-white rounded-[var(--radius-md)] hover:opacity-90 active:scale-[0.96] transition-[transform,opacity] duration-150 disabled:opacity-40"
        >
          {loading ? 'กำลังลบ...' : 'ลบเลย'}
        </button>
      </div>
    </Modal>
  )
}
