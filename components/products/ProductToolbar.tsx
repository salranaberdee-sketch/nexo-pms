'use client'
/**
 * ProductToolbar — 1 แถวรวมทุก filter
 *
 * ซ้าย:  segmented status control | category dropdown | search
 * ขวา:   sort | view toggle | filter popover | ล้างตัวกรอง (เมื่อมี filter)
 */
import { useEffect, useRef, useState } from 'react'
import SearchInput from '@/components/SearchInput'
import { dateInputCls } from '@/lib/cx'

export type SortOption = 'latest' | 'name_asc' | 'status'
export type ViewMode   = 'card' | 'table'

const STATUS_OPTIONS = ['กำลังพัฒนา', 'เตรียมเปิดตัว', 'เปิดขาย', 'หยุดขาย']
const STATUS_DOT: Record<string, string> = {
  'เปิดขาย':       'bg-[var(--color-success)]',
  'เตรียมเปิดตัว': 'bg-[var(--color-warning)]',
  'กำลังพัฒนา':   'bg-[var(--color-info)]',
  'หยุดขาย':       'bg-[var(--color-border)]',
}
const SORT_LABELS: Record<SortOption, string> = {
  latest:   'ล่าสุด',
  name_asc: 'ชื่อ ก–ฮ',
  status:   'สถานะ',
}

interface ProductToolbarProps {
  totalCount:     number
  filteredCount:  number
  search:         string
  onSearch:       (v: string) => void
  filterStatus:   string
  onFilterStatus: (v: string) => void
  countByStatus:  Record<string, number>
  filterCategory: string
  onFilterCategory: (v: string) => void
  categories:     string[]
  sortBy:         SortOption
  onSort:         (v: SortOption) => void
  viewMode:       ViewMode
  onViewMode:     (v: ViewMode) => void
  dateFrom:       string
  onDateFrom:     (v: string) => void
  dateTo:         string
  onDateTo:       (v: string) => void
  onClearFilters: () => void
}

