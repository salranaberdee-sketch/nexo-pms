'use client'

import { useEffect, useState, useMemo } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useCan } from '@/lib/profile-context'
import ProfilePicker from './ProfilePicker'
import SearchInput from './SearchInput'
import { EmptyStateBlock, CardSkeleton } from './TableState'
import InlinePersonPicker, { type ProfileOption } from './InlinePersonPicker'
import { showToast } from './Toast'
import Modal, { Field, ConfirmModal } from './Modal'
import { inputCls, selectCls, btnPrimary, btnSecondary, btnDanger, sectionLabelCls, pagePadCls, dateInputCls } from '@/lib/cx'
import { useSettings } from '@/lib/app-settings'
import AdsSettingsPanel from './AdsSettingsPanel'
import { IconPlus, IconPencil, IconTrash } from '@/lib/icons'
import { formatMonthTH } from '@/lib/utils'
import PageHeader from './PageHeader'
import type { Tables } from '@/src/types/database'

// ─────────────────────────────────────────────────────────────
//  CSS Variable Tokens (Design System v2.0)
// ─────────────────────────────────────────────────────────────
const V = {
  // Text colors
  text: 'var(--color-text)',
  textMuted: 'var(--color-text-muted)',
  textFaint: 'var(--color-text-faint)',
  // Surface colors
  canvas: 'var(--color-canvas)',
  surface: 'var(--color-surface)',
  surfaceRaised: 'var(--color-surface-raised)',
  // Border colors
  border: 'var(--color-border)',
  borderSoft: 'var(--color-border-soft)',
  // Accent colors
  accent: 'var(--color-accent)',
  accentSoft: 'var(--color-accent-soft)',
  accentText: 'var(--color-accent-text)',
  accentHover: 'var(--color-accent-hover)',
  // Semantic colors
  success: 'var(--color-success)',
  successSoft: 'var(--color-success-soft)',
  warning: 'var(--color-warning)',
  warningSoft: 'var(--color-warning-soft)',
  danger: 'var(--color-danger)',
  dangerSoft: 'var(--color-danger-soft)',
  info: 'var(--color-info)',
  infoSoft: 'var(--color-info-soft)',
  purple: 'var(--color-purple)',
  purpleSoft: 'var(--color-purple-soft)',
  // Border radius
  radiusSm: 'var(--radius-sm)',
  radiusMd: 'var(--radius-md)',
  radiusLg: 'var(--radius-lg)',
  // Shadows
  shadowSm: 'var(--shadow-sm)',
  shadowMd: 'var(--shadow-md)',
} as const

type Ad = Tables<'ads'>
type Product = Tables<'products'>
type Content = Tables<'contents'>

const EMPTY_ADD_FORM = {
  product_id: '', month: '', campaign_name: '', channel: '',
  budget_approved: '', budget_allocated: '', content_ref: '',
  content_id: '',
  managed_by: '', managed_by_id: '', start_date: '', end_date: '', result_notes: '',
}

