'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useCan } from '@/lib/profile-context'
import { useProfile } from '@/lib/profile-context'
import ProfilePicker from './ProfilePicker'
import MultiPersonPicker from './MultiPersonPicker'
import SearchInput from './SearchInput'
import { EmptyStateBlock, CardSkeleton } from './TableState'
import StatusSelect from './StatusSelect'
import { type ProfileOption } from './InlinePersonPicker'
import InlineMultiPersonPicker from './InlineMultiPersonPicker'
import { showToast } from './Toast'
import Modal, { Field, ConfirmModal } from './Modal'
import CategoryManager, { useCategories } from './CategoryManager'
import { useSettings } from '@/lib/app-settings'
import ProductSettingsPanel from './ProductSettingsPanel'
import { inputCls, selectCls, btnPrimary, btnSecondary, btnDanger, pillActive, pillInactive, pagePadCls, dateInputCls } from '@/lib/cx'
import { IconPlus, IconPencil, IconTrash, IconCopy } from '@/lib/icons'
import { productStatusStyle as statusStyle } from '@/lib/status-styles'
import PageHeader from './PageHeader'
import type { Tables } from '@/src/types/database'
import { useOfflineCache } from '@/lib/offline-cache'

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
  accentRing: 'var(--color-accent-ring)',
  // Semantic colors
  danger: 'var(--color-danger)',
  dangerSoft: 'var(--color-danger-soft)',
  // Border radius
  radiusSm: 'var(--radius-sm)',
  radiusMd: 'var(--radius-md)',
  radiusLg: 'var(--radius-lg)',
  // Shadows
  shadowSm: 'var(--shadow-sm)',
  shadowMd: 'var(--shadow-md)',
} as const

const STATUS_OPTIONS = ['กำลังพัฒนา', 'เตรียมเปิดตัว', 'เปิดขาย', 'หยุดขาย']

type Product = Tables<'products'>

const PID_RE = /^[A-Z]+-[A-Z]+-\d+$/

const EMPTY_FORM = {
  product_id: '', name: '', business_type: '', product_type: '',
  brand: '', owner: '', owner_id: '', extra_owner_ids: [] as string[], extra_owners: [] as string[], status: 'กำลังพัฒนา', notes: '', start_date: '',
}

