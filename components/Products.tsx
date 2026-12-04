'use client'

import React, { useEffect, useState, useMemo, useCallback } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useCan, useProfile } from '@/lib/profile-context'
import ProfilePicker from './ProfilePicker'
import MultiPersonPicker from './MultiPersonPicker'
import { showToast } from './Toast'
import Modal, { Field, ConfirmModal } from './Modal'
import CategoryManager, { useCategories } from './CategoryManager'
import { useSettings } from '@/lib/app-settings'
import ProductSettingsPanel from './ProductSettingsPanel'
import { inputCls, selectCls, btnPrimary, pagePadCls } from '@/lib/cx'
import { IconPlus } from '@/lib/icons'
import PageHeader from './PageHeader'
import type { Tables } from '@/src/types/database'
import { useOfflineCache } from '@/lib/offline-cache'
import type { ProfileOption } from '@/lib/types'

// New sub-components
import { ProductCard }    from './products/ProductCard'
import { ProductTable }   from './products/ProductTable'
import { ProductToolbar } from './products/ProductToolbar'
import type { SortOption, ViewMode } from './products/ProductToolbar'

// ─── Constants ────────────────────────────────────────────────
const STATUS_OPTIONS = ['กำลังพัฒนา', 'เตรียมเปิดตัว', 'เปิดขาย', 'หยุดขาย']
type Product = Tables<'products'>
const PID_RE = /^[A-Z]+-[A-Z]+-\d+$/
const EMPTY_FORM = {
  product_id: '', name: '', business_type: '', product_type: '',
  brand: '', owner: '', owner_id: '', extra_owner_ids: [] as string[],
  extra_owners: [] as string[], status: 'กำลังพัฒนา', notes: '', start_date: '',
}
const VIEW_MODE_KEY = 'nexo-products-view-mode'
const SORT_KEY      = 'nexo-products-sort'

