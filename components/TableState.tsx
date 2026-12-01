'use client'

// Shared loading skeleton + empty state for data tables.
// Uses shimmer animation (defined in globals.css) instead of plain pulse.

export function TableSkeleton({ cols, rows = 7 }: { cols: number; rows?: number }) {
  return (
    <>
      {[...Array(rows)].map((_, r) => (
        <tr key={r} className="border-b border-[var(--color-border-soft)]/60 last:border-0">
          {[...Array(cols)].map((_, c) => (
            <td key={c} className="px-4 py-3.5">
              <div
                className="h-[14px] skeleton rounded"
                style={{
                  width: `${45 + ((r * 3 + c * 7) % 5) * 10}%`,
                  animationDelay: `${(r + c) * 30}ms`,
                }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

/** Empty state inside a <table> — spans all columns */
export function EmptyState({ message = 'ยังไม่มีข้อมูล' }: { message?: string }) {
  return (
    <tr>
      <td colSpan={100} className="px-4 py-20 text-center">
        <EmptyStateContent message={message} />
      </td>
    </tr>
  )
}

/** Standalone empty state — use this outside of <table> contexts */
export function EmptyStateBlock({ message = 'ยังไม่มีข้อมูล' }: { message?: string }) {
  return (
    <div className="px-4 py-16 text-center">
      <EmptyStateContent message={message} />
    </div>
  )
}

function EmptyStateContent({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center gap-3">
      {/* Empty folder icon */}
      <div className="size-12 rounded-[var(--radius-lg)] bg-[var(--color-border-soft)] flex items-center justify-center">
        <svg
          width="22" height="22" viewBox="0 0 24 24" fill="none"
          stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
          className="text-[var(--color-text-faint)]"
        >
          <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-6l-2-2H5a2 2 0 0 0-2 2z" />
        </svg>
      </div>
      <p className="text-[13px] text-[var(--color-text-faint)] font-medium">{message}</p>
    </div>
  )
}

/** Skeleton for mobile card lists */
export function CardSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <>
      {[...Array(rows)].map((_, r) => (
        <div key={r} className="p-4 border-b border-[var(--color-border-soft)]/60 last:border-0">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1 space-y-2.5">
              <div className="h-[14px] skeleton rounded" style={{ width: '62%', animationDelay: `${r * 40}ms` }} />
              <div className="h-[12px] skeleton rounded" style={{ width: '42%', animationDelay: `${r * 40 + 20}ms` }} />
              <div className="h-[12px] skeleton rounded" style={{ width: '30%', animationDelay: `${r * 40 + 40}ms` }} />
            </div>
            <div className="h-6 w-16 skeleton rounded-[var(--radius-sm)] shrink-0" style={{ animationDelay: `${r * 40}ms` }} />
          </div>
        </div>
      ))}
    </>
  )
}

/**
 * @deprecated Import `todayStr` from `@/lib/utils` instead.
 */
export { todayStr } from '@/lib/utils'
