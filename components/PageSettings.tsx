'use client'

/**
 * PageSettings — shared building blocks for per-page "ตั้งค่า" tabs.
 * Each page composes a settings panel from SectionCard + CsvListManager
 * (+ a read-only StatusReference). Mirrors the /contents?tab=types panel.
 *
 *   SectionCard      — titled section wrapper
 *   CsvListManager   — editable comma-separated list stored in app_settings
 *   StatusReference  — read-only numbered status workflow list
 */

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { showToast } from './Toast'
import { inputCls, btnPrimary } from '@/lib/cx'

// ─── SectionCard ──────────────────────────────────────────────────────────────

export function SectionCard({ title, description, badge, children }: {
  title: string
  description?: string
  badge?: string
  children: React.ReactNode
}) {
  return (
    <div className="bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-lg)] overflow-hidden">
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] bg-[var(--color-canvas)] flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-[var(--color-text)]">{title}</p>
          {description && <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{description}</p>}
        </div>
        {badge && (
          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-warning-soft)] text-[var(--color-warning)] border border-[var(--color-warning-soft)] shrink-0 mt-0.5">
            {badge}
          </span>
        )}
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

// ─── CsvListManager ───────────────────────────────────────────────────────────
// Manages a comma-separated list stored in app_settings.
// Does NOT call reload() after save — updates local state directly to avoid loops.