// ─── Skeleton ─────────────────────────────────────────────────
function CardGridSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[...Array(6)].map((_, i) => (
        <div
          key={i}
          className="rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] p-5 space-y-3"
          style={{ animationDelay: `${i * 60}ms` }}
        >
          <div className="flex items-start gap-3">
            <div className="size-9 rounded-[var(--radius-md)] skeleton shrink-0" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-4 skeleton rounded w-3/4" />
              <div className="h-3 skeleton rounded w-1/3" />
            </div>
          </div>
          <div className="h-3 skeleton rounded w-full" />
          <div className="flex items-center justify-between pt-2 border-t border-[var(--color-border-soft)]">
            <div className="h-5 w-20 skeleton rounded-[var(--radius-sm)]" />
            <div className="flex -space-x-1">
              {[...Array(2)].map((_, j) => (
                <div key={j} className="size-6 rounded-full skeleton border-2 border-[var(--color-surface-raised)]" />
              ))}
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function TableSkeleton() {
  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden">
      <div className="h-10 bg-[var(--color-canvas)] border-b border-[var(--color-border-soft)]" />
      {[...Array(6)].map((_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3 border-b border-[var(--color-border-soft)]/60 last:border-0">
          <div className="h-4 skeleton rounded flex-1" style={{ animationDelay: `${i * 40}ms` }} />
          <div className="h-4 skeleton rounded w-24" style={{ animationDelay: `${i * 40 + 20}ms` }} />
          <div className="h-5 skeleton rounded-[var(--radius-sm)] w-20" style={{ animationDelay: `${i * 40 + 40}ms` }} />
        </div>
      ))}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────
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
  const [filterCategory, setFilterCategory] = useState('all')
  const [dateFrom, setDateFrom]             = useState('')
  const [dateTo, setDateTo]                 = useState('')
  const [editingId, setEditingId]           = useState<number | null>(null)
  const [confirmDelete, setConfirmDelete]   = useState<number | null>(null)
  const [deleting, setDeleting]             = useState(false)
  const [cascadeCounts, setCascadeCounts]   = useState<{ contents: number; ads: number; sales: number } | null>(null)
  const [loadingCascade, setLoadingCascade] = useState(false)
  const [form, setForm]                     = useState({ ...EMPTY_FORM })
  const [formFeatures, setFormFeatures]     = useState<{ label: string; value: string }[]>([])
  const [formFeatLabel, setFormFeatLabel]   = useState('')
  const [formFeatValue, setFormFeatValue]   = useState('')
  // Confirm "หยุดขาย"
  const [confirmStopSale, setConfirmStopSale] = useState<{ id: number; oldStatus: string } | null>(null)
  // Assign popover via table view
  const [assignTarget, setAssignTarget]     = useState<Product | null>(null)
  // View mode + sort (persisted in localStorage)
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window === 'undefined') return 'card'
    return (localStorage.getItem(VIEW_MODE_KEY) as ViewMode) || 'card'
  })
  const [sortBy, setSortBy] = useState<SortOption>(() => {
    if (typeof window === 'undefined') return 'latest'
    return (localStorage.getItem(SORT_KEY) as SortOption) || 'latest'
  })
  const [visibleCount, setVisibleCount] = useState(12)

  const canInsert = useCan('insert', 'products')
  const canUpdate = useCan('update', 'products')
  const canDelete = useCan('delete', 'products')
  const supabase  = createClient()
  const me        = useProfile()
  const idb       = useOfflineCache()
  const CACHE_STORE = 'products'
  const CACHE_TTL   = 10 * 60 * 1000

  const { categories, reload: reloadCategories } = useCategories()
  const { productTypes: settingProductTypes, brands: settingBrands } = useSettings()

  // ── Persist view mode / sort ──
  useEffect(() => { localStorage.setItem(VIEW_MODE_KEY, viewMode) }, [viewMode])
  useEffect(() => { localStorage.setItem(SORT_KEY, sortBy) }, [sortBy])

  // ── Data loading ──────────────────────────────────────────────
  async function load() {
    setLoadError('')
    const [p, pr] = await Promise.all([
      supabase
        .from('products')
        .select('id, product_id, name, business_type, product_type, brand, owner, owner_id, extra_owner_ids, extra_owners, status, notes, start_date, created_at, updated_at')
        .order('created_at', { ascending: false }),
      supabase.from('profiles').select('id, name, role, brand_access').eq('approval_status', 'approved').order('name'),
    ])
    if (p.error) { setLoadError(p.error.message); setLoading(false); return }
    setProducts(p.data || [])
    setProfileOptions(pr.data || [])
    setLoading(false)
    idb?.set(CACHE_STORE, me.id, { products: p.data || [], profiles: pr.data || [] }).catch(() => {})
  }

  useEffect(() => {
    async function bootstrap() {
      const hit = await idb?.get<{ products: Product[]; profiles: ProfileOption[] }>(CACHE_STORE, me.id, CACHE_TTL)
      if (hit) {
        setProducts(hit.data.products || [])
        setProfileOptions(hit.data.profiles || [])
        setLoading(false)
        if (!hit.stale && !navigator.onLine) return
      }
      load()
    }
    bootstrap()
  }, [idb]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Form helpers ──────────────────────────────────────────────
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
    setForm({
      product_id: p.product_id || '', name: p.name || '',
      business_type: p.business_type || '', product_type: p.product_type || '',
      brand: p.brand || '', owner: p.owner || '', owner_id: p.owner_id || '',
      extra_owner_ids: (p.extra_owner_ids as string[]) || [],
      extra_owners:    (p.extra_owners    as string[]) || [],
      status: p.status || 'กำลังพัฒนา', notes: p.notes || '', start_date: p.start_date || '',
    })
    setError('')
    setFormFeatLabel('')
    setFormFeatValue('')
    supabase
      .from('product_features')
      .select('label, value, sort_order')
      .eq('product_id', p.product_id)
      .order('sort_order').order('id')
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
        extra_owner_ids: form.extra_owner_ids, extra_owners: form.extra_owners,
        status: form.status, notes: form.notes, start_date: form.start_date || null,
      }).eq('id', editingId)
      if (updErr) { setError(updErr.message); setSaving(false); return }
    } else {
      const { error: insErr } = await supabase.from('products').insert([{
        ...form, owner_id: form.owner_id || null,
        extra_owner_ids: form.extra_owner_ids, extra_owners: form.extra_owners,
        start_date: form.start_date || null,
      }])
      if (insErr) { setError(insErr.message); setSaving(false); return }
    }
    if (pid) {
      await supabase.from('product_features').delete().eq('product_id', pid)
      if (formFeatures.length > 0) {
        const rows = formFeatures
          .filter(f => f.label.trim())
          .map((f, i) => ({ product_id: pid, label: f.label.trim(), value: f.value.trim(), sort_order: i }))
        if (rows.length > 0) await supabase.from('product_features').insert(rows)
      }
    }
    showToast(editingId ? 'บันทึกการแก้ไขแล้ว' : 'เพิ่มสินค้าแล้ว')
    setShowForm(false); resetForm(); await load(); setSaving(false)
  }

  // ── Delete ────────────────────────────────────────────────────
  async function deleteRow(id: number) {
    setDeleting(true)
    const { error: delErr } = await supabase.from('products').delete().eq('id', id)
    setDeleting(false)
    if (delErr) { showToast(delErr.message, 'error'); return }
    setConfirmDelete(null); setCascadeCounts(null)
    setProducts(prev => prev.filter(p => p.id !== id))
    showToast('ลบสินค้าแล้ว')
  }
  async function openDeleteConfirm(id: number) {
    const product = products.find(p => p.id === id)
    if (!product) return
    setConfirmDelete(id); setCascadeCounts(null); setLoadingCascade(true)
    const [cRes, aRes, sRes] = await Promise.all([
      supabase.from('contents').select('id', { count: 'exact', head: true }).eq('product_id', product.product_id),
      supabase.from('ads').select('id',      { count: 'exact', head: true }).eq('product_id', product.product_id),
      supabase.from('sales').select('id',    { count: 'exact', head: true }).eq('product_id', product.product_id),
    ])
    setLoadingCascade(false)
    setCascadeCounts({ contents: cRes.count ?? 0, ads: aRes.count ?? 0, sales: sRes.count ?? 0 })
  }

  // ── Duplicate ─────────────────────────────────────────────────
  function duplicateProduct(p: Product) {
    resetForm()
    setForm({
      product_id: '', name: `${p.name} (สำเนา)`,
      business_type: p.business_type || '', product_type: p.product_type || '',
      brand: p.brand || '', owner: p.owner || '', owner_id: p.owner_id || '',
      extra_owner_ids: (p.extra_owner_ids as string[]) || [],
      extra_owners:    (p.extra_owners    as string[]) || [],
      status: 'กำลังพัฒนา', notes: p.notes || '', start_date: '',
    })
    setShowForm(true)
  }

  // ── Status change (optimistic + API immediately + undo revert) ─
  const handleStatusChange = useCallback(async (id: number, newStatus: string, oldStatus: string) => {
    // "หยุดขาย" requires confirm first
    if (newStatus === 'หยุดขาย') {
      setConfirmStopSale({ id, oldStatus })
      return
    }
    // Optimistic update
    setProducts(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p))
    // Fire API immediately
    const { error } = await supabase.from('products').update({ status: newStatus }).eq('id', id)
    if (error) {
      // Rollback
      setProducts(prev => prev.map(p => p.id === id ? { ...p, status: oldStatus } : p))
      showToast(error.message, 'error')
      return
    }
    // Toast with undo
    showToast(`เปลี่ยนเป็น "${newStatus}" แล้ว`, 'info', undefined, {
      label: 'เลิกทำ',
      onClick: async () => {
        setProducts(prev => prev.map(p => p.id === id ? { ...p, status: oldStatus } : p))
        const { error: revertErr } = await supabase.from('products').update({ status: oldStatus }).eq('id', id)
        if (revertErr) {
          setProducts(prev => prev.map(p => p.id === id ? { ...p, status: newStatus } : p))
          showToast(revertErr.message, 'error')
        } else {
          showToast(`ย้อนกลับเป็น "${oldStatus}" แล้ว`)
        }
      },
    })
  }, [supabase]) // eslint-disable-line react-hooks/exhaustive-deps

  async function confirmStopSaleAction() {
    if (!confirmStopSale) return
    const { id, oldStatus } = confirmStopSale
    setConfirmStopSale(null)
    setProducts(prev => prev.map(p => p.id === id ? { ...p, status: 'หยุดขาย' } : p))
    const { error } = await supabase.from('products').update({ status: 'หยุดขาย' }).eq('id', id)
    if (error) {
      setProducts(prev => prev.map(p => p.id === id ? { ...p, status: oldStatus } : p))
      showToast(error.message, 'error')
    } else {
      showToast('เปลี่ยนเป็น "หยุดขาย" แล้ว')
    }
  }

  // ── Assign owners ─────────────────────────────────────────────
  async function handleAssignSave(
    id: number,
    primaryId: string, primaryName: string,
    extraIds: string[], extraNames: string[],
  ) {
    const { error } = await supabase.from('products').update({
      owner_id: primaryId || null, owner: primaryName,
      extra_owner_ids: extraIds, extra_owners: extraNames,
    }).eq('id', id)
    if (error) { showToast(error.message, 'error'); return }
    setProducts(prev => prev.map(p =>
      p.id === id ? { ...p, owner_id: primaryId, owner: primaryName, extra_owner_ids: extraIds, extra_owners: extraNames } : p
    ))
    setAssignTarget(null)
    showToast('บันทึกการมอบหมายแล้ว')
  }

  // ── Filter + sort ─────────────────────────────────────────────
  const allCategories = useMemo(() => categories.map(c => c.name), [categories])
  const countByStatus = useMemo(
    () => STATUS_OPTIONS.reduce((acc, s) => ({ ...acc, [s]: products.filter(p => p.status === s).length }), {} as Record<string, number>),
    [products],
  )

  const filtered = useMemo(() => {
    let list = products
    if (filterStatus !== 'all')   list = list.filter(p => p.status === filterStatus)
    if (filterCategory !== 'all') list = list.filter(p => p.business_type === filterCategory)
    if (dateFrom) list = list.filter(p => p.created_at && p.created_at >= dateFrom)
    if (dateTo)   list = list.filter(p => p.created_at && p.created_at <= dateTo + 'T23:59:59')
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(p =>
        (p.product_id || '').toLowerCase().includes(q) || (p.name || '').toLowerCase().includes(q)
        || (p.brand || '').toLowerCase().includes(q)   || (p.owner || '').toLowerCase().includes(q)
        || (p.business_type || '').toLowerCase().includes(q) || (p.product_type || '').toLowerCase().includes(q),
      )
    }
    // Sort
    const copy = [...list]
    if (sortBy === 'name_asc') copy.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'th'))
    else if (sortBy === 'status') copy.sort((a, b) => STATUS_OPTIONS.indexOf(a.status || '') - STATUS_OPTIONS.indexOf(b.status || ''))
    // 'latest' = default created_at DESC (already from query)
    return copy
  }, [products, search, filterStatus, filterCategory, dateFrom, dateTo, sortBy])

  // Reset visible count when filters change
  useEffect(() => { setVisibleCount(12) }, [filterStatus, filterCategory, search, dateFrom, dateTo, sortBy])

  const paginated = filtered.slice(0, visibleCount)

  function clearFilters() {
    setSearch(''); setFilterStatus('all'); setFilterCategory('all')
    setDateFrom(''); setDateTo('')
  }

  // ── Tab routing ───────────────────────────────────────────────
  const searchParams = useSearchParams()
  const router       = useRouter()
  const activeTab: 'list' | 'settings' = searchParams.get('tab') === 'settings' ? 'settings' : 'list'
  function setActiveTab(tab: 'list' | 'settings') {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === 'list') params.delete('tab')
    else params.set('tab', tab)
    router.replace(`/products?${params.toString()}`)
  }

  const pidInvalid = !editingId && form.product_id !== '' && !PID_RE.test(form.product_id)
  const deleteTarget = confirmDelete !== null ? products.find(p => p.id === confirmDelete) : null
  const confirmStopProduct = confirmStopSale ? products.find(p => p.id === confirmStopSale.id) : null

  return (
    <div className={pagePadCls}>

      {/* ── Page header ── */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-text)] font-ibm leading-tight">
            สินค้า
          </h1>
          {!loading && (
            <p className="text-[13px] text-[var(--color-text-faint)] mt-0.5 tabular-nums">
              {filtered.length !== products.length
                ? `${filtered.length} / ${products.length} รายการ`
                : `${products.length} รายการ`}
            </p>
          )}
        </div>
        {activeTab === 'list' && canInsert && (
          <button onClick={openAdd} className={btnPrimary}>
            <IconPlus /> เพิ่มสินค้า
          </button>
        )}
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-0 border-b border-[var(--color-border-soft)] -mb-2">
        {(['list', 'settings'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)] active:scale-[0.97] ${
              activeTab === tab
                ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]'
                : 'border-transparent text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)]'
            }`}
          >
            {tab === 'list' ? 'รายการสินค้า' : 'ตั้งค่า'}
          </button>
        ))}
      </div>

      {/* ── Tab: ตั้งค่า ── */}
      {activeTab === 'settings' && <ProductSettingsPanel />}

      {/* ── Tab: รายการ ── */}
      {activeTab === 'list' && (
        <>
          {/* Error state */}
          {loadError && (
            <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
              <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {loadError}</span>
              <button onClick={load} className="underline font-medium shrink-0 hover:no-underline">ลองอีกครั้ง</button>
            </div>
          )}

          {/* Toolbar */}
          <ProductToolbar
            totalCount={products.length}
            filteredCount={filtered.length}
            search={search}
            onSearch={setSearch}
            filterStatus={filterStatus}
            onFilterStatus={setFilterStatus}
            countByStatus={countByStatus}
            filterCategory={filterCategory}
            onFilterCategory={setFilterCategory}
            categories={allCategories}
            sortBy={sortBy}
            onSort={setSortBy}
            viewMode={viewMode}
            onViewMode={setViewMode}
            dateFrom={dateFrom}
            onDateFrom={setDateFrom}
            dateTo={dateTo}
            onDateTo={setDateTo}
            onClearFilters={clearFilters}
          />

          {/* ── Loading ── */}
          {loading && (viewMode === 'card' ? <CardGridSkeleton /> : <TableSkeleton />)}

          {/* ── Empty: ไม่มีสินค้าเลย ── */}
          {!loading && products.length === 0 && (
            <div className="flex flex-col items-center gap-4 py-20 text-center">
              <div className="size-14 rounded-[var(--radius-xl)] bg-[var(--color-border-soft)] flex items-center justify-center">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-[var(--color-text-faint)]">
                  <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
                </svg>
              </div>
              <p className="text-[15px] font-medium text-[var(--color-text-muted)]">ยังไม่มีสินค้าในระบบ</p>
              <p className="text-[13px] text-[var(--color-text-faint)]">เริ่มต้นโดยเพิ่มสินค้าแรกของคุณ</p>
              {canInsert && (
                <button onClick={openAdd} className={btnPrimary}>
                  <IconPlus /> เพิ่มสินค้าแรก
                </button>
              )}
            </div>
          )}

          {/* ── Empty: กรองแล้วไม่พบ ── */}
          {!loading && products.length > 0 && filtered.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-[15px] font-medium text-[var(--color-text-muted)]">ไม่พบสินค้าที่ตรงกับตัวกรอง</p>
              <button
                onClick={clearFilters}
                className="text-[13px] text-[var(--color-accent-text)] underline underline-offset-2 hover:no-underline"
              >
                ล้างตัวกรอง
              </button>
            </div>
          )}

          {/* ── Card view ── */}
          {!loading && paginated.length > 0 && viewMode === 'card' && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger-card">
              {paginated.map(p => (
                <ProductCard
                  key={p.id}
                  product={p}
                  profiles={profileOptions}
                  canUpdate={canUpdate}
                  canDelete={canDelete}
                  onEdit={startEdit}
                  onDelete={openDeleteConfirm}
                  onDuplicate={duplicateProduct}
                  onStatusChange={handleStatusChange}
                  onAssignSave={(id, pid, pname, eids, enames) => handleAssignSave(id, pid, pname, eids, enames)}
                  onClick={startEdit}
                />
              ))}
            </div>
          )}

          {/* ── Table view ── */}
          {!loading && paginated.length > 0 && viewMode === 'table' && (
            <ProductTable
              products={paginated}
              profiles={profileOptions}
              canUpdate={canUpdate}
              canDelete={canDelete}
              onEdit={startEdit}
              onDelete={openDeleteConfirm}
              onDuplicate={duplicateProduct}
              onStatusChange={handleStatusChange}
              onAssign={p => setAssignTarget(p)}
              onRowClick={startEdit}
            />
          )}

          {/* ── Load more ── */}
          {!loading && visibleCount < filtered.length && (
            <div className="text-center pt-2">
              <button
                onClick={() => setVisibleCount(v => v + 12)}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-[13px] font-medium border border-[var(--color-border)] rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent-ring)]"
              >
                โหลดเพิ่ม ({filtered.length - visibleCount} รายการ)
              </button>
            </div>
          )}
        </>
      )}

      {/* ── Add / Edit Modal ── */}
      <Modal
        open={showForm}
        onClose={() => { setShowForm(false); resetForm() }}
        title={editingId ? 'แก้ไขสินค้า' : 'เพิ่มสินค้าใหม่'}
        width="max-w-xl"
      >
        <div className="space-y-5">
          {/* ข้อมูลหลัก */}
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
                  className={`${inputCls} font-mono ${editingId ? 'bg-[var(--color-canvas)] text-[var(--color-text-faint)] cursor-not-allowed' : ''} ${pidInvalid ? 'border-[var(--color-danger)]' : ''}`}
                />
              </Field>
              <Field label="วันที่เริ่มต้น">
                <input type="date" value={form.start_date}
                  onChange={e => setForm({ ...form, start_date: e.target.value })}
                  className={inputCls} />
              </Field>
            </div>
          </div>
          <div className="border-t border-[var(--color-border-soft)]" />

          {/* จัดหมวดหมู่ */}
          <div className="grid grid-cols-2 gap-3">
            <Field label="แบรนด์">
              <input list="brand-options" placeholder="เช่น REBORN" value={form.brand}
                onChange={e => setForm({ ...form, brand: e.target.value })} className={inputCls} />
              <datalist id="brand-options">
                {settingBrands.length > 0
                  ? settingBrands.map(b => <option key={b} value={b} />)
                  : [...new Set(products.map(p => p.brand).filter(Boolean) as string[])].sort().map(b => <option key={b} value={b} />)}
              </datalist>
            </Field>
            <Field label="สถานะ">
              <select value={form.status} onChange={e => setForm({ ...form, status: e.target.value })} className={selectCls}>
                {STATUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="ประเภทธุรกิจ">
              <input list="business-type-options" placeholder="เช่น การศึกษา" value={form.business_type}
                onChange={e => setForm({ ...form, business_type: e.target.value })} className={inputCls} />
              <datalist id="business-type-options">
                {categories.map(c => <option key={c.id} value={c.name} />)}
              </datalist>
            </Field>
            <Field label="ประเภทสินค้า">
              <input list="product-type-options" placeholder="เช่น หลักสูตร" value={form.product_type}
                onChange={e => setForm({ ...form, product_type: e.target.value })} className={inputCls} />
              <datalist id="product-type-options">
                {settingProductTypes.length > 0
                  ? settingProductTypes.map(pt => <option key={pt} value={pt} />)
                  : [...new Set(products.map(p => p.product_type).filter(Boolean) as string[])].sort().map(pt => <option key={pt} value={pt} />)}
              </datalist>
            </Field>
          </div>
          <div className="border-t border-[var(--color-border-soft)]" />

          {/* ทีมรับผิดชอบ */}
          <div className="space-y-3">
            <Field label="ผู้รับผิดชอบหลัก">
              <ProfilePicker value={form.owner_id} profiles={profileOptions}
                onChange={(id, name) => setForm({ ...form, owner_id: id, owner: name })} placeholder="เลือกผู้รับผิดชอบ" />
            </Field>
            <Field label="ผู้รับผิดชอบเพิ่มเติม" hint="ทุกคนเห็น Product นี้ใน Dashboard งานของฉัน">
              <MultiPersonPicker
                selectedIds={form.extra_owner_ids} selectedNames={form.extra_owners}
                profiles={profileOptions} excludeIds={form.owner_id ? [form.owner_id] : []}
                onChange={(ids, names) => setForm({ ...form, extra_owner_ids: ids, extra_owners: names })}
                placeholder="เพิ่มผู้รับผิดชอบ..." />
            </Field>
          </div>

          {/* หมายเหตุ */}
          <Field label="หมายเหตุ">
            <input placeholder="หมายเหตุเพิ่มเติม (ไม่บังคับ)" value={form.notes}
              onChange={e => setForm({ ...form, notes: e.target.value })} className={inputCls} />
          </Field>

          {/* คุณสมบัติสินค้า */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[var(--color-text-muted)] font-ibm">คุณสมบัติสินค้า</p>
              <span className="text-[11px] text-[var(--color-text-faint)]">อธิบายจุดเด่น (ไม่บังคับ)</span>
            </div>
            {formFeatures.length > 0 && (
              <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] divide-y divide-[var(--color-border-soft)]">
                {formFeatures.map((f, i) => (
                  <div key={i} className="flex items-center gap-2 px-3 py-2 group/feat">
                    <input value={f.label}
                      onChange={e => setFormFeatures(prev => prev.map((x, j) => j === i ? { ...x, label: e.target.value } : x))}
                      placeholder="หัวข้อ"
                      className="text-xs text-[var(--color-text-muted)] bg-transparent focus:outline-none flex-1 min-w-0 placeholder:text-[var(--color-border)]" />
                    <span className="text-[var(--color-border)] text-xs shrink-0">·</span>
                    <input value={f.value}
                      onChange={e => setFormFeatures(prev => prev.map((x, j) => j === i ? { ...x, value: e.target.value } : x))}
                      placeholder="ค่า"
                      className="text-xs text-[var(--color-text)] bg-transparent focus:outline-none w-28 shrink-0 placeholder:text-[var(--color-border)]" />
                    <button type="button" onClick={() => setFormFeatures(prev => prev.filter((_, j) => j !== i))}
                      className="opacity-0 group-hover/feat:opacity-100 transition-opacity text-[var(--color-text-faint)] hover:text-[var(--color-danger)] p-0.5 rounded shrink-0">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                      </svg>
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex items-center gap-2 bg-[var(--color-canvas)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] px-3 py-2">
              <input value={formFeatLabel} onChange={e => setFormFeatLabel(e.target.value)}
                placeholder="เพิ่มหัวข้อ เช่น จำนวนบทเรียน"
                onKeyDown={e => { if (e.key === 'Enter' && formFeatLabel.trim()) { e.preventDefault(); setFormFeatures(prev => [...prev, { label: formFeatLabel.trim(), value: formFeatValue.trim() }]); setFormFeatLabel(''); setFormFeatValue('') }}}
                className="text-xs bg-transparent focus:outline-none flex-1 placeholder:text-[var(--color-text-faint)] text-[var(--color-text-muted)]" />
              <span className="text-[var(--color-border)] text-xs shrink-0">·</span>
              <input value={formFeatValue} onChange={e => setFormFeatValue(e.target.value)} placeholder="ค่า"
                onKeyDown={e => { if (e.key === 'Enter' && formFeatLabel.trim()) { e.preventDefault(); setFormFeatures(prev => [...prev, { label: formFeatLabel.trim(), value: formFeatValue.trim() }]); setFormFeatLabel(''); setFormFeatValue('') }}}
                className="text-xs bg-transparent focus:outline-none w-24 shrink-0 placeholder:text-[var(--color-text-faint)] text-[var(--color-text)]" />
              <button type="button" disabled={!formFeatLabel.trim()}
                onClick={() => { if (!formFeatLabel.trim()) return; setFormFeatures(prev => [...prev, { label: formFeatLabel.trim(), value: formFeatValue.trim() }]); setFormFeatLabel(''); setFormFeatValue('') }}
                className="shrink-0 text-[11px] font-medium text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] px-2.5 py-1 rounded-[var(--radius-sm)] disabled:opacity-30 transition-colors">
                + เพิ่ม
              </button>
            </div>
          </div>
        </div>

        {error && (
          <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger)]/20 rounded-[var(--radius-md)] px-3.5 py-2.5 mt-4">
            {error}
          </p>
        )}

        <div className="flex gap-2 mt-6 pt-4 border-t border-[var(--color-border-soft)]">
          <button onClick={() => { setShowForm(false); resetForm() }}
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

      {/* ── Confirm delete ── */}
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
                <span className="block font-semibold">⚠ ข้อมูลต่อไปนี้จะถูกลบพร้อมกัน:</span>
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

      {/* ── Confirm หยุดขาย ── */}
      <ConfirmModal
        open={confirmStopSale !== null}
        onClose={() => setConfirmStopSale(null)}
        onConfirm={confirmStopSaleAction}
        loading={false}
        title="ยืนยันหยุดขายสินค้า"
        message={
          <>
            เปลี่ยนสถานะ <strong>{confirmStopProduct?.name}</strong> เป็น &ldquo;หยุดขาย&rdquo;?
            <span className="block mt-2 text-xs text-[var(--color-text-muted)]">
              สินค้าจะไม่แสดงในรายการขายที่ active
            </span>
          </>
        }
      />

      {/* ── Assign popover (table view trigger) ── */}
      {assignTarget && (
        <Modal
          open={true}
          onClose={() => setAssignTarget(null)}
          title={`มอบหมาย — ${assignTarget.name}`}
          width="max-w-sm"
        >
          <div className="space-y-3">
            <Field label="ผู้รับผิดชอบหลัก">
              <ProfilePicker
                value={assignTarget.owner_id || ''}
                profiles={profileOptions}
                onChange={(id, name) => setAssignTarget({ ...assignTarget, owner_id: id, owner: name })}
                placeholder="เลือกผู้รับผิดชอบ"
              />
            </Field>
            <Field label="ผู้รับผิดชอบเพิ่มเติม">
              <MultiPersonPicker
                selectedIds={(assignTarget.extra_owner_ids as string[]) || []}
                selectedNames={(assignTarget.extra_owners as string[]) || []}
                profiles={profileOptions}
                excludeIds={assignTarget.owner_id ? [assignTarget.owner_id] : []}
                onChange={(ids, names) => setAssignTarget({ ...assignTarget, extra_owner_ids: ids, extra_owners: names })}
                placeholder="เพิ่มผู้รับผิดชอบ..."
              />
            </Field>
          </div>
          <div className="flex gap-2 mt-6 pt-4 border-t border-[var(--color-border-soft)]">
            <button onClick={() => setAssignTarget(null)}
              className="px-4 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-canvas)] transition-colors">
              ยกเลิก
            </button>
            <button
              onClick={() => handleAssignSave(
                assignTarget.id,
                assignTarget.owner_id || '', assignTarget.owner || '',
                (assignTarget.extra_owner_ids as string[]) || [],
                (assignTarget.extra_owners as string[]) || [],
              )}
              className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold hover:bg-[var(--color-accent-hover)] transition-colors active:scale-[0.98]"
            >
              บันทึก
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
