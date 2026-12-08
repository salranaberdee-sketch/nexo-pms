'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search } from 'lucide-react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'

// ⌘K / Ctrl+K command palette: jump to any page, product or content by typing.
// Data loads once on first open (RLS decides what each user may see).
// Open from anywhere with openCommandPalette().

const OPEN_EVENT = 'nexo:command-palette'
const RECENT_KEY = 'nexo-palette-recent'
const MAX_RESULTS = 30

export function openCommandPalette() {
  window.dispatchEvent(new Event(OPEN_EVENT))
}

type Kind = 'page' | 'action' | 'product' | 'content'

interface Item {
  id: string
  kind: Kind
  label: string
  hint?: string
  keywords: string
  href: string
}

const KIND_LABEL: Record<Kind, string> = {
  page: 'หน้า',
  action: 'คำสั่ง',
  product: 'สินค้า',
  content: 'Content',
}

const PAGES: { href: string; label: string; keywords: string; adminOnly?: boolean; manageOnly?: boolean }[] = [
  { href: '/dashboard', label: 'Dashboard', keywords: 'หน้าหลัก ภาพรวม home overview' },
  { href: '/my-tasks', label: 'งานของฉัน', keywords: 'my tasks งาน todo' },
  { href: '/products', label: 'Products', keywords: 'สินค้า product' },
  { href: '/contents', label: 'Content', keywords: 'คอนเทนต์ โพสต์ content' },
  { href: '/ads', label: 'Ads', keywords: 'โฆษณา แคมเปญ campaign' },
  { href: '/leads', label: 'Leads', keywords: 'ลีด ผู้สนใจ' },
  { href: '/customers', label: 'ลูกค้า', keywords: 'customers ผู้ป่วย' },
  { href: '/orders', label: 'Orders', keywords: 'คำสั่งซื้อ order' },
  { href: '/sales', label: 'Sales', keywords: 'ยอดขาย เป้า target' },
  { href: '/report', label: 'Report', keywords: 'รายงาน report' },
  { href: '/profile', label: 'โปรไฟล์', keywords: 'profile บัญชี' },
  { href: '/team', label: 'ทีม', keywords: 'team สมาชิก อนุมัติ', adminOnly: true },
  { href: '/notifications-settings', label: 'การแจ้งเตือน', keywords: 'notifications แจ้งเตือน', adminOnly: true },
  { href: '/settings', label: 'ตั้งค่า', keywords: 'settings ธีม', adminOnly: true },
  { href: '/backup', label: 'สำรองข้อมูล', keywords: 'backup restore', adminOnly: true },
]

const ACTIONS: { href: string; label: string; keywords: string; manageOnly?: boolean }[] = [
  { href: '/my-tasks?tab=team', label: 'ดูงานของทีม', keywords: 'team tasks ทีม', manageOnly: true },
  { href: '/products?tab=settings', label: 'ตั้งค่าสินค้า', keywords: 'product settings', manageOnly: true },
  { href: '/ads?tab=settings', label: 'ตั้งค่า Ads', keywords: 'ads settings', manageOnly: true },
]

function normalize(s: string) {
  return s.toLowerCase().normalize('NFC')
}

/** Every query word must appear; earlier / label matches rank higher. */
function score(item: Item, words: string[]): number {
  const label = normalize(item.label)
  const hay = `${label} ${normalize(item.keywords)}`
  let total = 0
  for (const w of words) {
    const at = hay.indexOf(w)
    if (at < 0) return -1
    total += label.startsWith(w) ? 0 : label.includes(w) ? 1 : 2 + at / 100
  }
  const kindBias = item.kind === 'page' ? 0 : item.kind === 'action' ? 0.5 : 1
  return total + kindBias
}

function readRecent(): string[] {
  try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') as string[] } catch { return [] }
}

