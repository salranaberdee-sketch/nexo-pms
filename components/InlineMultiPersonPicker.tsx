'use client'

/**
 * InlineMultiPersonPicker — multi-select assignee chip for table rows.
 *
 * Idle:  shows all selected as stacked avatars + count
 * Click: dropdown stays open, tick/untick each person freely
 * Close: click outside or press Esc
 *
 * Does NOT close on selection — allows ticking multiple people.
 */

import { useState, useRef } from 'react'
import type { ProfileOption } from '@/lib/types'
import { useClickOutside } from '@/lib/hooks'

export default function InlineMultiPersonPicker({
  selectedIds,
  selectedNames,
  profiles,
  onChange,
  disabled = false,
  placeholder = 'มอบหมาย',
  primaryId = '',       // primary assignee id — shown but not removable here
  primaryName = '',
}: {
  selectedIds: string[]
  selectedNames: string[]
  profiles: ProfileOption[]
  onChange: (ids: string[], names: string[]) => void
  disabled?: boolean
  placeholder?: string
  primaryId?: string
  primaryName?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useClickOutside(ref, () => setOpen(false), open)

  // All currently selected (extra only, primary handled separately)
  const isSelected = (id: string) => selectedIds.includes(id)

  function toggle(p: ProfileOption) {
    if (isSelected(p.id)) {
      // Remove
      const idx = selectedIds.indexOf(p.id)
      onChange(
        selectedIds.filter((_, i) => i !== idx),
        selectedNames.filter((_, i) => i !== idx),
      )
    } else {
      // Add
      onChange([...selectedIds, p.id], [...selectedNames, p.name])
    }
  }

  // Build display: primary + extras
  const allNames = [
    ...(primaryName ? [primaryName] : []),
    ...selectedNames,
  ]
  const allIds = [
    ...(primaryId ? [primaryId] : []),
    ...selectedIds,
  ]
  const total = allNames.length

  // ── Read-only ──────────────────────────────────────────────
  if (disabled) {
    if (total === 0) return <span className="text-[var(--color-border)] text-sm">—</span>
    return (
      <div className="flex flex-wrap gap-1">
        {allNames.map((name, i) => (
          <span key={allIds[i] || i}
            className="inline-flex items-center gap-1 text-xs bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] px-2 py-0.5 rounded-md font-medium">
            <span className="w-4 h-4 rounded-full bg-[var(--color-accent-soft)]/70 text-[var(--color-accent-text)] flex items-center justify-center text-[9px] font-semibold shrink-0">
              {name[0]?.toUpperCase()}
            </span>
            {name}
          </span>
        ))}
      </div>
    )
  }

  // ── Interactive ────────────────────────────────────────────
  return (
    <div ref={ref} className="relative">
      {/* Trigger chip */}
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-1.5 py-1 -mx-1.5 -my-1
          hover:bg-[var(--color-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)]
          transition-[background-color,transform] active:scale-[0.96] group"
      >
        {total === 0 ? (
          <>
            <span className="w-6 h-6 rounded-full bg-[var(--color-surface)] text-[var(--color-text-faint)] flex items-center justify-center shrink-0">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
              </svg>
            </span>
            <span className="text-sm text-[var(--color-text-faint)] group-hover:text-[var(--color-text-muted)]">{placeholder}</span>
          </>
        ) : (
          <>
            {/* Stacked avatars — max 3 */}
            <div className="flex -space-x-1.5">
              {allNames.slice(0, 3).map((name, i) => (
                <span key={allIds[i] || i}
                  className="w-6 h-6 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center text-xs font-bold shrink-0 border-2 border-[var(--color-surface-raised)]">
                  {name[0]?.toUpperCase()}
                </span>
              ))}
            </div>
            {total === 1 ? (
              <span className="text-sm text-[var(--color-text)] group-hover:text-[var(--color-text)] truncate max-w-[80px]">
                {allNames[0]}
              </span>
            ) : (
              <span className="text-sm text-[var(--color-text)] group-hover:text-[var(--color-text)]">
                {allNames[0]}{total > 1 && <span className="text-[var(--color-text-faint)] text-xs ml-1">+{total - 1}</span>}
              </span>
            )}
          </>
        )}
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
          className={`shrink-0 text-[var(--color-text-faint)] opacity-0 group-hover:opacity-100 transition-all ${open ? 'rotate-180' : ''}`}>
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {/* Dropdown — stays open while ticking */}
      {open && (
        <div className="absolute z-50 top-full mt-1 left-0 w-56 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-md)] shadow-[var(--shadow-md)] py-1 overflow-hidden">

          {/* Header */}
          <div className="px-3 py-2 border-b border-[var(--color-border-soft)] flex items-center justify-between">
            <span className="text-[11px] font-semibold text-[var(--color-text-faint)] uppercase tracking-wide">
              {total > 0 ? `เลือกแล้ว ${total} คน` : 'เลือกผู้รับผิดชอบ'}
            </span>
            <button onClick={() => setOpen(false)}
              className="text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] transition-[color,transform] active:scale-[0.96] p-0.5 rounded">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </div>

          {/* Primary (read-only) */}
          {primaryId && (
            <div className="flex items-center gap-2 px-3 py-2 bg-[var(--color-surface)]/60">
              <span className="w-6 h-6 rounded-full bg-[var(--color-accent-soft)]/70 text-[var(--color-accent-text)] flex items-center justify-center text-xs font-bold shrink-0">
                {primaryName[0]?.toUpperCase()}
              </span>
              <span className="text-sm text-[var(--color-text)] flex-1 truncate">{primaryName}</span>
              <span className="text-[10px] text-[var(--color-text-faint)] font-medium shrink-0">หลัก</span>
            </div>
          )}

          {/* Selectable list */}
          <div className="max-h-52 overflow-y-auto">
            {profiles
              .filter(p => p.id !== primaryId)
              .map(p => {
                const checked = isSelected(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggle(p)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm transition-colors
                      ${checked ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-surface)]'}`}
                  >
                    {/* Checkbox visual */}
                    <span className={`w-4 h-4 rounded border-2 flex items-center justify-center shrink-0 transition-colors
                      ${checked
                        ? 'border-[var(--color-accent)] bg-[var(--color-accent)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-raised)]'}`}>
                      {checked && (
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                      )}
                    </span>
                    {/* Avatar */}
                    <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0
                      ${checked
                        ? 'bg-[var(--color-accent-soft)]/70 text-[var(--color-accent-text)]'
                        : 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>
                      {p.name[0]?.toUpperCase()}
                    </span>
                    <span className={`flex-1 text-left truncate ${checked ? 'text-[var(--color-accent-text)] font-medium' : 'text-[var(--color-text)]'}`}>
                      {p.name}
                    </span>
                  </button>
                )
              })}
          </div>

          {/* Footer — clear all extras */}
          {selectedIds.length > 0 && (
            <div className="border-t border-[var(--color-border-soft)] px-3 py-2">
              <button
                type="button"
                onClick={() => { onChange([], []); setOpen(false) }}
                className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] transition-colors"
              >
                ล้างผู้รับผิดชอบเพิ่มเติมทั้งหมด
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
