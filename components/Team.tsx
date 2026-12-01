'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile, useCan } from '@/lib/profile-context'
import StatusSelect from './StatusSelect'
import SearchInput from './SearchInput'
import { TableSkeleton, EmptyState } from './TableState'
import { showToast } from './Toast'
import { ConfirmModal } from './Modal'
import { btnDanger, thCls, tdCls, tableWrapCls } from '@/lib/cx'
import { IconTrash } from '@/lib/icons'
import { roleStyle, approvalStatusStyle } from '@/lib/status-styles'
import type { Tables } from '@/src/types/database'

type ProfileRow = Tables<'profiles'>

const ROLES = ['admin', 'manager', 'editor', 'viewer']

const approvalLabel: Record<string, string> = {
  pending:  'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  rejected: 'ปฏิเสธ',
}


const APPROVAL_DISPLAY_OPTIONS = ['รออนุมัติ', 'อนุมัติแล้ว', 'ปฏิเสธ']
const approvalDisplayStyle: Record<string, string> = {
  'รออนุมัติ':  'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'อนุมัติแล้ว': 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  'ปฏิเสธ':    'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
}
const thaiToApproval: Record<string, string> = {
  'รออนุมัติ':  'pending',
  'อนุมัติแล้ว': 'approved',
  'ปฏิเสธ':    'rejected',
}