export default function Ads() {
  const [ads, setAds]               = useState<Ad[]>([])
  const [products, setProducts]     = useState<Product[]>([])
  const [contents, setContents]     = useState<Content[]>([])
  const [adContentsMap, setAdContentsMap] = useState<Map<number, number[]>>(new Map()) // ad_id → content_ids[]
  const [profileOptions, setProfileOptions] = useState<ProfileOption[]>([])
  const [loading, setLoading]       = useState(true)
  const [loadError, setLoadError]   = useState('')
  const [search, setSearch]         = useState('')
  const [filterMonth, setFilterMonth] = useState('all')

  // Add modal
  const [showAdd, setShowAdd] = useState(false)
  const [saving, setSaving]   = useState(false)
  const [addError, setAddError] = useState('')
  const [addForm, setAddForm] = useState({ ...EMPTY_ADD_FORM })

  // Edit modal
  const [editingRow, setEditingRow] = useState<any | null>(null)
  // Content links of the ad being edited (ad_contents rows). origLinks = what the DB had when the dialog opened.
  const [editLinks, setEditLinks] = useState<{ content_id: number; pct: number }[]>([])
  const [origLinks, setOrigLinks] = useState<{ content_id: number; pct: number }[]>([])
  const [linksReady, setLinksReady] = useState(false)
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError]   = useState('')
  const [editVal, setEditVal] = useState({
    product_id: '', month: '', campaign_name: '', channel: '',
    budget_approved: '', budget_adjustment: '', budget_allocated: '',
    content_ref: '', content_id: '',
    managed_by: '', managed_by_id: '',
    start_date: '', end_date: '', next_action: '',
    reach: '', clicks: '', leads: '', budget_spent: '', sales_amount: '', result_notes: '',
  })

  // Delete confirm
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  const canInsert = useCan('insert', 'ads')
  const canUpdate = useCan('update', 'ads')
  const canDelete = useCan('delete', 'ads')
  const supabase = createClient()
  const { channels: settingChannels, defaultChannel } = useSettings()

  async function load() {
    setLoadError('')
    const [a, p, c, ac, pr] = await Promise.all([
      supabase
        .from('ads')
        .select('id, product_id, month, campaign_name, channel, content_ref, managed_by, managed_by_id, budget_approved, budget_adjustment, budget_allocated, budget_spent, budget_total, budget_remaining, reach, clicks, leads, cpl, roas, sales_amount, sales_source, result_notes, next_action, start_date, end_date, created_at')
        .order('month', { ascending: false }).order('product_id'),
      supabase.from('products').select('product_id, name'),
      supabase.from('contents').select('id, product_id, seq, title, status').order('product_id').order('seq'),
      supabase.from('ad_contents').select('ad_id, content_id'),
      supabase.from('profiles').select('id, name, role').eq('approval_status', 'approved').order('name'),
    ])
    if (a.error) { setLoadError(a.error.message); setLoading(false); return }
    setAds(a.data || [])
    setProducts(p.data || [])
    setContents(c.data || [])
    // Build ad_id → content_ids map
    const map = new Map<number, number[]>()
    for (const row of (ac.data || [])) {
      const list = map.get(row.ad_id) || []
      list.push(row.content_id)
      map.set(row.ad_id, list)
    }
    setAdContentsMap(map)
    setProfileOptions(pr.data || [])
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  // ── Add ──────────────────────────────────────────────────────
  async function saveAdd() {
    setSaving(true); setAddError('')
    const { data: newAd, error: insErr } = await supabase.from('ads').insert([{
      product_id:      addForm.product_id,
      month:           addForm.month,
      campaign_name:   addForm.campaign_name,
      channel:         addForm.channel,
      budget_approved: Number(addForm.budget_approved) || 0,
      budget_allocated: Number(addForm.budget_allocated) || 0,
      // Keep content_ref as legacy display; ad_contents is the FK source of truth
      content_ref:     addForm.content_ref,
      managed_by:      addForm.managed_by,
      managed_by_id:   addForm.managed_by_id || null,
      start_date:      addForm.start_date || null,
      end_date:        addForm.end_date || null,
      result_notes:    addForm.result_notes,
    }]).select('id').single()
    if (insErr || !newAd) { setAddError(insErr?.message || 'เพิ่มไม่สำเร็จ'); setSaving(false); return }

    // Link content via ad_contents if a content was selected
    if (addForm.content_id) {
      const { error: acErr } = await supabase.from('ad_contents').insert([{
        ad_id: newAd.id,
        content_id: Number(addForm.content_id),
        attribution_pct: 100,
      }])
      if (acErr) showToast(`เพิ่มแคมเปญแล้ว แต่ link Content ไม่สำเร็จ: ${acErr.message}`, 'error')
    }

    setShowAdd(false)
    setAddForm({ ...EMPTY_ADD_FORM })
    await load()
    setSaving(false)
    showToast('เพิ่มแคมเปญแล้ว')
  }

  // ── Edit ─────────────────────────────────────────────────────
  function openEdit(a: any) {
    // Find linked content (first one if multiple)
    const linkedContentIds = adContentsMap.get(a.id) || []
    const linkedContentId = linkedContentIds.length > 0 ? String(linkedContentIds[0]) : ''

    setEditingRow(a)
    setEditVal({
      product_id:       a.product_id || '',
      month:            a.month || '',
      campaign_name:    a.campaign_name || '',
      channel:          a.channel || '',
      budget_approved:  String(a.budget_approved ?? 0),
      budget_adjustment: String(a.budget_adjustment ?? 0),
      budget_allocated: String(a.budget_allocated ?? 0),
      content_ref:      a.content_ref || '',
      content_id:       linkedContentId,
      managed_by:       a.managed_by || '',
      managed_by_id:    a.managed_by_id || '',
      start_date:       a.start_date || '',
      end_date:         a.end_date || '',
      next_action:      a.next_action || '',
      reach:            String(a.reach ?? 0),
      clicks:           String(a.clicks ?? 0),
      leads:            String(a.leads ?? 0),
      budget_spent:     String(a.budget_spent ?? 0),
      sales_amount:     String(a.sales_amount ?? 0),
      result_notes:     a.result_notes || '',
    })
    setEditError('')
    setEditLinks([]); setOrigLinks([]); setLinksReady(false)
    supabase.from('ad_contents').select('content_id, attribution_pct').eq('ad_id', a.id).then(({ data, error }: { data: { content_id: number | string; attribution_pct: number | string | null }[] | null; error: unknown }) => {
      if (error) return   // linksReady stays false → links are left untouched on save
      const rows = (data || []).map(r => ({ content_id: Number(r.content_id), pct: Number(r.attribution_pct ?? 100) }))
      setEditLinks(rows); setOrigLinks(rows); setLinksReady(true)
    })
  }

  // Generated columns (budget_remaining, cpl, roas) recompute in DB → full reload
  async function saveEdit() {
    if (!editingRow) return
    setSavingEdit(true); setEditError('')

    // Find the linked content from contents list (for content_ref display name)
    const firstLinkId = linksReady ? editLinks[0]?.content_id : (editVal.content_id ? Number(editVal.content_id) : undefined)
    const linkedContent = firstLinkId ? contents.find(c => c.id === firstLinkId) : null
    const contentRefDisplay = linkedContent ? `#${linkedContent.seq} ${linkedContent.title}` : editVal.content_ref

    const { error: updErr } = await supabase.from('ads').update({
      product_id:        editVal.product_id,
      month:             editVal.month,
      campaign_name:     editVal.campaign_name,
      channel:           editVal.channel,
      budget_approved:   Number(editVal.budget_approved) || 0,
      budget_adjustment: Number(editVal.budget_adjustment) || 0,
      budget_allocated:  Number(editVal.budget_allocated) || 0,
      content_ref:       contentRefDisplay,
      managed_by:        editVal.managed_by,
      managed_by_id:     editVal.managed_by_id || null,
      start_date:        editVal.start_date || null,
      end_date:          editVal.end_date || null,
      next_action:       editVal.next_action,
      reach:             Number(editVal.reach) || 0,
      clicks:            Number(editVal.clicks) || 0,
      leads:             Number(editVal.leads) || 0,
      budget_spent:      Number(editVal.budget_spent) || 0,
      // When revenue is computed from Orders the DB owns it — never overwrite from this form
      ...(editingRow.sales_source === 'orders' ? {} : { sales_amount: Number(editVal.sales_amount) || 0 }),
      result_notes:      editVal.result_notes,
    }).eq('id', editingRow.id)

    if (updErr) { setEditError(updErr.message); setSavingEdit(false); return }

    // Sync ad_contents by diff against what was loaded: only removed / added / re-weighted
    // links are touched, so an unrelated edit can never wipe a multi-content attribution split.
    if (linksReady) {
      const failures: string[] = []
      const keep = new Set(editLinks.map(l => l.content_id))
      const removedIds = origLinks.filter(l => !keep.has(l.content_id)).map(l => l.content_id)
      if (removedIds.length > 0) {
        const { data: del, error: delErr } = await supabase
          .from('ad_contents').delete().eq('ad_id', editingRow.id).in('content_id', removedIds).select('id')
        if (delErr || !del || del.length < removedIds.length) failures.push(delErr?.message || 'ไม่มีสิทธิ์ลบ link เดิม')
      }
      for (const l of editLinks) {
        const before = origLinks.find(o => o.content_id === l.content_id)
        if (!before) {
          const { error: insErr } = await supabase.from('ad_contents').insert([{ ad_id: editingRow.id, content_id: l.content_id, attribution_pct: l.pct }])
          if (insErr) failures.push(insErr.message)
        } else if (before.pct !== l.pct) {
          const { data: upd, error: updLinkErr } = await supabase
            .from('ad_contents').update({ attribution_pct: l.pct }).eq('ad_id', editingRow.id).eq('content_id', l.content_id).select('id')
          if (updLinkErr || !upd || upd.length === 0) failures.push(updLinkErr?.message || 'ไม่มีสิทธิ์แก้ % ของ link')
        }
      }
      if (failures.length > 0) showToast(`บันทึกแล้ว แต่ปรับ link Content ไม่สำเร็จ: ${failures[0]}`, 'error')
    }

    setSavingEdit(false)
    setEditingRow(null)
    await load()   // reload to get updated generated cols (budget_remaining, cpl, roas)
    showToast('บันทึกแคมเปญแล้ว')
  }

  // ── Delete ────────────────────────────────────────────────────
  async function deleteRow(id: number) {
    setDeleting(true)
    const { error: delErr } = await supabase.from('ads').delete().eq('id', id)
    setDeleting(false)
    if (delErr) { showToast(delErr.message, 'error'); return }
    setConfirmDelete(null)
    setAds(prev => prev.filter(a => a.id !== id))
    showToast('ลบแคมเปญแล้ว')
  }

  // ── Inline manager ────────────────────────────────────────────
  async function updateManager(id: number, managed_by_id: string, managed_by: string) {
    // Call supabase first, then update state
    const { error: updErr } = await supabase.from('ads').update({
      managed_by_id: managed_by_id || null, managed_by,
    }).eq('id', id)
    if (updErr) { showToast(updErr.message, 'error'); return }
    setAds(prev => prev.map(a => a.id === id ? { ...a, managed_by_id, managed_by } : a))
  }

  // ── Aggregates ────────────────────────────────────────────────
  const months = useMemo(() => Array.from(new Set(ads.map(a => a.month).filter(Boolean))).sort().reverse(), [ads])
  const totalBudget = useMemo(() => ads.reduce((s, r) => s + Number(r.budget_total ?? 0), 0), [ads])
  const totalSpent  = useMemo(() => ads.reduce((s, r) => s + Number(r.budget_spent), 0), [ads])
  const totalLeads  = useMemo(() => ads.reduce((s, r) => s + Number(r.leads), 0), [ads])
  const totalReach  = useMemo(() => ads.reduce((s, r) => s + Number(r.reach), 0), [ads])
  const spentPct    = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0

  // Date range filter
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo]     = useState('')

  const filtered = useMemo(() => {
    let list = filterMonth === 'all' ? ads : ads.filter(a => a.month === filterMonth)
    if (dateFrom) list = list.filter(a => a.start_date && a.start_date >= dateFrom)
    if (dateTo)   list = list.filter(a => a.start_date && a.start_date <= dateTo)
    if (!search) return list
    const q = search.toLowerCase()
    return list.filter(a =>
      (a.product_id || '').toLowerCase().includes(q)
      || (a.campaign_name || '').toLowerCase().includes(q)
      || (a.channel || '').toLowerCase().includes(q),
    )
  }, [ads, search, filterMonth, dateFrom, dateTo])

  // Pagination — reset when filters change
  const [visibleCount, setVisibleCount] = useState(10)
  useEffect(() => { setVisibleCount(10) }, [search, filterMonth, dateFrom, dateTo])
  const addFilteredContents = useMemo(
    () => contents.filter(c => !addForm.product_id || c.product_id === addForm.product_id),
    [contents, addForm.product_id],
  )
  const editFilteredContents = useMemo(
    () => contents.filter(c => !editVal.product_id || c.product_id === editVal.product_id),
    [contents, editVal.product_id],
  )

  // Content dropdown filtered by product
  const contentMap = useMemo(() => new Map(contents.map(c => [c.id, c])), [contents])

  // Tab: sync with ?tab= URL param
  const searchParams = useSearchParams()
  const router = useRouter()
  const activeTab: 'list' | 'settings' = searchParams.get('tab') === 'settings' ? 'settings' : 'list'
  function setActiveTab(tab: 'list' | 'settings') {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === 'list') params.delete('tab')
    else params.set('tab', tab)
    router.replace(`/ads?${params.toString()}`)
  }

  return (
    <div className={pagePadCls}>

      {/* ── Page header ── */}
      <PageHeader
        eyebrow="การตลาด"
        title="Ads"
        action={activeTab === 'list' && canInsert ? (
          <button onClick={() => { setAddForm({ ...EMPTY_ADD_FORM }); setAddError(''); setShowAdd(true) }}
            className={btnPrimary}>
            <IconPlus />เพิ่มแคมเปญ
          </button>
        ) : undefined}
      />

      {/* ── Tabs ───────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-[var(--color-border-soft)]">
        <button onClick={() => setActiveTab('list')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] duration-150 ${activeTab === 'list' ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]' : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
          รายการแคมเปญ
        </button>
        <button onClick={() => setActiveTab('settings')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] duration-150 ${activeTab === 'settings' ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]' : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
          ตั้งค่า
        </button>
      </div>

      {/* ── Tab: รายการ ────────────────────────────────────── */}
      {activeTab === 'list' && (<>
      {loadError && (
        <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
          <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {loadError}</span>
          <button onClick={load} className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0">ลองใหม่</button>
        </div>
      )}

      {/* ── Summary cards ─────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(
          [
            { label: 'งบทั้งหมด',   value: `฿${totalBudget.toLocaleString()}`, meta: `${ads.length} campaigns`, color: 'bg-[var(--color-accent-soft)]' },
            { label: 'ใช้จ่ายแล้ว', value: `฿${totalSpent.toLocaleString()}`,  meta: `${spentPct}% ของงบ`,    color: 'bg-[var(--color-warning)]' },
            { label: 'Reach รวม',   value: totalReach.toLocaleString(),         meta: 'impressions',              color: 'bg-[var(--color-info)]' },
            { label: 'Leads รวม',   value: totalLeads.toLocaleString(),         meta: 'leads',                    color: 'bg-[var(--color-purple)]' },
          ] as const
        ).map(({ label, value, meta, color }) => (
          <div key={label} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] p-5 shadow-sm relative overflow-hidden">
            <div className={`absolute top-0 left-0 right-0 h-0.5 ${color}`} />
            <p className="text-xs text-[var(--color-text-faint)] mb-2.5 mt-1">{label}</p>
            <p className="text-2xl font-semibold text-[var(--color-text)] leading-none">{value}</p>
            <p className="text-xs text-[var(--color-text-faint)] mt-2">{meta}</p>
          </div>
        ))}
      </div>

      {/* ── Table ─────────────────────────────────────────────── */}
      {/* ── Toolbar: search + filters + count ─────────────────── */}
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="ค้นหาแคมเปญ, Product, ช่องทาง..." />
          {months.length > 0 && (
            <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)}
              className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] text-[var(--color-text)] shrink-0">
              <option value="all">ทุกเดือน</option>
              {months.map(m => <option key={m} value={m}>{formatMonthTH(m)} ({m})</option>)}
            </select>
          )}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className={dateInputCls} />
            <span className="text-xs text-[var(--color-text-faint)]">–</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className={dateInputCls} />
            {(dateFrom || dateTo) && (
              <button onClick={() => { setDateFrom(''); setDateTo('') }}
                className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] px-2 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--color-danger-soft)] transition-colors">ล้างวันที่ ✕</button>
            )}
          </div>
        </div>
        <span className="text-xs text-[var(--color-text-faint)] whitespace-nowrap tabular-nums">{filtered.length} แคมเปญ</span>
      </div>

      {/* ── Campaign card grid (desktop + mobile) ────────────────── */}
      {loading ? (
        <CardSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)]">
          <EmptyStateBlock message="ยังไม่มีแคมเปญ" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger-card">
          {filtered.slice(0, visibleCount).map(a => {
            const allocated = Number(a.budget_allocated || 0)
            const spent = Number(a.budget_spent || 0)
            const spentPctRow = allocated > 0 ? Math.round(spent / allocated * 100) : 0
            const over = spent > allocated
            const roas = Number(a.roas || 0)
            const roasColor = roas >= 2 ? 'text-[var(--color-success)] font-semibold' : roas >= 1 ? 'text-[var(--color-text)]' : roas > 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'
            const linkedContentIds = adContentsMap.get(a.id) || []
            const linkedContent = linkedContentIds.length > 0 ? contentMap.get(linkedContentIds[0]) : null
            const contentDisplay = linkedContent ? `#${linkedContent.seq} ${linkedContent.title}` : a.content_ref || null
            return (
              <div key={a.id}
                className={`bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border p-5 flex flex-col gap-4 hover:shadow-[var(--shadow-sm)] transition-[border-color,box-shadow] duration-150
                  ${over ? 'border-[var(--color-danger)]/40' : 'border-[var(--color-border-soft)] hover:border-[var(--color-accent-ring)]'}`}>

                {/* ── Header ── */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-[15px] text-[var(--color-text)] leading-snug truncate" title={a.campaign_name}>{a.campaign_name}</p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <span className="font-mono text-xs text-[var(--color-text-faint)]">{a.product_id}</span>
                      <span className="text-xs text-[var(--color-text-faint)]">· {a.month}</span>
                      {a.channel && <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] border border-[var(--color-border-soft)] px-1.5 py-0.5 rounded-[var(--radius-sm)]">{a.channel}</span>}
                    </div>
                    {contentDisplay && (
                      <div className="flex items-center gap-1.5 mt-1.5">
                        <p className="text-xs text-[var(--color-accent-text)] truncate max-w-[200px]">{contentDisplay}</p>
                        {linkedContent && (
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-medium shrink-0
                            ${linkedContent.status === 'โพสต์แล้ว' ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                              : linkedContent.status === 'รอผลิต' ? 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'
                              : 'bg-[var(--color-info-soft)] text-[var(--color-info)]'}`}>
                            {linkedContent.status}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {canUpdate && (
                      <button onClick={() => openEdit(a)} title="บันทึกผล" className="p-2 text-[var(--color-text-faint)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-accent-soft)] rounded-[var(--radius-sm)] transition-colors">
                        <IconPencil />
                      </button>
                    )}
                    {canDelete && (
                      <button onClick={() => setConfirmDelete(a.id)} title="ลบ" className="p-2 text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] rounded-[var(--radius-sm)] transition-colors">
                        <IconTrash />
                      </button>
                    )}
                  </div>
                </div>

                {/* ── Manager ── */}
                <InlinePersonPicker value={a.managed_by_id || ''} display={a.managed_by || ''}
                  profiles={profileOptions} disabled={!canUpdate}
                  onChange={(id, name) => updateManager(a.id, id, name)} />

                {/* ── Budget bar ── */}
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[var(--color-text-muted)]">ใช้จ่าย <span className={`font-semibold ${over ? 'text-[var(--color-danger)]' : 'text-[var(--color-text)]'}`}>฿{spent.toLocaleString()}</span></span>
                    <span className="text-[var(--color-text-faint)]">จัดสรร ฿{allocated.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)]">
                    <div className={`h-full rounded-full transition-all ${over ? 'bg-[var(--color-danger)]' : spentPctRow >= 80 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-accent)]'}`}
                      style={{ width: `${Math.min(spentPctRow, 100)}%` }} />
                  </div>
                  <div className="flex justify-between text-xs mt-1">
                    <span className="text-[var(--color-text-faint)]">งบอนุมัติ ฿{Number(a.budget_total ?? 0).toLocaleString()}</span>
                    <span className="text-[var(--color-success)] font-medium">คงเหลือ ฿{Number(a.budget_remaining).toLocaleString()}</span>
                  </div>
                  {over && <p className="text-xs text-[var(--color-danger)] font-semibold mt-1">⚠ เกินงบที่จัดสรร</p>}
                </div>

                {/* ── Metrics grid ── */}
                <div className="grid grid-cols-3 gap-x-3 gap-y-2.5 text-xs">
                  <div>
                    <p className="text-[var(--color-text-faint)]">Reach</p>
                    <p className="text-[var(--color-text-muted)] font-medium tabular-nums">{Number(a.reach).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-[var(--color-text-faint)]">Clicks</p>
                    <p className="text-[var(--color-text-muted)] font-medium tabular-nums">{Number(a.clicks).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-[var(--color-text-faint)]">Leads</p>
                    <p className="text-[var(--color-info)] font-semibold tabular-nums">{Number(a.leads).toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-[var(--color-text-faint)]">CPL</p>
                    <p className="text-[var(--color-text-muted)] font-medium tabular-nums">{Number(a.cpl) > 0 ? `฿${Math.round(Number(a.cpl)).toLocaleString()}` : '—'}</p>
                  </div>
                  <div>
                    <p className="text-[var(--color-text-faint)]">ROAS</p>
                    <p className={`font-medium tabular-nums ${roasColor}`}>{roas > 0 ? `${roas.toFixed(2)}×` : '—'}</p>
                  </div>
                  <div>
                    <p className="text-[var(--color-text-faint)]">ยอดขาย Ads{(a as { sales_source?: string }).sales_source === 'orders' ? ' · จาก Orders' : ''}</p>
                    <p className="text-[var(--color-success)] font-medium tabular-nums">{Number(a.sales_amount) > 0 ? `฿${Number(a.sales_amount).toLocaleString()}` : '—'}</p>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* ── Pagination ────────────────────────────────────────── */}
      {visibleCount < filtered.length && (
        <div className="text-center">
          <button onClick={() => setVisibleCount(v => v + 10)}
            className="text-sm text-[var(--color-accent-text)] font-medium px-4 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-accent-soft)] transition-colors">
            ดูเพิ่มเติม ({filtered.length - visibleCount} รายการ)
          </button>
        </div>
      )}

      {/* ── DELETE confirm ─────────────────────────────────────── */}
      <ConfirmModal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteRow(confirmDelete!)}
        loading={deleting}
        title="ยืนยันลบแคมเปญ"
        message={(() => {
          const target = ads.find(a => a.id === confirmDelete)
          return <><strong>{target?.campaign_name}</strong> ({target?.product_id}) จะถูกลบถาวร</>
        })()}
      />

      {/* ── ADD modal ──────────────────────────────────────────── */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="เพิ่มแคมเปญโฆษณาใหม่" width="max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Product" required>
            <select value={addForm.product_id}
              onChange={e => setAddForm({ ...addForm, product_id: e.target.value, content_id: '' })}
              className={selectCls}>
              <option value="">เลือก Product</option>
              {products.map(p => <option key={p.product_id} value={p.product_id}>{p.product_id} — {p.name}</option>)}
            </select>
          </Field>
          <Field label="เดือน" hint="รูปแบบ YYYY-MM เช่น 2026-11" required>
            <input placeholder="2026-11" value={addForm.month} onChange={e => setAddForm({ ...addForm, month: e.target.value })} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ชื่อแคมเปญ" required>
              <input placeholder="ชื่อแคมเปญ" value={addForm.campaign_name} onChange={e => setAddForm({ ...addForm, campaign_name: e.target.value })} className={inputCls} />
            </Field>
          </div>
          <Field label="ช่องทาง">
            <select value={addForm.channel || defaultChannel}
              onChange={e => setAddForm({ ...addForm, channel: e.target.value })}
              className={selectCls}>
              {settingChannels.map(ch => <option key={ch} value={ch}>{ch}</option>)}
            </select>
          </Field>
          <Field label="งบที่อนุมัติ (฿)">
            <input type="number" placeholder="0" value={addForm.budget_approved} onChange={e => setAddForm({ ...addForm, budget_approved: e.target.value })} className={inputCls} />
          </Field>
          <Field label="งบจัดสรร (฿)">
            <input type="number" placeholder="0" value={addForm.budget_allocated} onChange={e => setAddForm({ ...addForm, budget_allocated: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Content ที่ใช้" hint="เลือก content ที่โฆษณาชิ้นนี้ใช้ (สำหรับ ROI tracking)">
            <select value={addForm.content_id} onChange={e => setAddForm({ ...addForm, content_id: e.target.value })} className={selectCls}>
              <option value="">— ไม่ระบุ</option>
              {addFilteredContents.map(c => (
                <option key={c.id} value={c.id}>#{c.seq} {c.title}</option>
              ))}
            </select>
          </Field>
          <Field label="ผู้ดูแล">
            <ProfilePicker value={addForm.managed_by_id} profiles={profileOptions}
              onChange={(id, name) => setAddForm({ ...addForm, managed_by_id: id, managed_by: name })} placeholder="เลือกผู้ดูแล" />
          </Field>
          <Field label="วันเริ่มต้น">
            <input type="date" value={addForm.start_date} onChange={e => setAddForm({ ...addForm, start_date: e.target.value })} className={inputCls} />
          </Field>
          <Field label="วันสิ้นสุด">
            <input type="date" value={addForm.end_date} onChange={e => setAddForm({ ...addForm, end_date: e.target.value })} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="หมายเหตุ">
              <input placeholder="หมายเหตุเพิ่มเติม" value={addForm.result_notes} onChange={e => setAddForm({ ...addForm, result_notes: e.target.value })} className={inputCls} />
            </Field>
          </div>
        </div>
        {addError && <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5 mt-4">{addError}</p>}
        <div className="flex gap-2 mt-6">
          <button onClick={saveAdd} disabled={saving || !addForm.product_id || !addForm.campaign_name || !addForm.month}
            className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] transition-colors">
            {saving ? 'กำลังบันทึก...' : 'บันทึก'}
          </button>
          <button onClick={() => setShowAdd(false)} className="px-5 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">ยกเลิก</button>
        </div>
      </Modal>

      {/* ── EDIT / บันทึกผล modal ──────────────────────────────── */}
      <Modal open={!!editingRow} onClose={() => setEditingRow(null)} title={`แก้ไขแคมเปญ — ${editingRow?.campaign_name}`} width="max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* ── ข้อมูลแคมเปญ ── */}
          <Field label="Product" required>
            <select value={editVal.product_id}
              onChange={e => { setEditVal(v => ({ ...v, product_id: e.target.value, content_id: '' })); setEditLinks([]) }}
              className={selectCls}>
              <option value="">เลือก Product</option>
              {products.map(p => <option key={p.product_id} value={p.product_id}>{p.product_id} — {p.name}</option>)}
            </select>
          </Field>
          <Field label="เดือน" hint="รูปแบบ YYYY-MM เช่น 2026-11" required>
            <input placeholder="2026-11" value={editVal.month} onChange={e => setEditVal(v => ({ ...v, month: e.target.value }))} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ชื่อแคมเปญ" required>
              <input placeholder="ชื่อแคมเปญ" value={editVal.campaign_name} onChange={e => setEditVal(v => ({ ...v, campaign_name: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <Field label="ช่องทาง">
            <select value={editVal.channel || defaultChannel}
              onChange={e => setEditVal(v => ({ ...v, channel: e.target.value }))}
              className={selectCls}>
              {settingChannels.map(ch => <option key={ch} value={ch}>{ch}</option>)}
            </select>
          </Field>
          <Field label="Content ที่ใช้" hint="ผูกได้หลายชิ้น แต่ละชิ้นกำหนด % การนับผลได้">
            <div className="space-y-1.5">
              {!linksReady && <p className="text-xs text-[var(--color-text-faint)]">กำลังโหลด link…</p>}
              {editLinks.map(l => {
                const c = contents.find(x => x.id === l.content_id)
                return (
                  <div key={l.content_id} className="flex items-center gap-2">
                    <span className="flex-1 text-sm truncate">{c ? `#${c.seq} ${c.title}` : `Content ${l.content_id}`}</span>
                    <input type="number" min="0" max="100" value={l.pct}
                      onChange={e => setEditLinks(ls => ls.map(x => x.content_id === l.content_id ? { ...x, pct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) } : x))}
                      className={`${inputCls} !w-20`} aria-label="เปอร์เซ็นต์การนับผล" />
                    <span className="text-xs text-[var(--color-text-faint)]">%</span>
                    <button type="button" onClick={() => setEditLinks(ls => ls.filter(x => x.content_id !== l.content_id))}
                      className="text-xs text-[var(--color-danger)] px-1" aria-label="เอา content ออก">✕</button>
                  </div>
                )
              })}
              <select value="" disabled={!linksReady}
                onChange={e => { const id = Number(e.target.value); if (id && !editLinks.some(x => x.content_id === id)) setEditLinks(ls => [...ls, { content_id: id, pct: 100 }]) }}
                className={selectCls}>
                <option value="">+ เพิ่ม content</option>
                {editFilteredContents.filter(c => !editLinks.some(x => x.content_id === c.id)).map(c => (
                  <option key={c.id} value={c.id}>#{c.seq} {c.title}</option>
                ))}
              </select>
            </div>
          </Field>
          <Field label="งบที่อนุมัติ (฿)">
            <input type="number" placeholder="0" value={editVal.budget_approved} onChange={e => setEditVal(v => ({ ...v, budget_approved: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ปรับงบเพิ่มเติม (฿)">
            <input type="number" placeholder="0" value={editVal.budget_adjustment} onChange={e => setEditVal(v => ({ ...v, budget_adjustment: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="งบจัดสรร (฿)">
            <input type="number" placeholder="0" value={editVal.budget_allocated} onChange={e => setEditVal(v => ({ ...v, budget_allocated: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ผู้ดูแล">
            <ProfilePicker value={editVal.managed_by_id} profiles={profileOptions}
              onChange={(id, name) => setEditVal(v => ({ ...v, managed_by_id: id, managed_by: name }))} placeholder="เลือกผู้ดูแล" />
          </Field>
          <Field label="วันเริ่มต้น">
            <input type="date" value={editVal.start_date} onChange={e => setEditVal(v => ({ ...v, start_date: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="วันสิ้นสุด">
            <input type="date" value={editVal.end_date} onChange={e => setEditVal(v => ({ ...v, end_date: e.target.value }))} className={inputCls} />
          </Field>

          {/* ── ผลลัพธ์ ── */}
          <div className="col-span-2 border-t border-[var(--color-border-soft)] pt-4 mt-1">
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-3">ผลลัพธ์แคมเปญ</p>
          </div>
          <Field label="Reach (impressions)">
            <input type="number" value={editVal.reach} onChange={e => setEditVal(v => ({ ...v, reach: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="Clicks">
            <input type="number" value={editVal.clicks} onChange={e => setEditVal(v => ({ ...v, clicks: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="Leads">
            <input type="number" value={editVal.leads} onChange={e => setEditVal(v => ({ ...v, leads: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ใช้จ่ายจริง (฿)">
            <input type="number" value={editVal.budget_spent} onChange={e => setEditVal(v => ({ ...v, budget_spent: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ยอดขายที่ได้จากแคมเปญ (฿)" hint={editingRow?.sales_source === 'orders' ? 'คำนวณอัตโนมัติจาก Orders ของ Lead ที่มาจากแคมเปญนี้' : 'กรอกเองได้จนกว่าจะมี Order ที่ผูกกับ Lead ของแคมเปญนี้'}>
            <input type="number" value={editVal.sales_amount} readOnly={editingRow?.sales_source === 'orders'} onChange={e => setEditVal(v => ({ ...v, sales_amount: e.target.value }))} className={`${inputCls} ${editingRow?.sales_source === 'orders' ? 'opacity-60 cursor-not-allowed' : ''}`} />
          </Field>
          <Field label="แผนถัดไป (Next Action)">
            <input placeholder="แผนการดำเนินงานถัดไป" value={editVal.next_action} onChange={e => setEditVal(v => ({ ...v, next_action: e.target.value }))} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="หมายเหตุ">
              <input placeholder="หมายเหตุเพิ่มเติม" value={editVal.result_notes} onChange={e => setEditVal(v => ({ ...v, result_notes: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <div className="col-span-2 bg-[var(--color-canvas)] rounded-[var(--radius-md)] px-4 py-3 text-xs text-[var(--color-text-muted)]">
            CPL และ ROAS จะคำนวณอัตโนมัติหลังบันทึก
          </div>
        </div>
        {editError && <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5 mt-4">{editError}</p>}
        <div className="flex gap-2 mt-6">
          <button onClick={saveEdit} disabled={savingEdit || !editVal.product_id || !editVal.campaign_name || !editVal.month}
            className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] transition-colors">
            {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
          </button>
          <button onClick={() => setEditingRow(null)} className="px-5 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">ยกเลิก</button>
        </div>
      </Modal>
      </>
      )}

      {/* ── Tab: ตั้งค่า ─────────────────────────────────────── */}
      {activeTab === 'settings' && <AdsSettingsPanel />}
    </div>
  )
}
