'use client'

/**
 * ServicePresetsManager — full CRUD for service_presets in app_settings
 *
 * UX principles:
 *  - Click price directly to edit it inline (no Edit button needed)
 *  - Drag handle on left to reorder
 *  - Add at bottom with Enter to confirm
 *  - Unsaved price shown in amber until saved
 *  - Group rows by category (optional prefix "หมวด: " in name)
 */

import { useState, useEffect, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { showToast } from './Toast'
import { inputCls } from '@/lib/cx'
import { IconPlus, IconTrash } from '@/lib/icons'

type ServicePreset = { name: string; price: number }

function parsePresets(raw: string): ServicePreset[] {
  if (!raw) return []
  return raw.split(',').map(s => {
    const parts = s.trim().split('|')
    return {
      name:  (parts[0] || '').trim(),
      price: parseFloat(parts[1] ?? '0') || 0,
    }
  }).filter(p => p.name)
}

function serializePresets(list: ServicePreset[]): string {
  return list.map(p => `${p.name}|${p.price}`).join(',')
}

// ── inline price cell ─────────────────────────────────────────────────────────
function PriceCell({
  price, canEdit, onSave,
}: {
  price: number
  canEdit: boolean
  onSave: (v: number) => void
}) {
  const [editing, setEditing] = useState(false)
  const [val, setVal]         = useState(String(price || ''))
  const inputRef              = useRef<HTMLInputElement>(null)

  useEffect(() => { if (editing) inputRef.current?.select() }, [editing])
  useEffect(() => { setVal(String(price || '')) }, [price])

  function commit() {
    setEditing(false)
    const n = parseFloat(val) || 0
    if (n !== price) onSave(n)
  }

  if (!canEdit) {
    return (
      <span className={`text-sm tabular-nums font-semibold ${price > 0 ? 'text-[var(--color-text)]' : 'text-[var(--color-text-faint)]'}`}>
        {price > 0 ? `฿${price.toLocaleString()}` : '—'}
      </span>
    )
  }

  if (editing) {
    return (
      <div className="flex items-center gap-1">
        <span className="text-xs text-[var(--color-text-faint)]">฿</span>
        <input
          ref={inputRef}
          type="number" min="0"
          value={val}
          onChange={e => setVal(e.target.value)}
          onBlur={commit}
          onKeyDown={e => {
            if (e.key === 'Enter') commit()
            if (e.key === 'Escape') { setEditing(false); setVal(String(price || '')) }
          }}
          className="w-24 border border-[var(--color-accent)] rounded-[var(--radius-md)] px-2 py-1 text-sm text-right focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] tabular-nums"
        />
      </div>
    )
  }

  return (
    <button
      onClick={() => setEditing(true)}
      title="คลิกเพื่อแก้ราคา"
      className={`text-sm tabular-nums font-semibold rounded-[var(--radius-md)] px-2.5 py-1 transition-colors group
        ${price > 0
          ? 'text-[var(--color-text)] hover:bg-[var(--color-accent-soft)] hover:text-[var(--color-accent-text)]'
          : 'text-[var(--color-text-faint)] hover:bg-[var(--color-warning-soft)] hover:text-[var(--color-warning)]'
        }`}
    >
      {price > 0 ? `฿${price.toLocaleString()}` : (
        <span className="flex items-center gap-1">
          <span>กำหนดราคา</span>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="opacity-50">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
          </svg>
        </span>
      )}
    </button>
  )
}

// ── name cell ─────────────────────────────────────────────────────────────────
function NameCell({
  name, canEdit, onSave, highlight = '',
}: {
  name: string
  canEdit: boolean
  onSave: (v: string) => void
  highlight?: string
}) {
  const [editing, setEditing] = useState(false)
  const [val, setVal]         = useState(name)
  const inputRef              = useRef<HTMLInputElement>(null)

  useEffect(() => { if (editing) { setVal(name); inputRef.current?.select() } }, [editing]) // eslint-disable-line react-hooks/exhaustive-deps

  function commit() {
    setEditing(false)
    if (val.trim() && val.trim() !== name) onSave(val.trim())
    else setVal(name)
  }

  if (!canEdit) return <span className="text-sm font-medium text-[var(--color-text)]"><Highlight text={name} query={highlight} /></span>

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={val}
        onChange={e => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') { setEditing(false); setVal(name) }
        }}
        className="flex-1 border border-[var(--color-accent)] rounded-[var(--radius-md)] px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] min-w-0"
      />
    )
  }

  return (
    <button
      onClick={() => setEditing(true)}
      title="คลิกเพื่อแก้ชื่อ"
      className="text-sm font-medium text-[var(--color-text)] hover:text-[var(--color-accent-text)] text-left transition-colors rounded px-1 -mx-1 hover:bg-[var(--color-accent-soft)] py-0.5"
    >
      <Highlight text={name} query={highlight} />
    </button>
  )
}

