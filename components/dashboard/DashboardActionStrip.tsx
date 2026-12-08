'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { Insight, InsightSeverity } from '@/lib/insights'

// "ต้องจัดการ" — prioritised, role-aware insights from lib/insights.ts.
// Shows the most urgent items first, folds the rest, and says so plainly
// when there is nothing to do.

const VISIBLE = 4

const SEVERITY: Record<InsightSeverity, { dot: string; text: string; label: string }> = {
  critical: { dot: 'bg-[var(--color-danger)]',  text: 'text-[var(--color-danger)]',  label: 'ด่วน' },
  warning:  { dot: 'bg-[var(--color-warning)]', text: 'text-[var(--color-warning)]', label: 'ควรดู' },
  info:     { dot: 'bg-[var(--color-info)]',    text: 'text-[var(--color-info)]',    label: 'แจ้งให้ทราบ' },
}

function Chevron() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden>
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

export function DashboardActionStrip({ insights }: { insights: Insight[] }) {
  const [expanded, setExpanded] = useState(false)

  if (insights.length === 0) {
    return (
      <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] bg-[var(--color-success-soft)] px-4 py-3">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-[var(--color-success)]" aria-hidden>
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <p className="text-[13px] font-medium text-[var(--color-success)]">
          ไม่มีงานค้างหรือเรื่องที่ต้องจัดการตอนนี้
        </p>
      </div>
    )
  }

  const critical = insights.filter(i => i.severity === 'critical').length
  const shown = expanded ? insights : insights.slice(0, VISIBLE)
  const hidden = insights.length - shown.length

  return (
    <section
      aria-label="สิ่งที่ต้องจัดการ"
      className="overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] shadow-[var(--shadow-sm)]"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[var(--color-border-soft)] px-4 py-2.5">
        <p className="font-ibm text-[11px] font-semibold uppercase tracking-wide text-[var(--color-text-muted)]">
          ต้องจัดการ · {insights.length} เรื่อง
        </p>
        {critical > 0 && (
          <span className="badge bg-[var(--color-danger-soft)] text-[var(--color-danger)]">
            ด่วน {critical}
          </span>
        )}
      </div>

      <ul className="divide-y divide-[var(--color-border-soft)]">
        {shown.map(item => {
          const s = SEVERITY[item.severity]
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                className="group flex items-start gap-3 px-4 py-3 transition-colors hover:bg-[var(--color-canvas)]"
              >
                <span className={`mt-1.5 size-2 shrink-0 rounded-full ${s.dot}`} aria-label={s.label} />
                <div className="min-w-0 flex-1">
                  <p className={`text-[13px] font-medium leading-snug ${item.severity === 'critical' ? s.text : 'text-[var(--color-text)]'}`}>
                    {item.title}
                  </p>
                  {item.detail && (
                    <p className="mt-0.5 truncate text-[12px] text-[var(--color-text-faint)]">{item.detail}</p>
                  )}
                </div>
                <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[12px] font-medium text-[var(--color-accent-text)] opacity-80 transition-opacity group-hover:opacity-100">
                  {item.action}
                  <Chevron />
                </span>
              </Link>
            </li>
          )
        })}
      </ul>

      {(hidden > 0 || expanded) && insights.length > VISIBLE && (
        <button
          type="button"
          onClick={() => setExpanded(v => !v)}
          className="w-full border-t border-[var(--color-border-soft)] px-4 py-2 text-[12px] font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)]"
        >
          {expanded ? 'ย่อ' : `ดูอีก ${hidden} เรื่อง`}
        </button>
      )}
    </section>
  )
}