export default function Products() {
  const [products, setProducts]             = useState<Product[]>([])
  const [profileOptions, setProfileOptions] = useState<ProfileOption[]>([])
  const [loading, setLoading]               = useState(true)
  const [loadError, setLoadError]           = useState('')
  const [showForm, setShowForm]             = useState(false)
  const [saving, setSaving]                 = useState(false)
  const [error, setError]                   = useState('')
  const [search, setSearch]                 = useState('')
  const [filterStatus, setFilterStatus]     = useState('all')
  const [editingId, setEditingId]           = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete]   = useState<number | null>(null)
  const [deleting, setDeleting]             = useState(false)
  const [cascadeCounts, setCascadeCounts]   = useState<{ contents: number; ads: number; sales: number } | null>(null)
  const [loadingCascade, setLoadingCascade] = useState(false)
  const [form, setForm]                     = useState({ ...EMPTY_FORM })
  const canInsert = useCan('insert', 'products')
  const canUpdate = useCan('update', 'products')
  const canDelete = useCan('delete', 'products')
  // product_features has its own RLS (editor can insert/update, manager can delete)
  const supabase = createClient()
  const me = useProfile()
  const idb = useOfflineCache()
  const CACHE_STORE = 'products'
  const CACHE_TTL   = 10 * 60 * 1000 // 10 min — products change less often than dashboard

  const [formFeatures, setFormFeatures] = useState<{ label: string; value: string }[]>([])
  const [formFeatLabel, setFormFeatLabel] = useState('')
  const [formFeatValue, setFormFeatValue] = useState('')

  const { categories, reload: reloadCategories } = useCategories()
  const { productTypes: settingProductTypes, brands: settingBrands } = useSettings()

  async function load() {
    setLoadError('')
    const [p, pr] = await Promise.all([
      supabase
        .from('products')
        .select('id, product_id, name, business_type, product_type, brand, owner, owner_id, extra_owner_ids, extra_owners, status, notes, start_date, created_at')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, name, role, brand_access').eq('approval_status', 'approved').order('name'),
    ])
    if (p.error) { setLoadError(p.error.message); setLoading(false); return }
    setProducts(p.data || [])
    setProfileOptions(pr.data || [])
    setLoading(false)
    // Persist fresh data to IDB
    idb?.set(CACHE_STORE, me.id, { products: p.data || [], profiles: pr.data || [] }).catch(() => {})
  }

  useEffect(() => {
    async function bootstrap() {
      const hit = await idb?.get<{ products: Product[]; profiles: ProfileOption[] }>(
        CACHE_STORE, me.id, CACHE_TTL
      )
      if (hit) {
        setProducts(hit.data.products || [])
        setProfileOptions(hit.data.profiles || [])
        setLoading(false)
        // If offline and cache fresh enough, skip network call
        if (!hit.stale && !navigator.onLine) return
      }
      load()
    }
    bootstrap()
  }, [idb])

  function resetForm() {
    setForm({ ...EMPTY_FORM })
    setEditingId(null)
    setError('')
    setFormFeatures([])
    setFormFeatLabel('')
    setFormFeatValue('')
  }

  function openAdd() { resetForm(); setShowForm(true) }

  function startEdit(p: Product) {
    setEditingId(p.id)
    setForm({ product_id: p.product_id || '', name: p.name || '', business_type: p.business_type || '',
      product_type: p.product_type || '', brand: p.brand || '', owner: p.owner || '',
      owner_id: p.owner_id || '',
      extra_owner_ids: p.extra_owner_ids || [],
      extra_owners:    p.extra_owners    || [],
      status: p.status || 'กำลังพัฒนา', notes: p.notes || '',
      start_date: p.start_date || '' })
    setError('')
    setFormFeatLabel('')
    setFormFeatValue('')
    supabase
      .from('product_features')
      .select('label, value, sort_order')
      .eq('product_id', p.product_id)
      .order('sort_order')
      .order('id')
      .then((res: { data: { label: string; value: string; sort_order: number }[] | null }) => {
        setFormFeatures((res.data || []).map(f => ({ label: f.label, value: f.value })))
      })
    setShowForm(true)
  }

  async function save() {
    setSaving(true); setError('')
    if (!editingId && !PID_RE.test(form.product_id)) {
      setError('Product ID ต้องเป็นรูปแบบ XXX-YYY-NNN เช่น MED-PSY-002')
      setSaving(false); return
    }

    const pid = editingId
      ? products.find(p => p.id === editingId)?.product_id
      : form.product_id

    if (editingId) {
      const { error: updErr } = await supabase.from('products').update({
        name: form.name, business_type: form.business_type, product_type: form.product_type,
        brand: form.brand, owner: form.owner, owner_id: form.owner_id || null,
        extra_owner_ids: form.extra_owner_ids,
        extra_owners:    form.extra_owners,
        status: form.status, notes: form.notes, start_date: form.start_date || null,
      }).eq('id', editingId)
      if (updErr) { setError(updErr.message); setSaving(false); return }
    } else {
      const { error: insErr } = await supabase.from('products').insert([{
        ...form,
        owner_id: form.owner_id || null,
        extra_owner_ids: form.extra_owner_ids,
        extra_owners:    form.extra_owners,
        start_date: form.start_date || null,
      }])
      if (insErr) { setError(insErr.message); setSaving(false); return }
    }

    if (pid) {
      const { error: delFeatErr } = await supabase.from('product_features').delete().eq('product_id', pid)
      if (delFeatErr) {
        showToast(`บันทึกสินค้าแล้ว แต่ลบ features เก่าไม่สำเร็จ: ${delFeatErr.message}`, 'error')
      } else if (formFeatures.length > 0) {
        const rows = formFeatures
          .filter(f => f.label.trim())
          .map((f, i) => ({ product_id: pid, label: f.label.trim(), value: f.value.trim(), sort_order: i }))
        if (rows.length > 0) {
          const { error: insFeatErr } = await supabase.from('product_features').insert(rows)
          if (insFeatErr) showToast(`บันทึกสินค้าแล้ว แต่บันทึก features ไม่สำเร็จ: ${insFeatErr.message}`, 'error')
        }
      }
    }

    showToast(editingId ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มสินค้าแล้ว')
    setShowForm(false); resetForm(); await load(); setSaving(false)
  }

  async function deleteRow(id: number) {
    setDeleting(true)
    const { error: delErr } = await supabase.from('products').delete().eq('id', id)
    setDeleting(false)
    if (delErr) { showToast(delErr.message, 'error'); return }
    setConfirmDelete(null)
    setCascadeCounts(null)
    setProducts(prev => prev.filter(p => p.id !== id))
    showToast('ลบสินค้าแล้ว')
  }

  async function openDeleteConfirm(id: number) {
    const product = products.find(p => p.id === id)
    if (!product) return
    setConfirmDelete(id)
    setCascadeCounts(null)
    setLoadingCascade(true)
    const [cRes, aRes, sRes] = await Promise.all([
      supabase.from('contents').select('id', { count: 'exact', head: true }).eq('product_id', product.product_id),
      supabase.from('ads').select('id', { count: 'exact', head: true }).eq('product_id', product.product_id),
      supabase.from('sales').select('id', { count: 'exact', head: true }).eq('product_id', product.product_id),
    ])
    setLoadingCascade(false)
    setCascadeCounts({
      contents: cRes.count ?? 0,
      ads:      aRes.count ?? 0,
      sales:    sRes.count ?? 0,
    })
  }

  async function updateStatus(id: number, status: string) {
    const { error: updErr } = await supabase.from('products').update({ status }).eq('id', id)
    if (updErr) { showToast(updErr.message, 'error'); return }
    setProducts(prev => prev.map(p => p.id === id ? { ...p, status } : p))
  }

  async function updateOwner(id: number, owner_id: string, owner: string) {
    const { error: updErr } = await supabase.from('products').update({ owner_id: owner_id || null, owner }).eq('id', id)
    if (updErr) { showToast(updErr.message, 'error'); return }
    setProducts(prev => prev.map(p => p.id === id ? { ...p, owner_id, owner } : p))
  }

  async function updateExtraOwners(id: number, extra_owner_ids: string[], extra_owners: string[]) {
    const { error } = await supabase.from('products').update({ extra_owner_ids, extra_owners }).eq('id', id)
    if (error) { showToast(error.message, 'error'); return }
    setProducts(prev => prev.map(p => p.id === id ? { ...p, extra_owner_ids, extra_owners } : p))
  }

  function copyId(pid: string) {
    navigator.clipboard.writeText(pid).then(() => showToast(`คัดลอก ${pid} แล้ว`))
  }

  const pidInvalid = !editingId && form.product_id !== '' && !PID_RE.test(form.product_id)

  const allBusinessTypes = useMemo(
    () => categories.map(c => c.name),
    [categories],
  )

  const [filterCategory, setFilterCategory] = useState('all')

  const countByStatus = useMemo(
    () => STATUS_OPTIONS.reduce((acc, s) => ({ ...acc, [s]: products.filter(p => p.status === s).length }), {} as Record<string, number>),
    [products],
  )

  const countByCategory = useMemo(
    () => allBusinessTypes.reduce((acc, bt) => ({ ...acc, [bt]: products.filter(p => p.business_type === bt).length }), {} as Record<string, number>),
    [products, allBusinessTypes],
  )

  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo]     = useState('')

  const filtered = useMemo(() => {
    let list = products
    if (filterStatus !== 'all')   list = list.filter(p => p.status === filterStatus)
    if (filterCategory !== 'all') list = list.filter(p => p.business_type === filterCategory)
    if (dateFrom) list = list.filter(p => p.created_at && p.created_at >= dateFrom)
    if (dateTo)   list = list.filter(p => p.created_at && p.created_at <= dateTo + 'T23:59:59')
    if (!search) return list
    const q = search.toLowerCase()
    return list.filter(p =>
      (p.product_id || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q)
      || (p.brand || '').toLowerCase().includes(q) || (p.owner || '').toLowerCase().includes(q)
      || (p.business_type || '').toLowerCase().includes(q) || (p.product_type || '').toLowerCase().includes(q),
    )
  }, [products, search, filterStatus, filterCategory, dateFrom, dateTo])

  const deleteTarget = confirmDelete !== null ? products.find(p => p.id === confirmDelete) : null

  const [visibleCount, setVisibleCount] = useState(10)
  useEffect(() => { setVisibleCount(10) }, [filterStatus, filterCategory, search, dateFrom, dateTo])
  const paginated = filtered.slice(0, visibleCount)

  const searchParams = useSearchParams()
  const router = useRouter()
  const activeTab: 'list' | 'settings' = searchParams.get('tab') === 'settings' ? 'settings' : 'list'
  function setActiveTab(tab: 'list' | 'settings') {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === 'list') params.delete('tab')
    else params.set('tab', tab)
    router.replace(`/products?${params.toString()}`)
  }

  return (
    <div className={pagePadCls}>

      {/* Page header */}
      <PageHeader
        eyebrow="สินค้า"
        title="Products"
        action={activeTab === 'list' && canInsert ? (
          <button onClick={openAdd} className={btnPrimary}>
            <IconPlus />เพิ่มสินค้า
          </button>
        ) : undefined}
      />

      {/* ── Tabs ───────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-[var(--color-border-soft)]">
        <button onClick={() => setActiveTab('list')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] active:scale-[0.96] ${activeTab === 'list' ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]' : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
          รายการสินค้า
        </button>
        <button onClick={() => setActiveTab('settings')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] active:scale-[0.96] ${activeTab === 'settings' ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]' : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'}`}>
          ตั้งค่า
        </button>
      </div>

      {/* ── Tab: ตั้งค่า ─────────────────────────────────────── */}
      {activeTab === 'settings' && <ProductSettingsPanel />}

      {/* ── Tab: รายการ ────────────────────────────────────── */}
      {activeTab === 'list' && (<>
      {loadError && (
        <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
          <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {loadError}</span>
          <button onClick={load} className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0 active:scale-[0.96] transition-transform">ลองใหม่</button>
        </div>
      )}

      {/* ── Status filter pills ───────────────────────────────── */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterStatus('all')}
          className={`${filterStatus === 'all' ? pillActive : pillInactive}`}>
          ทั้งหมด <span className="ml-1 opacity-60 tabular-nums">{products.length}</span>
        </button>
        {STATUS_OPTIONS.map(s => (
          <button key={s} onClick={() => setFilterStatus(filterStatus === s ? 'all' : s)}
            className={`${filterStatus === s
              ? (statusStyle[s] || '') + ' px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium border border-current/20 active:scale-[0.96] transition-[transform] duration-150 select-none'
              : pillInactive}`}>
            {s} <span className="ml-1 tabular-nums opacity-60">{countByStatus[s] || 0}</span>
          </button>
        ))}
      </div>

      {/* ── Category filter pills ─────────────────────────────── */}
      {allBusinessTypes.length > 0 && (
        <div className="flex gap-2 flex-wrap items-center">
          <span className="text-xs text-[var(--color-text-faint)] font-medium shrink-0">หมวดหมู่:</span>
          <button onClick={() => setFilterCategory('all')}
            className={`px-3 py-1 text-xs ${filterCategory === 'all'
              ? 'rounded-[var(--radius-md)] font-medium bg-[var(--color-text)] text-[var(--color-canvas)] border border-[var(--color-text)] active:scale-[0.96] transition-transform duration-150 select-none'
              : 'rounded-[var(--radius-md)] font-medium bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] active:scale-[0.96] transition-[transform,background-color,border-color] duration-150 select-none'}`}>
            ทั้งหมด
          </button>
          {allBusinessTypes.map(bt => (
            <button key={bt} onClick={() => setFilterCategory(filterCategory === bt ? 'all' : bt)}
              className={`px-3 py-1 text-xs ${filterCategory === bt
                ? 'rounded-[var(--radius-md)] font-medium bg-[var(--color-text)] text-[var(--color-canvas)] border border-[var(--color-text)] active:scale-[0.96] transition-transform duration-150 select-none'
                : 'rounded-[var(--radius-md)] font-medium bg-[var(--color-surface-raised)] border border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] active:scale-[0.96] transition-[transform,background-color,border-color] duration-150 select-none'}`}>
              {bt} <span className="ml-1 opacity-60 tabular-nums">{countByCategory[bt] || 0}</span>
            </button>
          ))}
          {filterCategory !== 'all' && (
            <button onClick={() => setFilterCategory('all')}
              className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text)] px-2 py-1 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-[transform,colors] active:scale-[0.96]">
              ✕
            </button>
          )}
        </div>
      )}

      {/* ── Toolbar ─────────────────────────────────────────────── */}
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="ค้นหา Product ID, ชื่อ, แบรนด์..." />
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className={dateInputCls} />
            <span className="text-xs text-[var(--color-text-faint)]">–</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className={dateInputCls} />
            {(dateFrom || dateTo) && (
              <button onClick={() => { setDateFrom(''); setDateTo('') }}
                className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] px-2 py-1 rounded-[var(--radius-sm)] transition-colors">ล้างวันที่ ✕</button>
            )}
          </div>
        </div>
        <span className="text-xs text-[var(--color-text-faint)] whitespace-nowrap tabular-nums">{filtered.length} / {products.length} สินค้า</span>
      </div>

      {/* ── Product card grid (desktop + mobile unified) ─────────── */}
      {loading ? (
        <CardSkeleton rows={6} />
      ) : paginated.length === 0 ? (
        <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)]">
          <EmptyStateBlock message="ยังไม่มี Product ที่ตรงเงื่อนไข" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger-card">
          {paginated.map(p => {
            const owners = [
              ...(p.owner_id && p.owner ? [{ id: p.owner_id, name: p.owner }] : []),
              ...(p.extra_owner_ids || []).map((id, i) => ({ id, name: (p.extra_owners || [])[i] || id })),
            ]
            return (
              <div key={p.id}
                className="group bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] p-5 flex flex-col gap-4 hover:border-[var(--color-accent-ring)] hover:shadow-[var(--shadow-sm)] transition-[border-color,box-shadow] duration-150">

                {/* ── Header: brand mark + name + ID ── */}
                <div className="flex items-start gap-3">
                  <div className="size-10 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0 font-semibold font-ibm">
                    {(p.brand || p.name)[0]?.toUpperCase() || '?'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[15px] font-semibold text-[var(--color-text)] leading-snug line-clamp-2" title={p.name}>{p.name}</h3>
                    <button onClick={() => copyId(p.product_id)} title="คัดลอก Product ID"
                      className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs text-[var(--color-text-faint)] hover:text-[var(--color-accent)] transition-colors">
                      {p.product_id}
                      <IconCopy />
                    </button>
                  </div>
                  {canDelete && (
                    <button onClick={() => openDeleteConfirm(p.id)} title="ลบ"
                      className="shrink-0 size-7 flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-[opacity,colors]">
                      <IconTrash />
                    </button>
                  )}
                </div>

                {/* ── Status row ── */}
                <div className="flex items-center justify-between gap-2">
                  <span className={`badge ${statusStyle[p.status ?? ''] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>
                    {p.status}
                  </span>
                  {p.start_date && (
                    <span className="text-xs text-[var(--color-text-faint)]">
                      เริ่ม {new Date(p.start_date).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' })}
                    </span>
                  )}
                </div>

                {/* ── Classification ── */}
                <div className="flex flex-wrap gap-1.5">
                  {p.brand && (
                    <span className="text-xs text-[var(--color-text-muted)] bg-[var(--color-canvas)] border border-[var(--color-border-soft)] px-2 py-0.5 rounded-[var(--radius-sm)] font-medium">{p.brand}</span>
                  )}
                  {p.product_type && (
                    <span className="text-xs text-[var(--color-text-muted)] bg-[var(--color-canvas)] border border-[var(--color-border-soft)] px-2 py-0.5 rounded-[var(--radius-sm)]">{p.product_type}</span>
                  )}
                  {p.business_type && (
                    <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] border border-[var(--color-border-soft)] px-2 py-0.5 rounded-[var(--radius-sm)]">{p.business_type}</span>
                  )}
                </div>

                {/* ── Owners ── */}
                {owners.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <div className="flex -space-x-1.5">
                      {owners.slice(0, 4).map(o => (
                        <span key={o.id} title={o.name}
                          className="size-6 rounded-full bg-[var(--color-surface)] border-2 border-[var(--color-surface-raised)] flex items-center justify-center text-[10px] font-semibold text-[var(--color-text-muted)] font-ibm shrink-0">
                          {o.name[0]?.toUpperCase() || '?'}
                        </span>
                      ))}
                      {owners.length > 4 && (
                        <span className="size-6 rounded-full bg-[var(--color-canvas)] border-2 border-[var(--color-surface-raised)] flex items-center justify-center text-[9px] font-medium text-[var(--color-text-faint)] shrink-0">+{owners.length - 4}</span>
                      )}
                    </div>
                    <span className="text-xs text-[var(--color-text-faint)] truncate">{owners.map(o => o.name).join(', ')}</span>
                  </div>
                )}

                {/* ── Notes ── */}
                {p.notes && (
                  <p className="text-xs text-[var(--color-text-faint)] leading-relaxed line-clamp-2" title={p.notes}>{p.notes}</p>
                )}

                {/* ── Footer: assignment + edit ── */}
                <div className="mt-auto pt-3 border-t border-[var(--color-border-soft)] flex items-center justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    {canUpdate ? (
                      <InlineMultiPersonPicker
                        primaryId={p.owner_id || ''}
                        primaryName={p.owner || ''}
                        selectedIds={p.extra_owner_ids || []}
                        selectedNames={p.extra_owners || []}
                        profiles={profileOptions}
                        onChange={(ids, names) => updateExtraOwners(p.id, ids, names)}
                        placeholder="มอบหมาย"
                      />
                    ) : (
                      <span className="text-xs text-[var(--color-text-faint)]">{p.owner || 'ไม่มีผู้รับผิดชอบ'}</span>
                    )}
                  </div>
                  {canUpdate && (
                    <button onClick={() => startEdit(p)} className={btnSecondary + ' shrink-0'}>
                      <IconPencil />แก้ไข
                    </button>
                  )}
                </div>

                {/* ── Inline status change (manage role) ── */}
                {canUpdate && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[var(--color-text-faint)] shrink-0">เปลี่ยนสถานะ:</span>
                    <StatusSelect value={p.status ?? 'กำลังพัฒนา'} options={STATUS_OPTIONS} styleMap={statusStyle}
                      onChange={v => updateStatus(p.id, v)} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* ── Pagination ──────────────────────────────────────────── */}
      {visibleCount < filtered.length && (
        <div className="text-center">
          <button onClick={() => setVisibleCount(v => v + 10)}
            className="text-sm text-[var(--color-accent)] font-medium hover:text-[var(--color-accent-hover)] px-4 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-accent-soft)] transition-colors">
            ดูเพิ่มเติม ({filtered.length - visibleCount} สินค้า)
          </button>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        open={showForm}
        onClose={() => { setShowForm(false); resetForm() }}
        title={editingId ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}
        width="max-w-xl"
      >
        <div className="space-y-5">

          {/* ── Section: ข้อมูลหลัก ── */}
          <div className="space-y-3">
            <Field label="ชื่อสินค้า" required>
              <input placeholder="ชื่อสินค้า" value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })}
                className={inputCls} autoFocus={!editingId} />
            </Field>

            <div className="grid grid-cols-2 gap-3">
              <Field label="Product ID" hint="รูปแบบ XXX-YYY-NNN" required={!editingId}>
                <input
                  placeholder="เช่น MED-PSY-002"
                  value={form.product_id}
                  disabled={!!editingId}
                  onChange={e => setForm({ ...form, product_id: e.target.value.toUpperCase() })}
                  className={`${inputCls} font-mono ${editingId ? 'bg-[var(--color-canvas)] text-[var(--color-text-faint)] cursor-not-allowed' : ''} ${pidInvalid ? 'border-[var(--color-danger)] focus:ring-[var(--color-danger)]' : ''}`}
                />
              </Field>
              <Field label="วันที่เริ่มต้น">
                <input type="date" value={form.start_date}
                  onChange={e => setForm({ ...form, start_date: e.target.value })}
                  className={inputCls} />
              </Field>
            </div>
          </div>

          {/* ── Divider ── */}
          <div className="border-t border-[var(--color-border-soft)]" />

          {/* ── Section: จัดหมวดหมู่ ── */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="แบรนด์">
              <input
                list="brand-options"
                placeholder="เช่น REBORN"
                value={form.brand}
                onChange={e => setForm({ ...form, brand: e.target.value })}
                className={inputCls}
              />
              <datalist id="brand-options">
                {settingBrands.length > 0
                  ? settingBrands.map(b => <option key={b} value={b} />)
                  : [...new Set(products.map(p => p.brand).filter(Boolean) as string[])].sort().map(b => (
                      <option key={b} value={b} />
                    ))}
              </datalist>
            </Field>
            <Field label="สถานะ">
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}
                className={selectCls}>
                {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="ประเภทธุรกิจ">
              <input
                list="business-type-options"
                placeholder="เช่น การศึกษา"
                value={form.business_type}
                onChange={e => setForm({ ...form, business_type: e.target.value })}
                className={inputCls}
              />
              <datalist id="business-type-options">
                {categories.map(c => <option key={c.id} value={c.name} />)}
              </datalist>
            </Field>
            <Field label="ประเภทสินค้า">
              <input
                list="product-type-options"
                placeholder="เช่น หลักสูตร"
                value={form.product_type}
                onChange={e => setForm({ ...form, product_type: e.target.value })}
                className={inputCls}
              />
              <datalist id="product-type-options">
                {settingProductTypes.length > 0
                  ? settingProductTypes.map(pt => <option key={pt} value={pt} />)
                  : [...new Set(products.map(p => p.product_type).filter(Boolean) as string[])].sort().map(pt => (
                      <option key={pt} value={pt} />
                    ))}
              </datalist>
            </Field>
          </div>

          {/* ── Divider ── */}
          <div className="border-t border-[var(--color-border-soft)]" />

          {/* ── Section: ทีมรับผิดชอบ ── */}
          <div className="space-y-3">
            <Field label="ผู้รับผิดชอบหลัก">
              <ProfilePicker value={form.owner_id} profiles={profileOptions}
                onChange={(id, name) => setForm({ ...form, owner_id: id, owner: name })} placeholder="เลือกผู้รับผิดชอบ" />
            </Field>
            <Field label="ผู้รับผิดชอบเพิ่มเติม" hint="ทุกคนเห็น Product นี้ใน Dashboard งานของฉัน">
              <MultiPersonPicker
                selectedIds={form.extra_owner_ids}
                selectedNames={form.extra_owners}
                profiles={profileOptions}
                excludeIds={form.owner_id ? [form.owner_id] : []}
                onChange={(ids, names) => setForm({ ...form, extra_owner_ids: ids, extra_owners: names })}
                placeholder="เพิ่มผู้รับผิดชอบ..."
              />
            </Field>
          </div>

          {/* ── Section: หมายเหตุ ── */}
          <Field label="หมายเหตุ">
            <input placeholder="หมายเหตุเพิ่มเติม (ไม่บังคับ)" value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })}
              className={inputCls} />
          </Field>

          {/* ── Section: คุณสมบัติสินค้า ── */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-text-muted)] font-ibm">คุณสมบัติสินค้า</p>
              <span className="text-[11px] text-[var(--color-text-faint)]">อธิบายจุดเด่น (ไม่บังคับ)</span>
            </div>

            {formFeatures.length > 0 && (
              <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] divide-y divide-[var(--color-border-soft)]">
                {formFeatures.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 group/feat">
                    <input
                      value={f.label}
                      onChange={e => setFormFeatures(prev => prev.map((x, j) => j === i ? { ...x, label: e.target.value } : x))}
                      placeholder="หัวข้อ"
                      className="text-xs text-[var(--color-text-muted)] bg-transparent focus:outline-none flex-1 min-w-0 placeholder:text-[var(--color-border)]"
                    />
                    <span className="text-[var(--color-border)] text-xs shrink-0">·</span>
                    <input
                      value={f.value}
                      onChange={e => setFormFeatures(prev => prev.map((x, j) => j === i ? { ...x, value: e.target.value } : x))}
                      placeholder="ค่า"
                      className="text-xs text-[var(--color-text)] bg-transparent focus:outline-none w-28 shrink-0 placeholder:text-[var(--color-border)]"
                    />
                    <button
                      type="button"
                      onClick={() => setFormFeatures(prev => prev.filter((_, j) => j !== i))}
                      className="opacity-0 group-hover/feat:opacity-100 transition-opacity text-[var(--color-text-faint)] hover:text-[var(--color-danger)] p-0.5 rounded shrink-0"
                    >
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2 bg-[var(--color-canvas)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] px-3 py-2">
              <input
                value={formFeatLabel}
                onChange={e => setFormFeatLabel(e.target.value)}
                placeholder="เพิ่มหัวข้อ เช่น จำนวนบทเรียน"
                onKeyDown={e => {
                  if (e.key === 'Enter' && formFeatLabel.trim()) {
                    e.preventDefault()
                    setFormFeatures(prev => [...prev, { label: formFeatLabel.trim(), value: formFeatValue.trim() }])
                    setFormFeatLabel(''); setFormFeatValue('')
                  }
                }}
                className="text-xs bg-transparent focus:outline-none flex-1 placeholder:text-[var(--color-text-faint)] text-[var(--color-text-muted)]"
              />
              <span className="text-[var(--color-border)] text-xs shrink-0">·</span>
              <input
                value={formFeatValue}
                onChange={e => setFormFeatValue(e.target.value)}
                placeholder="ค่า"
                onKeyDown={e => {
                  if (e.key === 'Enter' && formFeatLabel.trim()) {
                    e.preventDefault()
                    setFormFeatures(prev => [...prev, { label: formFeatLabel.trim(), value: formFeatValue.trim() }])
                    setFormFeatLabel(''); setFormFeatValue('')
                  }
                }}
                className="text-xs bg-transparent focus:outline-none w-24 shrink-0 placeholder:text-[var(--color-text-faint)] text-[var(--color-text)]"
              />
              <button
                type="button"
                onClick={() => {
                  if (!formFeatLabel.trim()) return
                  setFormFeatures(prev => [...prev, { label: formFeatLabel.trim(), value: formFeatValue.trim() }])
                  setFormFeatLabel(''); setFormFeatValue('')
                }}
                disabled={!formFeatLabel.trim()}
                className="shrink-0 text-[11px] font-medium text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] px-2.5 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--color-accent-soft)]/80 disabled:opacity-30 transition-colors"
              >
                + เพิ่ม
              </button>
            </div>
          </div>

        </div>

        {error && <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger)]/20 rounded-[var(--radius-md)] px-3.5 py-2.5 mt-4">{error}</p>}

        {/* ── Action buttons ── */}
        <div className="flex gap-2 mt-6 pt-4 border-t border-[var(--color-border-soft)]">
          <button
            onClick={() => { setShowForm(false); resetForm() }}
            className="px-4 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-canvas)] transition-colors">
            ยกเลิก
          </button>
          <button onClick={save}
            disabled={saving || (!editingId && (!form.product_id || !form.name)) || (!!editingId && !form.name)}
            className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] transition-colors active:scale-[0.98]">
            {saving ? 'กำลังบันทึก...' : editingId ? 'บันทึกการแก้ไข' : 'เพิ่มสินค้า'}
          </button>
        </div>
      </Modal>

      {/* Delete confirm modal */}
      <ConfirmModal
        open={confirmDelete !== null}
        onClose={() => { setConfirmDelete(null); setCascadeCounts(null) }}
        onConfirm={() => deleteRow(confirmDelete!)}
        loading={deleting}
        title="ยืนยันลบสินค้า"
        message={
          <>
            ลบ <strong>{deleteTarget?.name}</strong> ({deleteTarget?.product_id})?
            {loadingCascade ? (
              <span className="block mt-2 text-xs text-[var(--color-text-faint)]">กำลังตรวจสอบข้อมูลที่เกี่ยวข้อง…</span>
            ) : cascadeCounts && (cascadeCounts.contents > 0 || cascadeCounts.ads > 0 || cascadeCounts.sales > 0) ? (
              <span className="block mt-3 p-3 bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-md)] text-xs text-[var(--color-danger)] space-y-1">
                <span className="block font-semibold">⚠️ ข้อมูลต่อไปนี้จะถูกลบพร้อมกัน:</span>
                {cascadeCounts.contents > 0 && <span className="block">• Content {cascadeCounts.contents} ชิ้น</span>}
                {cascadeCounts.ads > 0      && <span className="block">• Ads {cascadeCounts.ads} แคมเปญ</span>}
                {cascadeCounts.sales > 0    && <span className="block">• Sales {cascadeCounts.sales} รายการ</span>}
                <span className="block mt-1 font-medium">ไม่สามารถกู้คืนได้</span>
              </span>
            ) : cascadeCounts ? (
              <span className="block mt-2 text-xs text-[var(--color-text-muted)]">ไม่มีข้อมูล Content, Ads หรือ Sales ที่เชื่อมโยง</span>
            ) : null}
          </>
        }
      />
      </>
      )}
    </div>
  )
}
