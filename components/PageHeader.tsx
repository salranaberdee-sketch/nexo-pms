'use client'

import React from 'react'

/**
 * PageHeader — consistent page-level heading used across all pages.
 *
 * Usage:
 *   <PageHeader eyebrow="สินค้า" title="Products" action={<button ...>เพิ่ม</button>} />
 *
 * eyebrow: small uppercase label above the title (category / section name)
 * title:   main page h1
 * sub:     optional subtitle / meta line
 * action:  right-side slot — primary button, refresh button, etc.
 */
export default function PageHeader({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow?: string
  title: string
  sub?: React.ReactNode
  action?: React.ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1 select-none">
            {eyebrow}
          </p>
        )}
        <h1 className="text-xl font-semibold text-[var(--color-text)] font-ibm leading-tight">
          {title}
        </h1>
        {sub && (
          <p className="text-xs text-[var(--color-text-faint)] mt-1 leading-relaxed">{sub}</p>
        )}
      </div>
      {action && (
        <div className="shrink-0 flex items-center gap-2 mt-0.5">
          {action}
        </div>
      )}
    </div>
  )
}

/**
 * SectionHeader — card/table section heading (smaller than PageHeader).
 * Used inside cards above tables or list sections.
 *
 * Usage:
 *   <SectionHeader eyebrow="ประสิทธิภาพ" title="ROI ต่อ Content" meta="5 รายการ" action={...} />
 */
export function SectionHeader({
  eyebrow,
  title,
  meta,
  action,
}: {
  eyebrow?: string
  title: string
  meta?: string
  action?: React.ReactNode
}) {
  return (
    <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between gap-3">
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1 select-none">
            {eyebrow}
          </p>
        )}
        <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm leading-tight">{title}</h2>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {meta && (
          <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)] font-ibm">
            {meta}
          </span>
        )}
        {action}
      </div>
    </div>
  )
}