export function CsvListManager({
  settingKey,
  canManage,
  inputPlaceholder = 'เพิ่มรายการ...',
  emptyLabel = 'ยังไม่มีรายการ',
}: {
  settingKey: string
  canManage: boolean
  inputPlaceholder?: string
  emptyLabel?: string
}) {
  const supabase = createClient()
  const [items, setItems]       = useState<string[]>([])
  const [loaded, setLoaded]     = useState(false)
  const [newVal, setNewVal]     = useState('')
  const [saving, setSaving]     = useState(false)
  const [editIdx, setEditIdx]   = useState<number | null>(null)
  const [editVal, setEditVal]   = useState('')
  const [dragging, setDragging] = useState<number | null>(null)
  const [dragOver, setDragOver] = useState<number | null>(null)

  // Load once on mount — direct from DB, independent of AppSettingsContext
  useEffect(() => {
    supabase
      .from('app_settings')
      .select('value')
      .eq('key', settingKey)
      .single()
      .then(({ data }: { data: { value: string } | null }) => {
        const raw = data?.value ?? ''
        setItems(raw ? raw.split(',').map((s: string) => s.trim()).filter(Boolean) : [])
        setLoaded(true)
      })
  }, [settingKey]) // eslint-disable-line react-hooks/exhaustive-deps

  async function persist(next: string[]): Promise<boolean> {
    const { error } = await supabase
      .from('app_settings')
      .upsert({ key: settingKey, value: next.join(',') }, { onConflict: 'key' })
    if (error) {
      showToast(`บันทึกไม่สำเร็จ: ${error.message}`, 'error')
      return false
    }
    setItems(next) // update local state directly — no reload()
    return true
  }

  async function add() {
    const v = newVal.trim()
    if (!v) return
    if (items.includes(v)) { showToast(`"${v}" มีอยู่แล้ว`, 'error'); return }
    setSaving(true)
    const ok = await persist([...items, v])
    setSaving(false)
    if (ok) { setNewVal(''); showToast(`เพิ่ม "${v}" แล้ว`) }
  }

  async function remove(idx: number) {
    const removed = items[idx]
    const ok = await persist(items.filter((_, i) => i !== idx))
    if (ok) showToast(`ลบ "${removed}" แล้ว`)
  }

  async function saveEdit(idx: number) {
    const v = editVal.trim()
    if (!v) return
    if (items.some((item, i) => item === v && i !== idx)) {
      showToast(`"${v}" มีอยู่แล้ว`, 'error'); return
    }
    const ok = await persist(items.map((item, i) => (i === idx ? v : item)))
    if (ok) { setEditIdx(null); showToast('แก้ไขแล้ว') }
  }

  async function handleDrop(toIdx: number) {
    if (dragging === null || dragging === toIdx) {
      setDragging(null); setDragOver(null); return
    }
    const next = [...items]
    const [item] = next.splice(dragging, 1)
    next.splice(toIdx, 0, item)
    setDragging(null); setDragOver(null)
    await persist(next)
  }

  if (!loaded) return <p className="text-sm text-[var(--color-text-faint)] py-2">กำลังโหลด...</p>

  return (
    <div className="space-y-1.5">
      {items.length === 0 && (
        <p className="text-sm text-[var(--color-text-faint)] py-3 text-center">{emptyLabel}</p>
      )}

      {items.map((item, idx) => (
        <div
          key={`${item}-${idx}`}
          draggable={canManage}
          onDragStart={() => setDragging(idx)}
          onDragOver={e => { e.preventDefault(); setDragOver(idx) }}
          onDrop={() => handleDrop(idx)}
          onDragEnd={() => { setDragging(null); setDragOver(null) }}
          className={`flex items-center gap-2.5 px-3 py-2 rounded-[var(--radius-md)] border transition-all ${
            dragOver === idx
              ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
              : 'border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-border)]'
          } ${canManage ? 'cursor-grab active:cursor-grabbing' : ''}`}
        >
          {canManage && (
            <svg className="text-[var(--color-text-faint)] shrink-0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="4" y1="8" x2="20" y2="8"/><line x1="4" y1="16" x2="20" y2="16"/>
            </svg>
          )}

          {editIdx === idx ? (
            <div className="flex items-center gap-2 flex-1 flex-wrap">
              <input
                value={editVal}
                onChange={e => setEditVal(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') saveEdit(idx); if (e.key === 'Escape') setEditIdx(null) }}
                className={`${inputCls} flex-1 py-1 text-sm`}
                autoFocus
              />
              <button
                onClick={() => saveEdit(idx)}
                className="text-xs text-[var(--color-accent-text)] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] px-3 py-1 rounded-[var(--radius-md)] font-medium active:scale-[0.96] transition-[transform,background-color]"
              >
                บันทึก
              </button>
              <button
                onClick={() => setEditIdx(null)}
                className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-2 py-1 rounded-[var(--radius-md)] active:scale-[0.96] transition-[transform,color]"
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <>
              <span className="flex-1 text-sm text-[var(--color-text)]">{item}</span>
              {canManage && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => { setEditIdx(idx); setEditVal(item) }}
                    className="p-1.5 rounded-[var(--radius-md)] text-[var(--color-text-faint)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-accent-soft)] transition-colors active:scale-[0.96]"
                    title="แก้ไข"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                  </button>
                  <button
                    onClick={() => remove(idx)}
                    className="p-1.5 rounded-[var(--radius-md)] text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] transition-colors active:scale-[0.96]"
                    title="ลบ"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                      <path d="M10 11v6"/><path d="M14 11v6"/>
                      <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                    </svg>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      ))}

      {canManage && (
        <div className="flex items-center gap-2 pt-2 border-t border-[var(--color-border-soft)]">
          <input
            value={newVal}
            onChange={e => setNewVal(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') add() }}
            placeholder={inputPlaceholder}
            className={`${inputCls} flex-1 py-1.5 text-sm`}
          />
          <button
            onClick={add}
            disabled={saving || !newVal.trim()}
            className={`${btnPrimary} py-1.5 text-sm disabled:opacity-40 active:scale-[0.96] transition-[transform,background-color,opacity]`}
          >
            {saving ? '...' : '+ เพิ่ม'}
          </button>
        </div>
      )}
    </div>
  )
}

// ─── StatusReference ──────────────────────────────────────────────────────────
// Read-only numbered status workflow list. `desc` is optional per status.

export function StatusReference({
  statuses,
  statusStyle,
}: {
  statuses: { name: string; desc?: string }[]
  statusStyle: Record<string, string>
}) {
  return (
    <div className="space-y-1.5">
      {statuses.map((s, i) => (
        <div key={s.name} className="flex items-center gap-3 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-canvas)]">
          <span className="text-xs text-[var(--color-text-faint)] tabular-nums w-4 shrink-0 font-medium">{i + 1}</span>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-[var(--radius-md)] min-w-[90px] text-center ${statusStyle[s.name] || 'bg-[var(--color-border)] text-[var(--color-text-muted)]'}`}>
            {s.name}
          </span>
          {s.desc
            ? <span className="text-xs text-[var(--color-text-faint)] flex-1">{s.desc}</span>
            : <span className="flex-1" />}
          {i < statuses.length - 1 && (
            <svg className="text-[var(--color-border)] shrink-0" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="9 18 15 12 9 6"/>
            </svg>
          )}
        </div>
      ))}
    </div>
  )
}
