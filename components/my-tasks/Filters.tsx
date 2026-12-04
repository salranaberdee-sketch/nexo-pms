/**
 * Filters.tsx - Filter controls (brand, status, search)
 * Phase 1: Extracted from MyTasks.tsx
 * Phase 3: Search functionality activated
 */

'use client'
import { useState, useRef, useEffect } from 'react'

interface FiltersProps {
  allBrands: string[]
  filterBrand: string
  setFilterBrand: (v: string) => void
  filterStatus: string
  setFilterStatus: (v: string) => void
  search: string
  setSearch: (v: string) => void
}

const ALL_STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์', 'โพสต์แล้ว']

export function Filters({
  allBrands,
  filterBrand,
  setFilterBrand,
  filterStatus,
  setFilterStatus,
  search,
  setSearch,
}: FiltersProps) {
  const [searchFocused, setSearchFocused] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Keyboard shortcut: Cmd/Ctrl + K to focus search
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  const hasActiveFilters = filterBrand !== 'all' || filterStatus !== 'all' || search.trim() !== ''

  return (
    <div className="flex gap-2 flex-wrap items-center">
      {/* Search */}
      <div className="relative flex-1 min-w-[200px] max-w-md">
        <div
          className={`
            relative flex items-center gap-2 border rounded-[var(--radius-lg)] px-3.5 py-2 
            bg-[var(--color-surface-raised)] transition-all duration-200
            ${searchFocused ? 'ring-2 ring-[var(--color-accent)]/30 border-[var(--color-accent)]' : 'border-[var(--color-border)]'}
          `}
        >
          <SearchIcon />
          <input
            ref={searchInputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            placeholder="ค้นหาชื่องาน, รหัสสินค้์... (⌘K)"
            className="flex-1 text-sm bg-transparent focus:outline-none placeholder:text-[var(--color-text-faint)]"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              className="text-[var(--color-text-faint)] hover:text-[var(--color-text)] transition-colors p-0.5"
            >
              <CloseIcon />
            </button>
          )}
        </div>
      </div>

      {/* Brand filter */}
      {allBrands.length > 1 && (
        <select
          value={filterBrand}
          onChange={(e) => setFilterBrand(e.target.value)}
          className="border border-[var(--color-border)] rounded-[var(--radius-lg)] px-3.5 py-2 text-sm bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/30 focus:border-[var(--color-accent)] transition-all"
        >
          <option value="all">ทุก Brand</option>
          {allBrands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      )}

      {/* Status filter */}
      <select
        value={filterStatus}
        onChange={(e) => setFilterStatus(e.target.value)}
        className="border border-[var(--color-border)] rounded-[var(--radius-lg)] px-3.5 py-2 text-sm bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)]/30 focus:border-[var(--color-accent)] transition-all"
      >
        <option value="all">ทุกสถานะ</option>
        {ALL_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>

      {/* Clear filters */}
      {hasActiveFilters && (
        <button
          onClick={() => {
            setFilterBrand('all')
            setFilterStatus('all')
            setSearch('')
          }}
          className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-3 py-2 rounded-[var(--radius-lg)] hover:bg-[var(--color-surface)] transition-all flex items-center gap-1.5"
        >
          <CloseIcon />
          ล้างทั้งหมด
        </button>
      )}
    </div>
  )
}

// ─── Icons ─────────────────────────────────────────────────────

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className="text-[var(--color-text-faint)]">
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 10l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" className="text-current">
      <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}
