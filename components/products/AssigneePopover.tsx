'use client'
/**
 * AssigneePopover — popover ค้นหา + multi-select ผู้รับผิดชอบ
 * เปิดจากเมนู "มอบหมาย" หรือกดที่ avatar stack
 */
import { useEffect, useRef, useState } from 'react'
import type { ProfileOption } from '@/lib/types'

interface AssigneePopoverProps {
  open: boolean
  onClose: () => void
  primaryId: string
  primaryName: string
  extraIds: string[]
  extraNames: string[]
  profiles: ProfileOption[]
  onSave: (primaryId: string, primaryName: string, extraIds: string[], extraNames: string[]) => void
  anchorRef?: React.RefObject<HTMLElement | null>
}

export function AssigneePopover({
  open,
  onClose,
  primaryId,
  primaryName,
  extraIds,
  extraNames,
  profiles,
  onSave,
  anchorRef,
}: AssigneePopoverProps) {
  const [search, setSearch] = useState('')
  const [localPrimaryId, setLocalPrimaryId] = useState(primaryId)
  const [localPrimaryName, setLocalPrimaryName] = useState(primaryName)
  const [localExtraIds, setLocalExtraIds] = useState<string[]>(extraIds)
  const [localExtraNames, setLocalExtraNames] = useState<string[]>(extraNames)
  const ref = useRef<HTMLDivElement>(null)

  // Sync when opened
  useEffect(() => {
    if (open) {
      setLocalPrimaryId(primaryId)
      setLocalPrimaryName(primaryName)
      setLocalExtraIds(extraIds)
      setLocalExtraNames(extraNames)
      setSearch('')
    }
  }, [open, primaryId, primaryName, extraIds, extraNames])

  useEffect(() => {
    if (!open) return
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose()
    }
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose() }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  const q = search.trim().toLowerCase()
  const filtered = profiles.filter(p =>
    !q || p.name.toLowerCase().includes(q)
  )

  function isSelectedExtra(id: string) { return localExtraIds.includes(id) }
  function isPrimary(id: string) { return id === localPrimaryId }

  function togglePrimary(p: ProfileOption) {
    if (isPrimary(p.id)) {
      setLocalPrimaryId('')
      setLocalPrimaryName('')
    } else {
      // Remove from extra if present
      const idx = localExtraIds.indexOf(p.id)
      if (idx !== -1) {
        setLocalExtraIds(prev => prev.filter((_, i) => i !== idx))
        setLocalExtraNames(prev => prev.filter((_, i) => i !== idx))
      }
      setLocalPrimaryId(p.id)
      setLocalPrimaryName(p.name)
    }
  }

  function toggleExtra(p: ProfileOption) {
    if (isPrimary(p.id)) return // can't add primary as extra
    const idx = localExtraIds.indexOf(p.id)
    if (idx !== -1) {
      setLocalExtraIds(prev => prev.filter((_, i) => i !== idx))
      setLocalExtraNames(prev => prev.filter((_, i) => i !== idx))
    } else {
      setLocalExtraIds(prev => [...prev, p.id])
      setLocalExtraNames(prev => [...prev, p.name])
    }
  }

  function handleSave() {
    onSave(localPrimaryId, localPrimaryName, localExtraIds, localExtraNames)
    onClose()
  }

  return (
    <div
      ref={ref}
      className="absolute right-0 top-full mt-1.5 z-50 w-64"
      style={{
        background: 'var(--color-surface-raised)',
        border: '1px solid var(--color-border)',
        borderRadius: 'var(--radius-lg)',
        boxShadow: 'var(--shadow-lg)',
      }}
      onClick={e => e.stopPropagation()}
    >
      {/* Header */}
      <div className="px-3 pt-3 pb-2 border-b border-[var(--color-border-soft)]">
        <p className="text-[11px] font-semibold text-[var(--color-text-faint)] uppercase tracking-wide font-ibm mb-2">มอบหมายงาน</p>
        <input
          autoFocus
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="ค้นหาชื่อ..."
          className="w-full px-2.5 py-1.5 text-[13px] rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-canvas)] text-[var(--color-text)] placeholder:text-[var(--color-text-faint)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
        />
      </div>

      {/* Person list */}
      <div className="max-h-52 overflow-y-auto py-1">
        {filtered.length === 0 ? (
          <p className="px-3 py-4 text-[12px] text-[var(--color-text-faint)] text-center">ไม่พบชื่อที่ค้นหา</p>
        ) : (
          filtered.map(p => {
            const isStar = isPrimary(p.id)
            const isExtra = isSelectedExtra(p.id)
            return (
              <div key={p.id} className="flex items-center gap-2 px-3 py-1.5 hover:bg-[var(--color-canvas)] transition-colors">
                {/* Avatar */}
                <span className="size-6 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] text-[10px] font-semibold flex items-center justify-center shrink-0 font-ibm">
                  {p.name[0]?.toUpperCase() || '?'}
                </span>
                <span className="flex-1 text-[13px] text-[var(--color-text)] truncate">{p.name}</span>
                {/* Primary star */}
                <button
                  type="button"
                  aria-label={isStar ? 'ถอดผู้รับผิดชอบหลัก' : 'ตั้งเป็นผู้รับผิดชอบหลัก'}
                  onClick={() => togglePrimary(p)}
                  className={`shrink-0 p-0.5 rounded transition-colors focus:outline-none ${isStar ? 'text-[var(--color-warning)]' : 'text-[var(--color-border)] hover:text-[var(--color-text-faint)]'}`}
                  title={isStar ? 'ผู้รับผิดชอบหลัก' : 'ตั้งเป็นหลัก'}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill={isStar ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </button>
                {/* Extra checkbox */}
                <button
                  type="button"
                  aria-label={isExtra ? 'ยกเลิกผู้รับผิดชอบร่วม' : 'เพิ่มผู้รับผิดชอบร่วม'}
                  onClick={() => toggleExtra(p)}
                  disabled={isStar}
                  className={`shrink-0 size-4 rounded border flex items-center justify-center transition-colors focus:outline-none disabled:opacity-30 ${
                    isExtra
                      ? 'bg-[var(--color-accent)] border-[var(--color-accent)]'
                      : 'border-[var(--color-border)] hover:border-[var(--color-accent)]'
                  }`}
                >
                  {isExtra && (
                    <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12"/>
                    </svg>
                  )}
                </button>
              </div>
            )
          })
        )}
      </div>

      {/* Footer */}
      <div className="px-3 pt-2 pb-3 border-t border-[var(--color-border-soft)] flex gap-2">
        <button
          type="button"
          onClick={onClose}
          className="flex-1 py-1.5 text-[12px] text-[var(--color-text-muted)] rounded-[var(--radius-sm)] hover:bg-[var(--color-canvas)] transition-colors"
        >
          ยกเลิก
        </button>
        <button
          type="button"
          onClick={handleSave}
          className="flex-1 py-1.5 text-[12px] font-semibold bg-[var(--color-accent)] text-white rounded-[var(--radius-sm)] hover:bg-[var(--color-accent-hover)] transition-colors active:scale-[0.98]"
        >
          บันทึก
        </button>
      </div>
    </div>
  )
}
