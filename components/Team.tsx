'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile, useCan } from '@/lib/profile-context'
import StatusSelect from './StatusSelect'
import SearchInput from './SearchInput'
import { EmptyStateBlock, CardSkeleton } from './TableState'
import { showToast } from './Toast'
import { ConfirmModal } from './Modal'
import { btnDanger, pagePadCls, dateInputCls } from '@/lib/cx'
import { IconTrash } from '@/lib/icons'
import { roleStyle, approvalStatusStyle } from '@/lib/status-styles'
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
  // Border radius
  radiusSm: 'var(--radius-sm)',
  radiusMd: 'var(--radius-md)',
  radiusLg: 'var(--radius-lg)',
  // Shadows
  shadowSm: 'var(--shadow-sm)',
  shadowMd: 'var(--shadow-md)',
} as const

type ProfileRow = Tables<'profiles'>

const ROLES = ['admin', 'manager', 'editor', 'viewer']

const approvalLabel: Record<string, string> = {
  pending:  'รออนุมัติ',
  approved: 'อนุมัติแล้ว',
  rejected: 'ปฏิเสธ',
}


const APPROVAL_DISPLAY_OPTIONS = ['รออนุมัติ', 'อนุมัติแล้ว', 'ปฏิเสธ']
const approvalStatusStyleThai: Record<string, string> = {
  'รออนุมัติ':   approvalStatusStyle.pending,
  'อนุมัติแล้ว': approvalStatusStyle.approved,
  'ปฏิเสธ':     approvalStatusStyle.rejected,
}
const thaiToApproval: Record<string, string> = {
  'รออนุมัติ':   'pending',
  'อนุมัติแล้ว': 'approved',
  'ปฏิเสธ':     'rejected',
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
    <div className={pagePadCls}>

      {/* Header */}
      <PageHeader
        eyebrow="จัดการ"
        title="ทีม"
        sub="อนุมัติ ปฏิเสธ และกำหนดบทบาทของผู้ใช้"
      />

      {/* ── Summary cards ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 md:gap-4">
        {[
          { key: 'pending',  label: 'รออนุมัติ',   count: pendingCount,  color: 'text-[var(--color-warning)]',   ring: 'border-[var(--color-warning)] ring-[var(--color-warning-soft)]' },
          { key: 'approved', label: 'อนุมัติแล้ว', count: approvedCount, color: 'text-[var(--color-success)]', ring: 'border-[var(--color-success)] ring-[var(--color-success-soft)]' },
          { key: 'rejected', label: 'ปฏิเสธ',      count: rejectedCount, color: 'text-[var(--color-danger)]',     ring: 'border-[var(--color-danger)] ring-[var(--color-danger-soft)]' },
        ].map(({ key, label, count, color, ring }) => (
          <button key={key} onClick={() => setFilter(filter === key ? 'all' : key)}
            className={`bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border p-5 text-left transition-all active:scale-[0.96] transition-[transform,background-color,box-shadow] shadow-[var(--shadow-sm)] ${filter === key ? `${ring} ring-2` : 'border-[var(--color-border-soft)] hover:border-[var(--color-border)]'}`}
          >
            <p className="text-xs text-[var(--color-text-faint)] mb-3">{label}</p>
            <p className={`text-2xl font-semibold leading-none tabular-nums ${color}`}>{count}</p>
            <p className="text-xs text-[var(--color-text-faint)] mt-2">คน</p>
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
          <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {error}</span>
          <button onClick={load} className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0 active:scale-[0.96] transition-transform">ลองใหม่</button>
        </div>
      )}

      {/* Suspend confirmation banner */}
      {confirmSuspend && (() => {
        const p = profiles.find(x => x.id === confirmSuspend)
        return (
          <div className="bg-[var(--color-warning-soft)] border border-[var(--color-warning)]/30 rounded-[var(--radius-md)] px-4 py-3 flex items-center justify-between gap-4">
            <p className="text-sm text-[var(--color-text)]">
              ยืนยันระงับสิทธิ์ <strong>{p?.name}</strong>? ผู้ใช้จะเข้าระบบไม่ได้จนกว่า admin จะอนุมัติใหม่
            </p>
            <div className="flex gap-2 shrink-0">
              <button
                onClick={() => applyApproval(confirmSuspend, 'rejected')}
                className="text-xs bg-[var(--color-danger)] text-white px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-danger)]/90 active:scale-[0.96] transition-[transform,background-color] font-medium"
              >
                ระงับ
              </button>
              <button
                onClick={() => setConfirmSuspend(null)}
                className="text-xs text-[var(--color-text-muted)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-border-soft)] active:scale-[0.96] transition-[transform,background-color]"
              >
                ยกเลิก
              </button>
            </div>
          </div>
        )
      })()}

      {/* ── Table ─────────────────────────────────────────────── */}
      {/* ── Toolbar: search + filters + count ─────────────────── */}
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="ค้นหาชื่อหรืออีเมล..." />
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
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-[var(--color-text-faint)] tabular-nums">{filtered.length} คน</span>
          {filter !== 'all' && (
            <button onClick={() => setFilter('all')} className="text-xs text-[var(--color-accent-text)] hover:text-[var(--color-accent)] transition-colors">
              ดูทั้งหมด
            </button>
          )}
        </div>
      </div>

      {/* ── Member card grid (desktop + mobile) ─────────────────── */}
      {loading ? (
        <CardSkeleton rows={4} />
      ) : filtered.length === 0 ? (
        <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)]">
          <EmptyStateBlock message="ไม่พบสมาชิกที่ตรงเงื่อนไข" />
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 stagger-card">
          {filtered.slice(0, visibleCount).map(p => {
            const isSelf = p.id === me.id
            const displayApproval = approvalLabel[p.approval_status] || p.approval_status
            return (
              <div key={p.id}
                className={`bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border p-5 flex flex-col gap-4 hover:shadow-[var(--shadow-sm)] transition-[border-color,box-shadow] duration-150
                  ${p.approval_status === 'pending' ? 'border-[var(--color-warning)]/40' : 'border-[var(--color-border-soft)] hover:border-[var(--color-accent-ring)]'}`}>

                {/* ── Header: avatar + name + email ── */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center font-semibold text-sm shrink-0 bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]">
                    {p.name?.[0]?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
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
                        className="group flex items-center gap-1 font-semibold text-[15px] text-[var(--color-text)] hover:text-[var(--color-accent-text)] active:scale-[0.96] transition-[transform,color] text-left"
                      >
                        {p.name}
                        <svg className="opacity-0 group-hover:opacity-40 transition-opacity shrink-0" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                      </button>
                    )}
                    {isSelf && <span className="ml-1.5 text-[10px] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] px-1.5 py-0.5 rounded-full font-medium">คุณ</span>}
                    <p className="text-xs text-[var(--color-text-faint)] truncate mt-0.5">{p.email}</p>
                    <p className="text-xs text-[var(--color-text-faint)] mt-0.5">
                      สมัคร {p.created_at ? new Date(p.created_at).toLocaleDateString('th-TH', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'}
                    </p>
                  </div>
                  {canDelete && !isSelf && (
                    <button onClick={() => setConfirmDelete(p.id)} title="ลบสมาชิก"
                      className="shrink-0 p-2 text-[var(--color-text-faint)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] rounded-[var(--radius-sm)] transition-colors">
                      <IconTrash />
                    </button>
                  )}
                </div>

                {/* ── Role + status ── */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="relative inline-flex">
                    <select value={p.role} onChange={e => changeRole(p.id, e.target.value)}
                      disabled={isSelf}
                      className={`appearance-none cursor-pointer text-xs font-medium pl-2.5 pr-6 py-1 rounded-[var(--radius-md)] border border-current/20 focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] ${roleStyle[p.role] || 'bg-[var(--color-border-soft)] text-[var(--color-text-muted)]'} ${isSelf ? 'opacity-50 cursor-not-allowed' : ''}`}>
                      {ROLES.map(r => <option key={r} value={r} className="bg-[var(--color-surface-raised)] text-[var(--color-text)]">{r}</option>)}
                    </select>
                    {!isSelf && (
                      <svg className="pointer-events-none absolute right-1.5 top-1/2 -translate-y-1/2 opacity-60" width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><polyline points="6 9 12 15 18 9"/></svg>
                    )}
                  </div>
                  <StatusSelect value={displayApproval || 'รออนุมัติ'} options={APPROVAL_DISPLAY_OPTIONS}
                    styleMap={approvalStatusStyleThai} disabled={isSelf}
                    onChange={v => {
                      const rawValue = thaiToApproval[v]
                      if (!rawValue) return
                      if (rawValue === 'rejected' && p.approval_status === 'approved') {
                        setConfirmSuspend(p.id); return
                      }
                      applyApproval(p.id, rawValue)
                    }} />
                </div>

                {/* ── Brand access (editor only) ── */}
                {p.role === 'editor' && (
                  <button type="button" onClick={() => openBrandAccess(p.id, p.brand_access || [])}
                    className={`self-start text-xs px-2.5 py-1 rounded-[var(--radius-md)] font-medium active:scale-[0.96] transition-[transform,background-color]
                      ${(p.brand_access || []).length === 0
                        ? 'text-[var(--color-danger)] bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20'
                        : 'text-[var(--color-success)] bg-[var(--color-success-soft)] border border-[var(--color-success)]/20'}`}>
                    {(p.brand_access || []).length === 0 ? 'ไม่มีสิทธิ์ Brand — ตั้งค่า' : `${(p.brand_access || []).length} brand — จัดการ`}
                  </button>
                )}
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
            ดูเพิ่มเติม ({filtered.length - visibleCount} คน)
          </button>
        </div>
      )}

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
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'var(--color-overlay)' }}>
            <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] shadow-[var(--shadow-lg)] w-full max-w-md overflow-hidden">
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
                      className={`flex items-center gap-3 px-4 py-3 rounded-[var(--radius-md)] border cursor-pointer transition-colors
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
                  <div className="flex items-center gap-2 px-3 py-2.5 bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-md)]">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="text-[var(--color-danger)] shrink-0">
                      <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <p className="text-xs text-[var(--color-danger)]">ไม่เลือก Brand ใดเลย — editor จะมองไม่เห็นข้อมูลใดๆ</p>
                  </div>
                ) : (
                  <div className="px-3 py-2.5 bg-[var(--color-success-soft)] border border-[var(--color-success)]/20 rounded-[var(--radius-md)]">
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
                  className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] active:scale-[0.96] transition-[transform,background-color]"
                >
                  {savingBrandAccess ? 'กำลังบันทึก...' : 'บันทึกสิทธิ์'}
                </button>
                <button
                  onClick={() => setEditingBrandAccess(null)}
                  className="px-5 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-border-soft)] active:scale-[0.96] transition-[transform,background-color]"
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
