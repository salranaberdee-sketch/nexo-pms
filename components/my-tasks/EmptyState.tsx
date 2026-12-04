/**
 * components/my-tasks/EmptyState.tsx
 * Empty state and loading state components.
 */

import React from 'react'

export function LoadingState() {
  return (
    <div className="p-6 space-y-4">
      {[1, 2, 3].map(i => (
        <div
          key={i}
          className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] p-5 space-y-3 animate-pulse"
        >
          <div className="h-4 bg-[var(--color-surface)] rounded w-1/3" />
          <div className="h-12 bg-[var(--color-canvas)] rounded-[var(--radius-md)]" />
          <div className="h-12 bg-[var(--color-canvas)] rounded-[var(--radius-md)]" />
        </div>
      ))}
    </div>
  )
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] p-12 text-center">
      <p className="text-sm text-[var(--color-text-muted)]">{message}</p>
    </div>
  )
}

export function ErrorBanner({
  error,
  onRetry,
}: {
  error: string
  onRetry: () => void
}) {
  return (
    <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
      <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {error}</span>
      <button
        onClick={onRetry}
        className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0 active:scale-[0.96] transition-transform"
      >
        ลองใหม่
      </button>
    </div>
  )
}