// ── Highlight matching text ───────────────────────────────────────────────────
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return <>{text}</>
  const idx = text.toLowerCase().indexOf(query.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-[var(--color-warning-soft)] text-[var(--color-warning)] rounded px-0.5 not-italic">{text.slice(idx, idx + query.length)}</mark>
      {text.slice(idx + query.length)}
    </>
  )
}
export default function ServicePresetsManager({ canManage }: { canManage: boolean }) {
  const [presets, setPresets]     = useState<ServicePreset[]>([])
  const [loading, setLoading]     = useState(true)
  const [newName, setNewName]     = useState('')
  const [newPrice, setNewPrice]   = useState('')
  const [adding, setAdding]       = useState(false)
  const [dragging, setDragging]   = useState<number | null>(null)
  const [dragOver, setDragOver]   = useState<number | null>(null)
  const [search, setSearch]       = useState('')
  const addNameRef                = useRef<HTMLInputElement>(null)
  const searchRef                 = useRef<HTMLInputElement>(null)
  const supabase = createClient()

  async function load() {
    const { data } = await supabase
      .from('app_settings').select('value').eq('key', 'service_presets').single()
    setPresets(parsePresets(data?.value || ''))
    setLoading(false)
  }
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function persist(next: ServicePreset[]) {
    const { error } = await supabase
      .from('app_settings')
      .update({ value: serializePresets(next) })
      .eq('key', 'service_presets')
    if (error) { showToast(error.message, 'error'); return false }
    setPresets(next)
    return true
  }

  // Update a single field without full reload
  async function updateField(idx: number, field: 'name' | 'price', value: string | number) {
    const next = presets.map((p, i) =>
      i === idx ? { ...p, [field]: value } : p,
    )
    await persist(next)
  }

  async function remove(idx: number) {
    const name = presets[idx].name
    if (!confirm(`ลบ "${name}" ออกจากรายการ?`)) return
    const next = presets.filter((_, i) => i !== idx)
    if (await persist(next)) showToast(`ลบ "${name}" แล้ว`)
  }

  async function add() {
    if (!newName.trim()) { addNameRef.current?.focus(); return }
    const next = [...presets, { name: newName.trim(), price: parseFloat(newPrice) || 0 }]
    if (await persist(next)) {
      setNewName(''); setNewPrice(''); setAdding(false)
      showToast(`เพิ่ม "${newName.trim()}" แล้ว`)
    }
  }

  // Drag-to-reorder
  function onDragStart(idx: number) { setDragging(idx) }
  function onDragOver(e: React.DragEvent, idx: number) { e.preventDefault(); setDragOver(idx) }
  async function onDrop(toIdx: number) {
    if (dragging === null || dragging === toIdx) { setDragging(null); setDragOver(null); return }
    const next = [...presets]
    const [item] = next.splice(dragging, 1)
    next.splice(toIdx, 0, item)
    setDragging(null); setDragOver(null)
    await persist(next)
  }

  // Stats
  const withPrice    = presets.filter(p => p.price > 0).length
  const withoutPrice = presets.length - withPrice

  // Search filter — applied to display only, drag-reorder still uses full presets index
  const q = search.trim().toLowerCase()
  const filtered = q
    ? presets.map((p, i) => ({ ...p, _idx: i })).filter(p => p.name.toLowerCase().includes(q))
    : presets.map((p, i) => ({ ...p, _idx: i }))

  if (loading) {
    return (
      <div className="py-8 flex items-center justify-center gap-2 text-[var(--color-text-faint)]">
        <div className="w-4 h-4 border-2 border-[var(--color-border)] border-t-[var(--color-accent)] rounded-full animate-spin" />
        <span className="text-sm">กำลังโหลด...</span>
      </div>
    )
  }

  return (
    <div className="space-y-3">

      {/* ── Stats bar ── */}
      {presets.length > 0 && (
        <div className="flex items-center gap-4 px-1 pb-1 border-b border-[var(--color-border-soft)]">
          <span className="text-xs text-[var(--color-text-faint)]">{presets.length} รายการ</span>
          {withoutPrice > 0 && (
            <span className="text-xs text-[var(--color-warning)] flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-warning)] inline-block" />
              {withoutPrice} ยังไม่กำหนดราคา
            </span>
          )}
          <span className="text-xs text-[var(--color-text-faint)] ml-auto">
            {canManage ? 'คลิกชื่อหรือราคาเพื่อแก้ · ลากเพื่อเรียงใหม่' : 'ดูได้อย่างเดียว'}
          </span>
        </div>
      )}

      {/* ── Search box ── */}
      {presets.length > 3 && (
        <div className="relative">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)] pointer-events-none"
            width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            ref={searchRef}
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={`ค้นหาใน ${presets.length} รายการ...`}
            className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] pl-8 pr-8 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] placeholder:text-[var(--color-text-faint)]"
          />
          {search && (
            <button onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] transition-colors">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          )}
        </div>
      )}

      {/* ── Table header ── */}
      {presets.length > 0 && (
        <div className="grid grid-cols-[24px_1fr_120px_32px] gap-2 px-3 pb-1">
          <span />
          <span className="text-[10px] font-semibold text-[var(--color-text-faint)] uppercase tracking-wide">
            ชื่อบริการ
            {search && filtered.length !== presets.length && (
              <span className="ml-2 normal-case font-normal text-[var(--color-accent-text)]">
                พบ {filtered.length} จาก {presets.length}
              </span>
            )}
          </span>
          <span className="text-[10px] font-semibold text-[var(--color-text-faint)] uppercase tracking-wide text-right">ราคา</span>
          <span />
        </div>
      )}

      {/* ── Rows ── */}
      <div className="space-y-1">
        {presets.length === 0 && !adding && (
          <div className="py-10 text-center space-y-2">
            <p className="text-sm text-[var(--color-text-faint)]">ยังไม่มีรายการบริการ</p>
            <p className="text-xs text-[var(--color-text-faint)]">กดปุ่ม "เพิ่มบริการ" ด้านล่างเพื่อเริ่ม</p>
          </div>
        )}
        {search && filtered.length === 0 && (
          <div className="py-6 text-center space-y-1">
            <p className="text-sm text-[var(--color-text-faint)]">ไม่พบ "{search}"</p>
            <button onClick={() => setSearch('')} className="text-xs text-[var(--color-accent-text)] hover:underline">ล้างการค้นหา</button>
          </div>
        )}
        {filtered.map(({ _idx: i, ...p }) => (
          <div
            key={`${p.name}-${i}`}
            draggable={canManage && !search}
            onDragStart={() => !search && onDragStart(i)}
            onDragOver={e => !search && onDragOver(e, i)}
            onDrop={() => !search && onDrop(i)}
            onDragEnd={() => { setDragging(null); setDragOver(null) }}
            className={`grid grid-cols-[24px_1fr_120px_32px] gap-2 items-center px-3 py-2.5 rounded-[var(--radius-md)] border transition-all
              ${dragging === i ? 'opacity-40' : ''}
              ${dragOver === i ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-sm' : 'border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-border)] hover:shadow-sm'}
              ${canManage && !search ? 'cursor-default' : ''}`}
          >
            {/* Drag handle — hidden when searching */}
            <div className={`flex items-center justify-center ${canManage && !search ? 'cursor-grab active:cursor-grabbing text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)]' : 'text-transparent'}`}>
              {!search && (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="4" y1="8" x2="20" y2="8"/>
                  <line x1="4" y1="16" x2="20" y2="16"/>
                </svg>
              )}
              {search && <span className="text-[10px] text-[var(--color-text-faint)] tabular-nums">{i + 1}</span>}
            </div>

            {/* Name — with Highlight when searching */}
            <NameCell
              name={p.name}
              canEdit={canManage}
              onSave={v => updateField(i, 'name', v)}
              highlight={search}
            />

            {/* Price */}
            <div className="flex justify-end">
              <PriceCell
                price={p.price}
                canEdit={canManage}
                onSave={v => updateField(i, 'price', v)}
              />
            </div>

            {/* Delete */}
            {canManage ? (
              <button
                onClick={() => remove(i)}
                className="flex items-center justify-center w-7 h-7 rounded-[var(--radius-md)] text-[var(--color-border)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] transition-colors"
                title="ลบ"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <polyline points="3 6 5 6 21 6"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                  <path d="M10 11v6"/><path d="M14 11v6"/>
                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                </svg>
              </button>
            ) : <span />}
          </div>
        ))}

        {/* ── Add row (inline) ── */}
        {adding && (
          <div className="grid grid-cols-[24px_1fr_120px_auto] gap-2 items-center px-3 py-2.5 rounded-[var(--radius-md)] border-2 border-[var(--color-accent)] bg-[var(--color-accent-soft)]/40">
            <span className="flex items-center justify-center">
              <div className="w-1.5 h-1.5 rounded-full bg-[var(--color-accent)]" />
            </span>
            <input
              ref={addNameRef}
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') add()
                if (e.key === 'Escape') { setAdding(false); setNewName(''); setNewPrice('') }
              }}
              placeholder="ชื่อบริการ"
              autoFocus
              className="border border-[var(--color-accent)] rounded-[var(--radius-md)] px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] placeholder:text-[var(--color-text-faint)]"
            />
            <div className="flex items-center gap-1 justify-end">
              <span className="text-xs text-[var(--color-text-faint)]">฿</span>
              <input
                type="number" min="0"
                value={newPrice}
                onChange={e => setNewPrice(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') add()
                  if (e.key === 'Escape') { setAdding(false); setNewName(''); setNewPrice('') }
                }}
                placeholder="0"
                className="w-20 border border-[var(--color-accent)] rounded-[var(--radius-md)] px-2 py-1.5 text-sm text-right focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] placeholder:text-[var(--color-text-faint)] tabular-nums"
              />
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={add}
                disabled={!newName.trim()}
                className="flex items-center justify-center w-7 h-7 rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white hover:bg-[var(--color-accent-hover)] disabled:opacity-30 transition-colors"
                title="เพิ่ม (Enter)"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </button>
              <button
                onClick={() => { setAdding(false); setNewName(''); setNewPrice('') }}
                className="flex items-center justify-center w-7 h-7 rounded-[var(--radius-md)] text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] transition-colors"
                title="ยกเลิก (Esc)"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Footer actions ── */}
      {canManage && !adding && !search && (
        <button
          onClick={() => { setAdding(true); setNewName(''); setNewPrice('') }}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] text-sm text-[var(--color-text-faint)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-accent-soft)] transition-all"
        >
          <IconPlus size={13} />
          เพิ่มบริการ
        </button>
      )}

    </div>
  )
}
