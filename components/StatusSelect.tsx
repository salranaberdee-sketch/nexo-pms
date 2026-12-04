'use client'

import { useEffect, useRef, useState } from 'react'

// Custom dropdown styled as a colored badge — replaces native <select> so OS
// doesn't render its own dark system popup. Full design-system compliance.
export default function StatusSelect({
  value,
  options,
  styleMap,
  onChange,
  disabled = false,
  labelMap,
  filterFn,
}: {
  value: string
  options: string[]
  styleMap: Record<string, string>
  onChange: (v: string) => void
  disabled?: boolean
  labelMap?: Record<string, string>
  filterFn?: (option: string) => boolean
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const cls = styleMap[value] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'
  const displayLabel = (v: string) => labelMap?.[v] ?? v
  const filteredOptions = filterFn ? options.filter(filterFn) : options

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  if (disabled) {
    return (
      <span className={`inline-block px-2 py-0.5 rounded-[var(--radius-md)] text-xs font-medium whitespace-nowrap ${cls}`}>
        {displayLabel(value)}
      </span>
    )
  }

  return (
    <div ref={ref} className="relative inline-flex">
      {/* Trigger badge */}
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className={`inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-[var(--radius-md)] text-xs font-medium border border-current/20 cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] transition-opacity hover:opacity-80 active:scale-[0.97] ${cls}`}
      >
        {displayLabel(value)}
        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="opacity-60 shrink-0">
          <polyline points={open ? '18 15 12 9 6 15' : '6 9 12 15 18 9'} />
        </svg>
      </button>

      {/* Dropdown panel */}
      {open && (
        <div
          className="absolute left-0 top-full mt-1 z-50 min-w-[120px] overflow-hidden"
          style={{
            background: 'var(--color-surface-raised)',
            border: '1px solid var(--color-border)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {filteredOptions.map(opt => {
            const optCls = styleMap[opt] || 'bg-transparent text-[var(--color-text-muted)]'
            const isSelected = opt === value
            return (
              <button
                key={opt}
                type="button"
                onClick={() => { onChange(opt); setOpen(false) }}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-left cursor-pointer transition-colors hover:bg-[var(--color-border-soft)] focus:outline-none"
              >
                {/* Colored dot representing the status */}
                <span
                  className={`inline-flex items-center px-1.5 py-0.5 rounded-[var(--radius-sm)] text-xs font-medium border border-current/20 leading-none ${optCls}`}
                >
                  {displayLabel(opt)}
                </span>
                {/* Checkmark for selected */}
                {isSelected && (
                  <svg className="ml-auto shrink-0 opacity-70" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
