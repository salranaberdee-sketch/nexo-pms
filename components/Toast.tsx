'use client'

import { useEffect, useState, useCallback } from 'react'

export type ToastType = 'success' | 'error' | 'info'

export interface ToastMessage {
  id: number
  message: string
  type: ToastType
}

// Global toast queue — components call showToast() directly, no context needed.
let _listeners: ((t: ToastMessage) => void)[] = []
let _nextId = 1

export function showToast(message: string, type: ToastType = 'success') {
  const toast: ToastMessage = { id: _nextId++, message, type }
  _listeners.forEach(fn => fn(toast))
}

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const add = useCallback((t: ToastMessage) => {
    setToasts(prev => [...prev, t])
    setTimeout(() => {
      setToasts(prev => prev.filter(x => x.id !== t.id))
    }, 3000)
  }, [])

  useEffect(() => {
    _listeners.push(add)
    return () => { _listeners = _listeners.filter(fn => fn !== add) }
  }, [add])

  if (toasts.length === 0) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map(t => (
        <div
          key={t.id}
          className="flex items-center gap-2.5 px-4 py-3 rounded-xl text-sm font-medium pointer-events-auto"
          style={{
            animation: 'toastIn 0.28s cubic-bezier(0.23,1,0.32,1) both',
            boxShadow: '0 8px 24px oklch(0% 0 0 / 0.12), 0 2px 6px oklch(0% 0 0 / 0.06)',
            background: t.type === 'success'
              ? 'var(--color-success)'
              : t.type === 'error'
              ? 'var(--color-danger)'
              : 'var(--color-surface-raised)',
            color: t.type === 'info' ? 'var(--color-text)' : 'white',
            border: t.type === 'info' ? '1px solid var(--color-border-soft)' : 'none',
          }}
        >
          {t.type === 'success' && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          )}
          {t.type === 'error' && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
          )}
          {t.message}
        </div>
      ))}

      <style>{`
        @keyframes toastIn {
          from { opacity: 0; transform: translateY(8px) scale(0.97); }
          to   { opacity: 1; transform: translateY(0)   scale(1);    }
        }
        @media (prefers-reduced-motion: reduce) {
          @keyframes toastIn {
            from { opacity: 0; }
            to   { opacity: 1; }
          }
        }
      `}</style>
    </div>
  )
}
