/**
 * components/my-tasks/Filters.tsx
 * Filter toolbar: brand, status dropdowns, and clear button.
 * Search box placeholder for Phase 2.
 */

import React from 'react'
import { ALL_STATUSES } from './constants'

export function Filters({
  allBrands,
  filterBrand,
  setFilterBrand,
  filterStatus,
  setFilterStatus,
  search,
  setSearch,
}: {
  allBrands: string[]
  filterBrand: string
  setFilterBrand: (v: string) => void
  filterStatus: string
  setFilterStatus: (v: string) => void
  search: string
  setSearch: (v: string) => void
}) {
  const hasFilters = filterBrand !== 'all' || filterStatus !== 'all' || search !== ''

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {allBrands.length > 1 && (
        <select
          value={filterBrand}
          onChange={e => setFilterBrand(e.target.value)}
          className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2 text-sm bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
        >
          <option value="all">ทุก Brand</option>
          {allBrands.map(b => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      )}
      <select
        value={filterStatus}
        onChange={e => setFilterStatus(e.target.value)}
        className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2 text-sm bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
      >
        <option value="all">ทุกสถานะ</option>
        {ALL_STATUSES.map(s => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      {/* Phase 2: Search box placeholder — not rendered yet */}
      {hasFilters && (
        <button
          onClick={() => {
            setFilterBrand('all')
            setFilterStatus('all')
            setSearch('')
          }}
          className="text-sm text-[var(--color-text-faint)] hover:text-[var(--color-text)] px-3 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors"
        >
          ล้างตัวกรอง ✕
        </button>
      )}
    </div>
  )
}
