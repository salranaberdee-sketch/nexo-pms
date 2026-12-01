'use client'

import { useEffect, useRef } from 'react'

// Shared modal dialog — centered, max-h-[90vh] so it never overflows.
// Trap focus + close on Escape + close on backdrop click.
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
      style={{ backgroundColor: 'oklch(22% 0.012 260 / 0.5)', backdropFilter: 'blur(3px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      {/* Panel — scale-in from 0.96, ease-out */}
      <div
        ref={panelRef}
        className={`relative bg-[var(--color-surface-raised)] sm:rounded-2xl rounded-t-2xl w-full ${width} flex flex-col max-h-[95vh] sm:max-h-[90vh] overscroll-contain`}
        style={{
          boxShadow: '0 24px 64px oklch(0% 0 0 / 0.14), 0 4px 12px oklch(0% 0 0 / 0.08)',
          animation: 'modalIn 0.2s cubic-bezier(0.23,1,0.32,1) both',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-soft)] shrink-0">
          <h2 className="text-base font-semibold text-[var(--color-text)] text-balance">{title}</h2>
          <button
            onClick={onClose}
            className="size-8 flex items-center justify-center rounded-lg text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] active:scale-[0.88] transition-[transform,background-color,color] duration-150"
            aria-label="ปิด"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto overscroll-contain px-5 py-5 flex-1">
          {children}
        </div>
      </div>

      <style>{`
        @keyframes modalIn {
          from { opacity: 0; transform: scale(0.96) translateY(8px); }
          to   { opacity: 1; transform: scale(1)    translateY(0);   }
        }
        @media (max-width: 639px) {
          @keyframes modalIn {
            from { opacity: 0; transform: translateY(16px); }
            to   { opacity: 1; transform: translateY(0);    }
          }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes modalIn {
            from { opacity: 0; }
            to   { opacity: 1; }
          }
        }
      `}</style>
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
      <label className="text-xs font-medium text-[var(--color-text-muted)]">
        {label}{required && <span className="text-[var(--color-danger)] ml-0.5">*</span>}
      </label>
      {children}
      {hint && <p className="text-[11px] text-[var(--color-text-faint)] text-pretty">{hint}</p>}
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
      <p className="text-sm text-[var(--color-text-muted)] leading-relaxed mb-5 text-pretty">{message}</p>
      <div className="flex gap-2 justify-end">
        <button
          onClick={onClose}
          disabled={loading}
          className="px-4 py-2 text-sm text-[var(--color-text-muted)] rounded-xl hover:bg-[var(--color-canvas)] active:scale-[0.96] transition-[transform,background-color] duration-150 disabled:opacity-40"
        >
          ยกเลิก
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className="px-4 py-2 text-sm font-medium bg-[var(--color-danger)] text-white rounded-xl hover:opacity-90 active:scale-[0.96] transition-[transform,opacity] duration-150 disabled:opacity-40"
        >
          {loading ? 'กำลังลบ...' : 'ลบเลย'}
        </button>
      </div>
    </Modal>
  )
}