export default function Team() {
  const [profiles, setProfiles] = useState<ProfileRow[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  // Two-step confirm before suspending (downgrading to rejected) an approved user.
  const [confirmSuspend, setConfirmSuspend] = useState<string | null>(null)

  // Inline name editing state
  const [editingName, setEditingName] = useState<string | null>(null) // profile id
  const [nameDraft, setNameDraft] = useState('')
  const [savingName, setSavingName] = useState(false)

  // Brand access management state
  const [allBrands, setAllBrands] = useState<string[]>([])
  const [editingBrandAccess, setEditingBrandAccess] = useState<string | null>(null) // profile id
  const [brandAccessDraft, setBrandAccessDraft] = useState<string[]>([])
  const [savingBrandAccess, setSavingBrandAccess] = useState(false)

  const supabase = createClient()
  const me = useProfile()
  const canDelete = useCan('delete', 'profiles')

  // Delete confirm
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function load() {
    const [profileRes, brandRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, name, email, role, approval_status, approved_at, created_at, brand_access')
        .order('created_at', { ascending: false }),
      supabase
        .from('products')
        .select('brand')
        .not('brand', 'is', null)
        .neq('brand', ''),
    ])
    // Handle error from profiles query
    if (profileRes.error) {
      setError(profileRes.error.message)
      setLoading(false)
      return
    }
    setProfiles(profileRes.data || [])
    // Deduplicate brands
    const rawBrands = (brandRes.data || []).map((r: any) => String(r.brand))
    const uniqueBrands = new Set<string>(rawBrands)
    const brands: string[] = [...uniqueBrands].sort()
    setAllBrands(brands)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  // Unified approval_status update — used by the inline StatusSelect dropdown.
  // Changing from approved → rejected counts as "suspend"; show confirm first.
  async function changeApproval(id: string, thaiValue: string) {
    const newStatus = thaiToApproval[thaiValue]
    if (!newStatus) return
    const current = profiles.find(p => p.id === id)?.approval_status
    // Suspending an active user requires confirmation (set via confirmSuspend state).
    if (current === 'approved' && newStatus === 'rejected') {
      setConfirmSuspend(id)
      return
    }
    await applyApproval(id, newStatus)
  }

  async function applyApproval(id: string, newStatus: string) {
    setError('')
    const { error: updErr } = await supabase.from('profiles').update({
      approval_status: newStatus,
      ...(newStatus === 'approved' ? { approved_by: me.id, approved_at: new Date().toISOString() } : {}),
    }).eq('id', id)
    if (updErr) {
      setError(updErr.message)
    } else {
      setProfiles(prev => prev.map(p => p.id === id ? { ...p, approval_status: newStatus } : p))
      showToast(newStatus === 'approved' ? 'อนุมัติแล้ว' : newStatus === 'rejected' ? 'ปฏิเสธแล้ว' : 'อัปเดตสถานะแล้ว')
    }
    setConfirmSuspend(null)
  }

  async function changeRole(id: string, role: string) {
    setError('')
    const { error: updErr } = await supabase.from('profiles').update({ role }).eq('id', id)
    if (updErr) {
      setError(updErr.message)
    } else {
      setProfiles(prev => prev.map(p => p.id === id ? { ...p, role } : p))
      showToast('เปลี่ยน role แล้ว')
    }
  }

  // ── Inline name edit ──────────────────────────────────────────
  function startEditName(p: ProfileRow) {
    setEditingName(p.id)
    setNameDraft(p.name || '')
  }

  async function saveName(id: string) {
    const trimmed = nameDraft.trim()
    if (!trimmed) { setEditingName(null); return }
    const original = profiles.find(p => p.id === id)?.name
    if (trimmed === original) { setEditingName(null); return }
    setSavingName(true)
    const { error: updErr } = await supabase.from('profiles').update({ name: trimmed }).eq('id', id)
    setSavingName(false)
    if (updErr) {
      showToast(updErr.message, 'error')
      return
    }
    setProfiles(prev => prev.map(p => p.id === id ? { ...p, name: trimmed } : p))
    setEditingName(null)
    showToast('แก้ไขชื่อแล้ว')
  }

  // ── Delete profile ────────────────────────────────────────────
  async function deleteProfile(id: string) {
    setDeleting(true)
    const { error: delErr } = await supabase.from('profiles').delete().eq('id', id)
    setDeleting(false)
    if (delErr) { showToast(delErr.message, 'error'); return }
    setConfirmDelete(null)
    setProfiles(prev => prev.filter(p => p.id !== id))
    showToast('ลบสมาชิกแล้ว')
  }

  // ── Brand Access ──────────────────────────────────────────────
  function openBrandAccess(profileId: string, currentAccess: string[]) {
    setEditingBrandAccess(profileId)
    setBrandAccessDraft(currentAccess || [])
  }

  function toggleBrand(brand: string) {
    setBrandAccessDraft(prev =>
      prev.includes(brand) ? prev.filter(b => b !== brand) : [...prev, brand],
    )
  }

  async function saveBrandAccess() {
    if (!editingBrandAccess) return
    setSavingBrandAccess(true)
    const { error: updErr } = await supabase
      .from('profiles')
      .update({ brand_access: brandAccessDraft })
      .eq('id', editingBrandAccess)
    setSavingBrandAccess(false)
    if (updErr) {
      showToast(updErr.message, 'error')
      return
    }
    setProfiles(prev => prev.map(p =>
      p.id === editingBrandAccess ? { ...p, brand_access: brandAccessDraft } : p,
    ))
    setEditingBrandAccess(null)
    showToast('บันทึกสิทธิ์ Brand แล้ว')
  }

  const pendingCount  = useMemo(() => profiles.filter(p => p.approval_status === 'pending').length, [profiles])
  const approvedCount = useMemo(() => profiles.filter(p => p.approval_status === 'approved').length, [profiles])
  const rejectedCount = useMemo(() => profiles.filter(p => p.approval_status === 'rejected').length, [profiles])

  // Date range filter
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo]     = useState('')

  const filtered = useMemo(() => profiles.filter(p => {
    const matchFilter = filter === 'all' || p.approval_status === filter
    const matchSearch = !search || (() => {
      const q = search.toLowerCase()
      return (p.name || '').toLowerCase().includes(q) || (p.email || '').toLowerCase().includes(q)
    })()
    const matchDate = (!dateFrom || (p.created_at && p.created_at >= dateFrom))
                   && (!dateTo   || (p.created_at && p.created_at <= dateTo + 'T23:59:59'))
    return matchFilter && matchSearch && matchDate
  }), [profiles, filter, search, dateFrom, dateTo])

  // Pagination — reset when filters change
  const [visibleCount, setVisibleCount] = useState(10)
  useEffect(() => { setVisibleCount(10) }, [filter, search, dateFrom, dateTo])

  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-5">

      {/* Header */}
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">จัดการ</p>
        <h1 className="text-xl font-semibold text-[var(--color-text)] font-ibm leading-tight">ทีม</h1>
        <p className="text-xs text-[var(--color-text-faint)] mt-1">อนุมัติ ปฏิเสธ และกำหนดบทบาทของผู้ใช้</p>
      </div>

      {/* ── Summary cards ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        {[
          { key: 'pending',  label: 'รออนุมัติ',   count: pendingCount,  color: 'text-[var(--color-warning)]',   ring: 'border-[var(--color-warning)] ring-[var(--color-warning-soft)]' },
          { key: 'approved', label: 'อนุมัติแล้ว', count: approvedCount, color: 'text-[var(--color-success)]', ring: 'border-[var(--color-success)] ring-[var(--color-success-soft)]' },
          { key: 'rejected', label: 'ปฏิเสธ',      count: rejectedCount, color: 'text-[var(--color-danger)]',     ring: 'border-[var(--color-danger)] ring-[var(--color-danger-soft)]' },
        ].map(({ key, label, count, color, ring }) => (
          <button key={key} onClick={() => setFilter(filter === key ? 'all' : key)}
            className={`bg-[var(--color-surface-raised)] rounded-2xl border p-5 text-left transition-all active:scale-[0.96] transition-[transform,background-color,box-shadow] shadow-[var(--shadow-sm)] ${filter === key ? `${ring} ring-2` : 'border-[var(--color-border-soft)] hover:border-[var(--color-border)]'}`}
          >
            <p className="text-xs text-[var(--color-text-faint)] mb-3">{label}</p>
            <p className={`text-2xl font-semibold leading-none tabular-nums ${color}`}>{count}</p>
            <p className="text-xs text-[var(--color-text-faint)] mt-2">คน</p>
          </button>
        ))}
      </div>

      {error && (
        <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger)]/20 rounded-lg px-3.5 py-2.5">{error}</p>
      )}

      {/* Suspend confirmation banner */}
      {confirmSuspend && (() => {
        const p = profiles.find(x => x.id === confirmSuspend)
        return (
          <div className="bg-[var(--color-warning-soft)] border border-[var(--color-warning)]/30 rounded-xl px-4 py-3 flex items-center justify-between gap-4">
            <p className="text-sm text-[var(--color-text)]">
              ยืนยันระงับสิทธิ์ <strong>{p?.name}</strong>? ผู้ใช้จะเข้าระบบไม่ได้จนกว่า admin จะอนุมัติใหม่
            </p>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => applyApproval(confirmSuspend, 'rejected')}
                className="text-xs bg-[var(--color-danger)] text-white px-3 py-1.5 rounded-lg hover:bg-[var(--color-danger)]/90 active:scale-[0.96] transition-[transform,background-color] font-medium"
              >
                ระงับ
              </button>
              <button
                onClick={() => setConfirmSuspend(null)}
                className="text-xs text-[var(--color-text-muted)] px-3 py-1.5 rounded-lg hover:bg-[var(--color-border-soft)] active:scale-[0.96] transition-[transform,background-color]"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )
      })()}

      {/* ── Table ─────────────────────────────────────────────── */}
      <div className={tableWrapCls}>
        <div className="px-4 py-3 border-b border-[var(--color-border-soft)] flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-1 flex-wrap">
            <SearchInput value={search} onChange={setSearch} placeholder="ค้นหาชื่อหรืออีเมล..." />
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-xs text-[var(--color-text-faint)] whitespace-nowrap">จาก</span>
              <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
                className="border border-[var(--color-border)] rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] text-[var(--color-text)] w-32" />
              <span className="text-xs text-[var(--color-text-faint)]">ถึง</span>
              <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
                className="border border-[var(--color-border)] rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] text-[var(--color-text)] w-32" />
              {(dateFrom || dateTo) && (
                <button onClick={() => { setDateFrom(''); setDateTo('') }}
                  className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] active:scale-[0.96] transition-[transform,color] px-1.5 py-1 rounded-lg hover:bg-[var(--color-danger-soft)]">✕</button>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-[var(--color-text-faint)] tabular-nums">{filtered.length} คน</span>
            {filter !== 'all' && (
              <button onClick={() => setFilter('all')} className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text)] active:scale-[0.96] transition-[transform,color]">
                ดูทั้งหมด
              </button>
            )}
          </div>
        </div>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--color-surface)]/60 border-b border-[var(--color-border-soft)]">
                {['ชื่อ', 'อีเมล', 'บทบาท', 'สิทธิ์ Brand', 'สถานะ', 'วันที่สมัคร', ''].map(h => (
                  <th key={h} className={thCls}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border-soft)]/60">
              {loading ? (
                <TableSkeleton cols={7} />
              ) : filtered.length === 0 ? (
                <EmptyState message="ไม่พบสมาชิกที่ตรงเงื่อนไข" />
              ) : filtered.slice(0, visibleCount).map(p => {
                const isSelf = p.id === me.id
                const displayApproval = approvalLabel[p.approval_status] || p.approval_status
                return (
                  <tr key={p.id} className="hover:bg-[var(--color-surface)]/60 transition-colors">
                    {/* Name + avatar */}
                    <td className={tdCls}>
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center font-semibold text-xs shrink-0"
                          style={{ background: 'linear-gradient(135deg, var(--color-accent-soft), var(--color-accent-soft))', color: 'var(--color-accent-text)' }}>
                          {p.name?.[0]?.toUpperCase()}
                        </div>
                        {editingName === p.id ? (
                          <input
                            autoFocus
                            value={nameDraft}
                            onChange={e => setNameDraft(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') saveName(p.id)
                              if (e.key === 'Escape') setEditingName(null)
                            }}
                            onBlur={() => saveName(p.id)}
                            disabled={savingName}
                            className="font-semibold text-[var(--color-text)] text-sm border-b border-[var(--color-accent)] focus:outline-none bg-transparent w-36 disabled:opacity-50"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditName(p)}
                            title="คลิกเพื่อแก้ไขชื่อ"
                            className="group flex items-center gap-1 font-semibold text-[var(--color-text)] hover:text-[var(--color-accent-text)] active:scale-[0.96] transition-[transform,color] text-left"
                          >
                            {p.name}
                            <svg className="opacity-0 group-hover:opacity-40 transition-opacity shrink-0" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                          </button>
                        )}
                        {isSelf && (
                          <span className="text-[10px] text-[var(--color-text-faint)] bg-[var(--color-border-soft)] px-1.5 py-0.5 rounded">คุณ</span>
                        )}
                      </div>
                    </td>
                    {/* Email */}
                    <td className={`${tdCls} text-sm text-[var(--color-text-faint)]`}>{p.email}</td>
                    {/* Role */}
                    <td className={tdCls}>
                      <div className="relative inline-flex">
                        <select value={p.role} onChange={e => changeRole(p.id, e.target.value)}
                          disabled={isSelf}
                          className={`appearance-none cursor-pointer text-xs font-medium pl-2 pr-6 py-1 rounded-lg border border-current/20 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] ${roleStyle[p.role] || 'bg-[var(--color-border-soft)] text-[var(--color-text-muted)]'} ${isSelf ? 'opacity-50 cursor-not-allowed' : ''}`}>
                          {ROLES.map(r => <option key={r} value={r} className="bg-[var(--color-surface-raised)] text-[var(--color-text)]">{r}</option>)}
                        </select>
                        {!isSelf && (
                          <svg className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 opacity-60" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        )}
                      </div>
                    </td>
                    {/* Brand Access */}
                    <td className={tdCls}>
                      {p.role === 'editor' ? (
                        <button type="button" onClick={() => openBrandAccess(p.id, p.brand_access || [])}
                          className="flex items-center gap-1.5 active:scale-[0.96] transition-transform">
                          {(p.brand_access || []).length === 0 ? (
                            <span className="text-xs text-[var(--color-danger)] bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 px-2 py-1 rounded-lg font-medium hover:bg-[var(--color-danger)]/20 transition-colors">
                              ไม่มีสิทธิ์ — ตั้งค่า
                            </span>
                          ) : (
                            <span className="text-xs text-[var(--color-success)] bg-[var(--color-success-soft)] border border-[var(--color-success)]/20 px-2 py-1 rounded-lg font-medium hover:bg-[var(--color-success)]/20 transition-colors">
                              {(p.brand_access || []).length} brand
                              <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="inline ml-1 opacity-60"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                            </span>
                          )}
                        </button>
                      ) : (
                        <span className="text-xs text-[var(--color-border)]">—</span>
                      )}
                    </td>
                    {/* Approval status */}
                    <td className={tdCls}>
                      <StatusSelect value={displayApproval} options={APPROVAL_DISPLAY_OPTIONS}
                        styleMap={approvalDisplayStyle} disabled={isSelf}
                        onChange={v => changeApproval(p.id, v)} />
                    </td>
                    <td className={`${tdCls} text-sm text-[var(--color-text-faint)] whitespace-nowrap`}>
                      {p.created_at
                        ? new Date(p.created_at).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' })
                        : '—'}
                    </td>
                    {/* Delete */}
                    <td className={`${tdCls} whitespace-nowrap`}>
                      {canDelete && !isSelf ? (
                        <button onClick={() => setConfirmDelete(p.id)} title="ลบสมาชิก" className={btnDanger}>
                          <IconTrash />
                        </button>
                      ) : (
                        <span className="text-xs text-[var(--color-border)]">—</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {visibleCount < filtered.length && (
            <div className="px-4 py-4 border-t border-[var(--color-border-soft)] text-center">
              <button onClick={() => setVisibleCount(v => v + 10)}
                className="text-sm text-[var(--color-accent-text)] font-medium hover:text-[var(--color-accent)] active:scale-[0.96] transition-[transform,color]">
                ดูเพิ่มเติม ({filtered.length - visibleCount} คน)
              </button>
            </div>
          )}
        </div>

        {/* Mobile card list */}
        <div className="md:hidden divide-y divide-[var(--color-border-soft)]">
          {loading ? (
            <div className="p-6 text-center text-sm text-[var(--color-text-faint)]">กำลังโหลด...</div>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--color-text-faint)]">ไม่พบสมาชิก</div>
          ) : filtered.slice(0, visibleCount).map(p => {
            const isSelf = p.id === me.id
            const displayApproval = approvalLabel[p.approval_status] || p.approval_status
            return (
              <div key={p.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-9 h-9 rounded-full flex items-center justify-center font-semibold text-sm shrink-0"
                      style={{ background: 'linear-gradient(135deg, var(--color-accent-soft), var(--color-accent-soft))', color: 'var(--color-accent-text)' }}>
                      {p.name?.[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {editingName === p.id ? (
                          <input
                            autoFocus
                            value={nameDraft}
                            onChange={e => setNameDraft(e.target.value)}
                            onKeyDown={e => {
                              if (e.key === 'Enter') saveName(p.id)
                              if (e.key === 'Escape') setEditingName(null)
                            }}
                            onBlur={() => saveName(p.id)}
                            disabled={savingName}
                            className="font-semibold text-[var(--color-text)] text-sm border-b border-[var(--color-accent)] focus:outline-none bg-transparent w-36 disabled:opacity-50"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditName(p)}
                            title="คลิกเพื่อแก้ไขชื่อ"
                            className="group flex items-center gap-1 font-semibold text-[var(--color-text)] text-sm hover:text-[var(--color-accent-text)] active:scale-[0.96] transition-[transform,color] text-left"
                          >
                            {p.name}
                            <svg className="opacity-0 group-hover:opacity-40 transition-opacity shrink-0" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                          </button>
                        )}
                        {isSelf && <span className="text-[10px] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] px-1.5 py-0.5 rounded-full font-medium">คุณ</span>}
                      </div>
                      <p className="text-xs text-[var(--color-text-faint)] truncate">{p.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className={`text-xs px-2 py-1 rounded-lg font-medium ${approvalStatusStyle[p.approval_status] || 'bg-[var(--color-border-soft)] text-[var(--color-text-muted)]'}`}>
                      {displayApproval}
                    </span>
                    {canDelete && !isSelf && (
                      <button onClick={() => setConfirmDelete(p.id)} className="p-1.5 text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] active:scale-[0.96] transition-[transform,color,background-color] rounded-lg">
                        <IconTrash />
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative inline-flex">
                    <select value={p.role} onChange={e => changeRole(p.id, e.target.value)}
                      disabled={isSelf}
                      className={`appearance-none cursor-pointer text-xs font-medium pl-2 pr-6 py-1 rounded-lg border border-current/20 focus:outline-none ${roleStyle[p.role] || 'bg-[var(--color-border-soft)] text-[var(--color-text-muted)]'} ${isSelf ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      {ROLES.map(r => <option key={r} value={r} className="bg-[var(--color-surface-raised)] text-[var(--color-text)]">{r}</option>)}
                    </select>
                    {!isSelf && (
                      <svg className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 opacity-60" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>
                    )}
                  </div>
                  <StatusSelect value={displayApproval} options={APPROVAL_DISPLAY_OPTIONS} styleMap={approvalDisplayStyle}
                    disabled={isSelf}
                    onChange={v => {
                      const rawValue = thaiToApproval[v]
                      if (!rawValue) return
                      if (rawValue === 'rejected' && p.approval_status === 'approved') {
                        setConfirmSuspend(p.id); return
                      }
                      applyApproval(p.id, rawValue)
                    }} />
                  {p.role === 'editor' && (
                    <button type="button" onClick={() => openBrandAccess(p.id, p.brand_access || [])}
                      className={`text-xs px-2 py-1 rounded-lg font-medium active:scale-[0.96] transition-[transform,background-color] ${(p.brand_access || []).length === 0 ? 'text-[var(--color-danger)] bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20' : 'text-[var(--color-success)] bg-[var(--color-success-soft)] border border-[var(--color-success)]/20'}`}>
                      {(p.brand_access || []).length === 0 ? 'ไม่มีสิทธิ์ Brand' : `${(p.brand_access || []).length} brand`}
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          {visibleCount < filtered.length && (
            <div className="p-4 text-center">
              <button onClick={() => setVisibleCount(v => v + 10)}
                className="text-sm text-[var(--color-accent-text)] font-medium hover:text-[var(--color-accent)] active:scale-[0.96] transition-[transform,color]">
                ดูเพิ่มเติม ({filtered.length - visibleCount} คน)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── DELETE confirm ─────────────────────────────────────── */}
      <ConfirmModal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteProfile(confirmDelete!)}
        loading={deleting}
        title="ยืนยันลบสมาชิก"
        message={(() => {
          const target = profiles.find(p => p.id === confirmDelete)
          return <>ลบ <strong>{target?.name}</strong> ({target?.email}) ออกจากระบบถาวร บัญชีและข้อมูลทั้งหมดจะหายไปไม่สามารถกู้คืนได้</>
        })()}
      />

      {/* ── Brand Access Modal ──────────────────────────────────── */}
      {editingBrandAccess && (() => {
        const target = profiles.find(p => p.id === editingBrandAccess)
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
            <div className="bg-[var(--color-surface-raised)] rounded-2xl shadow-[var(--shadow-lg)] w-full max-w-md overflow-hidden">
              {/* Header */}
              <div className="px-6 py-5 border-b border-[var(--color-border-soft)] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[var(--color-text)]">กำหนดสิทธิ์ Brand</h2>
                  <p className="text-xs text-[var(--color-text-faint)] mt-0.5">
                    <span className="font-medium text-[var(--color-text-muted)]">{target?.name}</span>
                    {' — editor เห็นเฉพาะ product/content ของ brand ที่เลือก'}
                  </p>
                </div>
                <button onClick={() => setEditingBrandAccess(null)} className="text-[var(--color-border)] hover:text-[var(--color-text-muted)] active:scale-[0.96] transition-[transform,color] p-1">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                    <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                  </svg>
                </button>
              </div>

              {/* Brand checklist */}
              <div className="px-6 py-4 space-y-2">
                {allBrands.length === 0 ? (
                  <p className="text-sm text-[var(--color-text-faint)] text-center py-4">ยังไม่มีข้อมูล Brand ในระบบ</p>
                ) : allBrands.map(brand => {
                  const checked = brandAccessDraft.includes(brand)
                  return (
                    <label
                      key={brand}
                      className={`flex items-center gap-3 px-4 py-3 rounded-xl border cursor-pointer transition-colors
                        ${checked
                          ? 'bg-[var(--color-success-soft)] border-[var(--color-success)]/30 text-[var(--color-success)]'
                          : 'bg-[var(--color-surface-raised)] border-[var(--color-border-soft)] text-[var(--color-text)] hover:bg-[var(--color-surface)]'
                        }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBrand(brand)}
                        className="w-4 h-4 rounded shrink-0"
                      />
                      <span className="text-sm font-medium flex-1">{brand}</span>
                      {checked && (
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-[var(--color-success)] shrink-0">
                          <polyline points="20 6 9 17 4 12"/>
                        </svg>
                      )}
                    </label>
                  )
                })}
              </div>

              {/* Summary */}
              <div className="px-6 pb-2">
                {brandAccessDraft.length === 0 ? (
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-xl">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-[var(--color-danger)] shrink-0">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <p className="text-xs text-[var(--color-danger)]">ไม่เลือก Brand ใดเลย — editor จะมองไม่เห็นข้อมูลใดๆ</p>
                  </div>
                ) : (
                  <div className="px-3 py-2.5 bg-[var(--color-success-soft)] border border-[var(--color-success)]/20 rounded-xl">
                    <p className="text-xs text-[var(--color-success)]">
                      เข้าถึงได้: <span className="font-semibold">{brandAccessDraft.join(', ')}</span>
                    </p>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-2 px-6 py-4">
                <button
                  onClick={saveBrandAccess}
                  disabled={savingBrandAccess}
                  className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-xl text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] active:scale-[0.96] transition-[transform,background-color]"
                >
                  {savingBrandAccess ? 'กำลังบันทึก...' : 'บันทึกสิทธิ์'}
                </button>
                <button
                  onClick={() => setEditingBrandAccess(null)}
                  className="px-5 py-2.5 text-sm text-[var(--color-text-muted)] rounded-xl hover:bg-[var(--color-border-soft)] active:scale-[0.96] transition-[transform,background-color]"
                >
                  ยกเลิก
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