export function ProductToolbar({
  totalCount,
  filteredCount,
  search,
  onSearch,
  filterStatus,
  onFilterStatus,
  countByStatus,
  filterCategory,
  onFilterCategory,
  categories,
  sortBy,
  onSort,
  viewMode,
  onViewMode,
  dateFrom,
  onDateFrom,
  dateTo,
  onDateTo,
  onClearFilters,
}: ProductToolbarProps) {
  const [filterOpen, setFilterOpen] = useState(false)
  const filterRef = useRef<HTMLDivElement>(null)

  const hasFilter = filterStatus !== 'all' || filterCategory !== 'all' || dateFrom !== '' || dateTo !== '' || search !== ''

  useEffect(() => {
    if (!filterOpen) return
    function onDown(e: MouseEvent) {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) setFilterOpen(false)
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setFilterOpen(false) }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [filterOpen])

  return (
    <div className="flex items-center gap-2 flex-wrap">

      {/* ── Segmented status control ── */}
      <div className="flex items-center bg-[var(--color-surface)] border border-[var(--color-border-soft)] rounded-[var(--radius-md)] p-0.5 gap-0.5 overflow-x-auto max-w-full">
        <SegBtn
          label="ทั้งหมด"
          count={totalCount}
          active={filterStatus === 'all'}
          onClick={() => onFilterStatus('all')}
        />
        {STATUS_OPTIONS.map(s => (
          <SegBtn
            key={s}
            label={s}
            count={countByStatus[s] || 0}
            dot={STATUS_DOT[s]}
            active={filterStatus === s}
            onClick={() => onFilterStatus(filterStatus === s ? 'all' : s)}
          />
        ))}
      </div>

      {/* ── Category dropdown ── */}
      {categories.length > 0 && (
        <select
          value={filterCategory}
          onChange={e => onFilterCategory(e.target.value)}
          aria-label="กรองหมวดหมู่"
          className="h-8 px-2.5 text-[12px] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] cursor-pointer"
        >
          <option value="all">หมวดหมู่ทั้งหมด</option>
          {categories.map(c => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      )}

      {/* ── Search ── */}
      <div className="flex-1 min-w-[180px] max-w-xs">
        <SearchInput
          value={search}
          onChange={onSearch}
          placeholder="ค้นหา Product ID, ชื่อ, แบรนด์..."
        />
      </div>

      {/* ── Spacer ── */}
      <div className="flex-1" />

      {/* ── Sort dropdown ── */}
      <select
        value={sortBy}
        onChange={e => onSort(e.target.value as SortOption)}
        aria-label="เรียงลำดับ"
        className="h-8 px-2.5 text-[12px] rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] text-[var(--color-text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] cursor-pointer"
      >
        {(Object.keys(SORT_LABELS) as SortOption[]).map(k => (
          <option key={k} value={k}>{SORT_LABELS[k]}</option>
        ))}
      </select>

      {/* ── Filter popover (date) ── */}
      <div ref={filterRef} className="relative">
        <button
          type="button"
          aria-label="ตัวกรองเพิ่มเติม"
          onClick={() => setFilterOpen(v => !v)}
          className={`h-8 inline-flex items-center gap-1.5 px-3 text-[12px] font-medium rounded-[var(--radius-md)] border transition-[background-color,border-color,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] ${
            (dateFrom || dateTo)
              ? 'bg-[var(--color-accent-soft)] border-[var(--color-accent-ring)] text-[var(--color-accent-text)]'
              : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-border)] hover:text-[var(--color-text)] hover:bg-[var(--color-canvas)]'
          }`}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
          </svg>
          ตัวกรอง
          {(dateFrom || dateTo) && <span className="size-1.5 rounded-full bg-[var(--color-accent)] shrink-0" aria-hidden="true" />}
        </button>

        {filterOpen && (
          <div
            className="absolute right-0 top-full mt-1.5 z-50 w-72 p-4 space-y-3"
            style={{
              background: 'var(--color-surface-raised)',
              border: '1px solid var(--color-border)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-lg)',
            }}
          >
            <p className="text-[11px] font-semibold text-[var(--color-text-faint)] uppercase tracking-wide font-ibm">กรองตามวันที่สร้าง</p>
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="text-[11px] text-[var(--color-text-faint)] mb-1 block">ตั้งแต่</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={e => onDateFrom(e.target.value)}
                  className={dateInputCls + ' w-full'}
                  aria-label="วันที่เริ่มต้น"
                />
              </div>
              <span className="text-[var(--color-text-faint)] text-xs mt-4">–</span>
              <div className="flex-1">
                <label className="text-[11px] text-[var(--color-text-faint)] mb-1 block">ถึง</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={e => onDateTo(e.target.value)}
                  className={dateInputCls + ' w-full'}
                  aria-label="วันที่สิ้นสุด"
                />
              </div>
            </div>
            {(dateFrom || dateTo) && (
              <button
                type="button"
                onClick={() => { onDateFrom(''); onDateTo('') }}
                className="text-[12px] text-[var(--color-danger)] hover:underline"
              >
                ล้างวันที่
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── View mode toggle ── */}
      <div className="flex items-center bg-[var(--color-surface)] border border-[var(--color-border-soft)] rounded-[var(--radius-md)] p-0.5">
        <ViewBtn
          aria-label="มุมมองการ์ด"
          active={viewMode === 'card'}
          onClick={() => onViewMode('card')}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
            <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
          </svg>
        </ViewBtn>
        <ViewBtn
          aria-label="มุมมองตาราง"
          active={viewMode === 'table'}
          onClick={() => onViewMode('table')}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
          </svg>
        </ViewBtn>
      </div>

      {/* ── ล้างตัวกรอง — เฉพาะเมื่อมี filter ── */}
      {hasFilter && (
        <button
          type="button"
          onClick={onClearFilters}
          className="h-8 inline-flex items-center gap-1 px-2.5 text-[12px] text-[var(--color-text-faint)] hover:text-[var(--color-danger)] rounded-[var(--radius-md)] hover:bg-[var(--color-danger-soft)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)]"
          aria-label="ล้างตัวกรองทั้งหมด"
        >
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
            <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
          </svg>
          ล้างตัวกรอง
        </button>
      )}
    </div>
  )
}

// ── SegBtn — pill ใน segmented control ──────────────────────────
function SegBtn({
  label,
  count,
  dot,
  active,
  onClick,
}: {
  label: string
  count: number
  dot?: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 h-7 text-[12px] font-medium whitespace-nowrap rounded-[calc(var(--radius-md)-2px)] transition-[background-color,color,box-shadow] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] ${
        active
          ? 'bg-[var(--color-surface-raised)] text-[var(--color-text)] shadow-[var(--shadow-xs)]'
          : 'text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)]'
      }`}
      aria-pressed={active}
    >
      {dot && <span className={`size-1.5 rounded-full shrink-0 ${dot}`} aria-hidden="true" />}
      {label}
      <span className="tabular-nums opacity-50 text-[11px]">{count}</span>
    </button>
  )
}

// ── ViewBtn ──────────────────────────────────────────────────────
function ViewBtn({
  children,
  active,
  onClick,
  'aria-label': ariaLabel,
}: {
  children: React.ReactNode
  active: boolean
  onClick: () => void
  'aria-label': string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      aria-pressed={active}
      className={`size-7 flex items-center justify-center rounded-[calc(var(--radius-md)-2px)] transition-[background-color,color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] ${
        active
          ? 'bg-[var(--color-surface-raised)] text-[var(--color-text)] shadow-[var(--shadow-xs)]'
          : 'text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)]'
      }`}
    >
      {children}
    </button>
  )
}