export default function CommandPalette() {
  const router = useRouter()
  const me = useProfile()
  const canManage = me.role === 'admin' || me.role === 'manager'

  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const [dataItems, setDataItems] = useState<Item[] | null>(null)
  const [loadingData, setLoadingData] = useState(false)
  const [recent, setRecent] = useState<string[]>([])
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const loadStarted = useRef(false)

  // Load searchable data once, on first open (called from event handlers)
  const loadData = useCallback(() => {
    if (loadStarted.current) return
    loadStarted.current = true
    setLoadingData(true)
    const supabase = createClient()
    Promise.all([
      supabase.from('products').select('product_id, name, brand, status').order('name').limit(1000),
      supabase.from('contents').select('id, product_id, seq, title, status, channel').order('id', { ascending: false }).limit(1000),
    ]).then(([p, c]) => {
      const items: Item[] = []
      for (const r of (p.data ?? []) as { product_id: string; name: string; brand: string | null; status: string | null }[]) {
        items.push({
          id: `product:${r.product_id}`, kind: 'product', label: r.name,
          hint: [r.product_id, r.brand, r.status].filter(Boolean).join(' · '),
          keywords: `${r.product_id} ${r.brand ?? ''}`,
          href: `/contents?product=${encodeURIComponent(r.product_id)}`,
        })
      }
      for (const r of (c.data ?? []) as { id: number; product_id: string; seq: number; title: string; status: string | null; channel: string | null }[]) {
        items.push({
          id: `content:${r.id}`, kind: 'content', label: r.title,
          hint: [`${r.product_id} #${r.seq}`, r.status, r.channel].filter(Boolean).join(' · '),
          keywords: `${r.product_id} ${r.status ?? ''} ${r.channel ?? ''}`,
          href: `/contents?product=${encodeURIComponent(r.product_id)}`,
        })
      }
      setDataItems(items)
    }).finally(() => setLoadingData(false))
  }, [])

  const openPalette = useCallback(() => {
    setRecent(readRecent())
    setActive(0)
    setOpen(true)
    loadData()
  }, [loadData])

  const close = useCallback(() => {
    setOpen(false)
    setQuery('')
    setActive(0)
  }, [])

  // ── Open / close ──────────────────────────────────────────────
  const openRef = useRef(open)
  useEffect(() => { openRef.current = open }, [open])
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (openRef.current) close(); else openPalette()
      }
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener(OPEN_EVENT, openPalette)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener(OPEN_EVENT, openPalette)
    }
  }, [openPalette, close])

  // Focus the input when opened
  useEffect(() => {
    if (open) requestAnimationFrame(() => inputRef.current?.focus())
  }, [open])

  // ── Static items (role-aware) ─────────────────────────────────
  const staticItems = useMemo<Item[]>(() => [
    ...PAGES
      .filter(p => (!p.adminOnly || me.role === 'admin') && (!p.manageOnly || canManage))
      .map(p => ({ id: `page:${p.href}`, kind: 'page' as const, label: p.label, keywords: p.keywords, href: p.href })),
    ...ACTIONS
      .filter(a => !a.manageOnly || canManage)
      .map(a => ({ id: `action:${a.href}`, kind: 'action' as const, label: a.label, keywords: a.keywords, href: a.href })),
  ], [me.role, canManage])

  const allItems = useMemo(() => [...staticItems, ...(dataItems ?? [])], [staticItems, dataItems])

  const results = useMemo<Item[]>(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean)
    if (words.length === 0) {
      // Empty query: recently opened first, then pages
      const byId = new Map(allItems.map(i => [i.id, i]))
      const rec = recent.map(id => byId.get(id)).filter((i): i is Item => !!i)
      const recIds = new Set(rec.map(i => i.id))
      return [...rec, ...staticItems.filter(i => !recIds.has(i.id))].slice(0, MAX_RESULTS)
    }
    return allItems
      .map(item => ({ item, s: score(item, words) }))
      .filter(x => x.s >= 0)
      .sort((a, b) => a.s - b.s)
      .slice(0, MAX_RESULTS)
      .map(x => x.item)
  }, [query, allItems, staticItems, recent])

  // Keep the highlighted row valid and visible
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  function choose(item: Item) {
    const next = [item.id, ...readRecent().filter(id => id !== item.id)].slice(0, 5)
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(next)) } catch { /* storage full or blocked */ }
    close()
    router.push(item.href)
  }

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(i + 1, results.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(i - 1, 0)) }
    else if (e.key === 'Enter') { e.preventDefault(); const it = results[active]; if (it) choose(it) }
    else if (e.key === 'Escape') { e.preventDefault(); close() }
  }

  if (!open) return null

  const recentSet = new Set(recent)
  const showingRecent = !query.trim()

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[var(--color-overlay)] px-4 pt-[12vh] backdrop-blur-sm"
      onMouseDown={e => { if (e.target === e.currentTarget) close() }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ค้นหาและไปยังหน้า"
        className="modal-enter w-full max-w-lg overflow-hidden rounded-[var(--radius-xl)] border border-[var(--color-border)] bg-[var(--color-surface-raised)] shadow-[var(--shadow-lg)]"
      >
        <div className="flex items-center gap-3 border-b border-[var(--color-border-soft)] px-4">
          <Search size={16} className="shrink-0 text-[var(--color-text-faint)]" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            onChange={e => { setQuery(e.target.value); setActive(0) }}
            onKeyDown={onInputKey}
            placeholder="ค้นหาหน้า สินค้า หรือ Content…"
            aria-label="ค้นหา"
            aria-controls="palette-results"
            aria-activedescendant={results[active] ? `palette-${active}` : undefined}
            className="h-12 flex-1 bg-transparent text-[14px] text-[var(--color-text)] outline-none placeholder:text-[var(--color-text-faint)]"
          />
          <kbd className="rounded-[var(--radius-sm)] border border-[var(--color-border)] px-1.5 py-0.5 text-[10px] text-[var(--color-text-faint)]">Esc</kbd>
        </div>

        <ul id="palette-results" ref={listRef} role="listbox" className="max-h-[50vh] overflow-y-auto py-1.5">
          {results.length === 0 && (
            <li className="px-4 py-8 text-center text-[13px] text-[var(--color-text-faint)]">
              {loadingData ? 'กำลังโหลดข้อมูล…' : `ไม่พบ “${query}”`}
            </li>
          )}
          {results.map((item, i) => (
            <li
              key={item.id}
              id={`palette-${i}`}
              data-index={i}
              role="option"
              aria-selected={i === active}
              onMouseMove={() => setActive(i)}
              onClick={() => choose(item)}
              className={`mx-1.5 flex cursor-pointer items-center gap-3 rounded-[var(--radius-md)] px-3 py-2 ${i === active ? 'bg-[var(--color-accent-soft)]' : ''}`}
            >
              <span className="w-14 shrink-0 text-[10px] font-semibold uppercase tracking-wide text-[var(--color-text-faint)] font-ibm">
                {showingRecent && recentSet.has(item.id) ? 'ล่าสุด' : KIND_LABEL[item.kind]}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-[13px] font-medium ${i === active ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-text)]'}`}>{item.label}</p>
                {item.hint && <p className="truncate text-[11px] text-[var(--color-text-faint)]">{item.hint}</p>}
              </div>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-4 border-t border-[var(--color-border-soft)] px-4 py-2 text-[11px] text-[var(--color-text-faint)]">
          <span>↑↓ เลือก</span>
          <span>Enter เปิด</span>
          <span className="ml-auto">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  )
}
