'use client'

import { useEffect, useState, useCallback } from 'react'

export type ToastType = 'success' | 'error' | 'info' | 'warning'

export interface ToastAction {
  label: string
  onClick: () => void
}

export interface ToastMessage {
  id:      number
  message: string
  type:    ToastType
  action?: ToastAction
  duration?: number  // ms — default 3200, longer when action present
}

// Global toast queue — components call showToast() directly, no context needed.
let _listeners: ((t: ToastMessage) => void)[] = []
let _nextId = 1

export function showToast(
  message: string,
  type: ToastType = 'success',
  duration?: number,
  action?: ToastAction,
): number {
  const finalDuration = duration ?? (action ? 5000 : 3200)
  const toast: ToastMessage = { id: _nextId++, message, type, action, duration: finalDuration }
  _listeners.forEach(fn => fn(toast))
  return toast.id
}

const TOAST_CONFIG: Record<ToastType, { bg: string; fg: string; border: string; icon: React.ReactNode }> = {
  success: {
    bg: 'var(--color-success)',
    fg: 'white',
    border: 'transparent',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="20 6 9 17 4 12" />
      </svg>
    ),
  },
  error: {
    bg: 'var(--color-danger)',
    fg: 'white',
    border: 'transparent',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    ),
  },
  warning: {
    bg: 'var(--color-warning-soft)',
    fg: 'var(--color-warning)',
    border: 'var(--color-warning-soft)',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
        <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
      </svg>
    ),
  },
  info: {
    bg: 'var(--color-surface-raised)',
    fg: 'var(--color-text)',
    border: 'var(--color-border)',
    icon: (
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10"/>
        <line x1="12" y1="8" x2="12" y2="8"/>
        <line x1="12" y1="12" x2="12" y2="16"/>
      </svg>
    ),
  },
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const add = useCallback((t: ToastMessage) => {
    setToasts(prev => [...prev, t])
    setTimeout(() => {
      setToasts(prev => prev.filter(x => x.id !== t.id))
    }, t.duration ?? 3200)
  }, [])

  useEffect(() => {
    _listeners.push(add)
    return () => { _listeners = _listeners.filter(fn => fn !== add) }
  }, [add])

  function dismiss(id: number) {
    setToasts(prev => prev.filter(x => x.id !== id))
  }

  if (toasts.length === 0) return null

  return (
    <div
      className="fixed bottom-20 right-4 md:bottom-6 md:right-6 z-50 flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
      aria-atomic="false"
    >
      {toasts.map(t => {
        const cfg = TOAST_CONFIG[t.type]
        return (
          <div
            key={t.id}
            role="status"
            className="flex items-center gap-2.5 px-4 py-2.5 text-[13px] font-medium pointer-events-auto max-w-[340px]"
            style={{
              borderRadius: 'var(--radius-lg)',
              animation: 'toastIn 0.24s cubic-bezier(0.23,1,0.32,1) both',
              boxShadow: 'var(--shadow-lg)',
              background: cfg.bg,
              color: cfg.fg,
              border: `1px solid ${cfg.border}`,
            }}
          >
            <span className="shrink-0 opacity-90">{cfg.icon}</span>
            <span className="leading-snug flex-1">{t.message}</span>
            {t.action && (
              <button
                type="button"
                onClick={() => { t.action!.onClick(); dismiss(t.id) }}
                className="shrink-0 ml-1 px-2 py-0.5 text-[12px] font-semibold rounded underline-offset-2 hover:underline opacity-80 hover:opacity-100 transition-opacity focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
                style={{ color: cfg.fg }}
              >
                {t.action.label}
              </button>
            )}
          </div>
        )
      })}
    </div>
  )
}
