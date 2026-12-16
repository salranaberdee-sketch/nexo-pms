'use client'

import { sendNotify } from '@/lib/notify-client'
import React, { useEffect, useState, useMemo } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useCan, useProfile } from '@/lib/profile-context'
import ProfilePicker from './ProfilePicker'
import MultiPersonPicker from './MultiPersonPicker'
import SearchInput from './SearchInput'
import { TableSkeleton, EmptyState } from './TableState'
import { todayStr, SOON_DAYS } from '@/lib/utils'
import StatusSelect from './StatusSelect'
import InlinePersonPicker, { type ProfileOption } from './InlinePersonPicker'
import InlineMultiPersonPicker from './InlineMultiPersonPicker'
import { showToast } from './Toast'
import Modal, { Field, ConfirmModal } from './Modal'
import ContentAssets, { type ContentAsset } from './ContentAssets'
import { useContentTypes, type ContentType } from './ContentTypeManager'
import ContentTypeManager from './ContentTypeManager'
import ContentSettingsPanel from './ContentSettingsPanel'
import { useSettings } from '@/lib/app-settings'
import { inputCls, selectCls, btnPrimary, btnSecondary, btnDanger, thCls, tdCls, tableWrapCls, pagePadCls, dateInputCls } from '@/lib/cx'
import { IconPlus, IconPencil, IconTrash, IconChevronDown } from '@/lib/icons'
import { contentStatusStyle as statusStyle } from '@/lib/status-styles'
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

import { useOfflineCache } from '@/lib/offline-cache'

// ─── Types ────────────────────────────────────────────────────────────────────

type Content = Tables<'contents'>

const STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์', 'โพสต์แล้ว']

// Helpers derived from dynamic content_types list
function typeStyleOf(contentTypes: ContentType[], name: string): string {
  return contentTypes.find(t => t.name === name)?.color ?? 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'
}

const DONE_STATUS = 'โพสต์แล้ว'
const TODAY = todayStr()
const TODAY_MS = new Date(TODAY).getTime()

const EMPTY_ADD_FORM = {
  product_id: '', seq: '', type: '', title: '',
  objective: '', channel: '', hook: '', message: '', cta: '', format_size: '',
  assigned_to: '', assigned_to_id: '',
  extra_assignee_ids: [] as string[],
  extra_assignees:    [] as string[],
  producer: '', producer_id: '',
  approver: '', approver_id: '',
  extra_approver_ids: [] as string[],
  extra_approvers:    [] as string[],
  deadline: '', status: 'รอผลิต',
  production_cost: '',
  poster: '', poster_id: '',
  scheduled_post_date: '',
  issues: '',
}

const EMPTY_EDIT_FORM = {
  product_id: '', seq: '', type: '', title: '',
  objective: '', channel: '', hook: '', message: '', cta: '', format_size: '',
  deadline: '',
  assigned_to: '', assigned_to_id: '',
  extra_assignee_ids: [] as string[],
  extra_assignees:    [] as string[],
  producer: '', producer_id: '',
  approver: '', approver_id: '',
  extra_approver_ids: [] as string[],
  extra_approvers:    [] as string[],
  status: 'รอผลิต',
  production_cost: '',
  poster: '', poster_id: '',
  scheduled_post_date: '',
  actual_submit_date: '',
  approved_at: '',
  actual_post_date: '',
  post_link: '',
  file_link: '',
  issues: '',
}

export default function Contents() {
  const searchParams = useSearchParams()
  const initialProduct = searchParams.get('product') || 'all'
  const me = useProfile()

  // Dynamic content types from DB
  const { contentTypes } = useContentTypes()

  const [contents, setContents]             = useState<Content[]>([])
  const [products, setProducts]             = useState<Tables<'products'>[]>([])
  const [profileOptions, setProfileOptions] = useState<ProfileOption[]>([])
  const [filterProduct, setFilterProduct]   = useState(initialProduct)
  const [filterStatus, setFilterStatus]     = useState('all')
  const [search, setSearch]                 = useState('')
  const [loading, setLoading]               = useState(true)
  const [loadError, setLoadError]           = useState('')

  // Add modal
  const [showAdd, setShowAdd]   = useState(false)
  const [addForm, setAddForm]   = useState({ ...EMPTY_ADD_FORM })
  const [saving, setSaving]     = useState(false)
  const [addError, setAddError] = useState('')

  // Edit modal
  const [editingRow, setEditingRow] = useState<Content | null>(null)
  const [editForm, setEditForm]     = useState({ ...EMPTY_EDIT_FORM })
  const [savingEdit, setSavingEdit] = useState(false)
  const [editError, setEditError]   = useState('')

  // Delete confirm
  const [confirmDelete, setConfirmDelete] = useState<number | null>(null)
  const [deleting, setDeleting] = useState(false)

  // Confirm action (for status change validation)
  const [confirmAction, setConfirmAction] = useState<{
    title: string
    message: string
    onConfirm: () => void
    onCancel: () => void
  } | null>(null)

  const canInsert = useCan('insert', 'contents')
  const canUpdate = useCan('update', 'contents')
  const canDelete = useCan('delete', 'contents')
  const supabase = createClient()
  const idb = useOfflineCache()
  const CACHE_STORE = 'contents'
  const CACHE_TTL   = 5 * 60 * 1000 // 5 min — contents change frequently
  const { channels: settingChannels, defaultChannel, objectives: settingObjectives = [] } = useSettings()

  // Expanded row state — shows assets panel
  const [expandedId, setExpandedId] = useState<number | null>(null)
  // Assets cache keyed by content_id (full list, loaded on expand)
  const [assetsMap, setAssetsMap] = useState<Record<number, ContentAsset[]>>({})
  // Asset counts pre-loaded on page load for badge display
  const [assetCounts, setAssetCounts] = useState<Record<number, number>>({})
  // Work-order counts pre-loaded for badge display
  const [workOrderCounts, setWorkOrderCounts] = useState<Record<number, number>>({})

  // Approvers = admin/manager only
  const approverOptions = useMemo(
    () => profileOptions.filter(p => p.role === 'admin' || p.role === 'manager'),
    [profileOptions],
  )

  async function load() {
    setLoadError('')
    const [c, p, pr] = await Promise.all([
      supabase
        .from('contents')
        .select('id, product_id, seq, type, title, objective, hook, message, cta, format_size, assigned_to, assigned_to_id, extra_assignee_ids, extra_assignees, producer, producer_id, approver, approver_id, extra_approver_ids, extra_approvers, deadline, status, production_cost, acknowledged_at, assigned_date, created_at, file_link, post_link, channel, actual_submit_date, approved_at, poster, poster_id, scheduled_post_date, actual_post_date, issues')
        .order('product_id').order('seq'),
      supabase.from('products').select('product_id, name, brand'),
      supabase.from('profiles').select('id, name, role, brand_access').eq('approval_status', 'approved').order('name'),
    ])
    if (c.error) { setLoadError(c.error.message); setLoading(false); return }

    // Pre-load asset counts for all content IDs in one query
    const contentIds = (c.data || []).map((row: any) => row.id)
    let assetCounts: Record<number, number> = {}
    // Work-order counts (📋) tracked separately for badge display
    let workOrderCounts: Record<number, number> = {}
    if (contentIds.length > 0) {
      const { data: countData } = await supabase
        .from('content_assets')
        .select('content_id, category')
        .in('content_id', contentIds)
      if (countData) {
        for (const row of countData) {
          assetCounts[row.content_id] = (assetCounts[row.content_id] || 0) + 1
          if (row.category === 'work_order') {
            workOrderCounts[row.content_id] = (workOrderCounts[row.content_id] || 0) + 1
          }
        }
      }
    }

    setContents(c.data || [])
    setProducts(p.data || [])
    setProfileOptions(pr.data || [])
    setAssetCounts(assetCounts)
    setWorkOrderCounts(workOrderCounts)
    setLoading(false)
    // Persist to IDB — asset counts excluded (derived, re-fetched every time)
    idb?.set(CACHE_STORE, me.id, {
      contents: c.data || [],
      products: p.data || [],
      profiles: pr.data || [],
    }).catch(() => {})
  }

  useEffect(() => {
    async function bootstrap() {
      const hit = await idb?.get<{
        contents: Content[]
        products: Tables<'products'>[]
        profiles: ProfileOption[]
      }>(CACHE_STORE, me.id, CACHE_TTL)
      if (hit) {
        setContents(hit.data.contents || [])
        setProducts(hit.data.products || [])
        setProfileOptions(hit.data.profiles || [])
        setLoading(false)
        if (!hit.stale && !navigator.onLine) return
      }
      load()
    }
    bootstrap()
  }, [idb])

  useEffect(() => {
    const p = searchParams.get('product')
    if (p) setFilterProduct(p)
  }, [searchParams])

  // Filter profiles by brand of selected product (if brand_access is populated)
  function getProfilesForProduct(product_id: string): ProfileOption[] {
    const product = products.find(p => p.product_id === product_id)
    if (!product?.brand) return profileOptions
    return profileOptions.filter(p =>
      p.role === 'admin' || p.role === 'manager' ||
      !p.brand_access?.length ||
      (p.brand_access as string[]).includes(product.brand!),
    )
  }

  // ── Log assignment change ─────────────────────────────────────
  async function logAssignment(
    content_id: number,
    role: 'assigned_to' | 'producer' | 'approver',
    assigned_to_id: string | null,
    assigned_to_name: string,
  ) {
    if (!assigned_to_id) return
    await supabase.from('content_assignment_log').insert([{
      content_id,
      role,
      assigned_to_id,
      assigned_to_name,
      assigned_by_id: me.id,
      assigned_by_name: me.name,
    }])
  }

  // ── Assets ────────────────────────────────────────────────────
  async function loadAssets(contentId: number) {
    // Use undefined check — empty array [] is falsy-enough but we distinguish "not loaded" vs "loaded empty"
    if (assetsMap[contentId] !== undefined) return
    const { data, error } = await supabase
      .from('content_assets')
      .select('id, content_id, asset_type, category, label, url, storage_path, file_size, mime_type, sort_order, uploaded_by, created_at')
      .eq('content_id', contentId)
      .order('sort_order')
      .order('created_at')
    if (!error) {
      setAssetsMap(prev => ({ ...prev, [contentId]: (data || []) as ContentAsset[] }))
    }
  }

  function handleExpandRow(contentId: number) {
    if (expandedId === contentId) {
      setExpandedId(null)
    } else {
      setExpandedId(contentId)
      loadAssets(contentId)
    }
  }

  // ── Add ──────────────────────────────────────────────────────
  const suggestedSeq = useMemo(() => {
    if (!addForm.product_id) return 0
    const seqs = contents.filter(c => c.product_id === addForm.product_id).map(c => Number(c.seq) || 0)
    return seqs.length ? Math.max(0, ...seqs) + 1 : 1
  }, [addForm.product_id, contents])

  async function saveAdd() {
    if (!addForm.deadline) { setAddError('กรุณาระบุกำหนดส่ง — ใช้แจ้งเตือนงานใกล้/เลยกำหนด'); return }
    setSaving(true); setAddError('')
    const { data: inserted, error: insErr } = await supabase.from('contents').insert([{
      product_id:      addForm.product_id,
      seq:             Number(addForm.seq) || suggestedSeq || 1,
      type:            addForm.type,
      title:           addForm.title,
      objective:       addForm.objective || null,
      channel:         addForm.channel || null,
      hook:            addForm.hook || null,
      message:         addForm.message   || null,
      cta:             addForm.cta       || null,
      format_size:     addForm.format_size || null,
      assigned_to:     addForm.assigned_to || null,
      assigned_to_id:  addForm.assigned_to_id || null,
      assigned_date:   addForm.assigned_to_id ? todayStr() : null,
      extra_assignee_ids: addForm.extra_assignee_ids,
      extra_assignees:    addForm.extra_assignees,
      producer:        addForm.producer || null,
      producer_id:     addForm.producer_id || null,
      approver:        addForm.approver || null,
      approver_id:     addForm.approver_id || null,
      extra_approver_ids: addForm.extra_approver_ids,
      extra_approvers:    addForm.extra_approvers,
      deadline:        addForm.deadline || null,
      status:          addForm.status,
      production_cost: Number(addForm.production_cost) || 0,
      scheduled_post_date: addForm.scheduled_post_date || null,
      issues:          addForm.issues || null,
    }]).select('id').single()
    if (insErr) { setAddError(insErr.message); setSaving(false); return }
    // Log assignments
    if (inserted?.id) {
      const logs = []
      if (addForm.assigned_to_id) logs.push(logAssignment(inserted.id, 'assigned_to', addForm.assigned_to_id, addForm.assigned_to))
      if (addForm.producer_id)    logs.push(logAssignment(inserted.id, 'producer', addForm.producer_id, addForm.producer))
      if (addForm.approver_id)    logs.push(logAssignment(inserted.id, 'approver', addForm.approver_id, addForm.approver))
      await Promise.all(logs)
    }
    setShowAdd(false)
    setAddForm({ ...EMPTY_ADD_FORM })
    await load()
    setSaving(false)
    showToast('เพิ่ม Content แล้ว')
  }

  // ── Edit ─────────────────────────────────────────────────────
  function openEdit(c: any) {
    setEditingRow(c)
    setEditForm({
      product_id:     c.product_id || '',
      seq:            String(c.seq ?? ''),
      type:           c.type || 'GRAPHIC',
      title:          c.title || '',
      objective:      c.objective || '',
      channel:        c.channel || '',
      hook:           c.hook || '',
      message:        (c as any).message || '',
      cta:            (c as any).cta     || '',
      format_size:    c.format_size || '',
      deadline:       c.deadline || '',
      assigned_to:    c.assigned_to || '',
      assigned_to_id: c.assigned_to_id || '',
      extra_assignee_ids: (c as any).extra_assignee_ids || [],
      extra_assignees:    (c as any).extra_assignees    || [],
      producer:       c.producer || '',
      producer_id:    c.producer_id || '',
      approver:       c.approver || '',
      approver_id:    c.approver_id || '',
      extra_approver_ids: (c as any).extra_approver_ids || [],
      extra_approvers:    (c as any).extra_approvers    || [],
      status:         c.status || 'รอผลิต',
      production_cost: String(c.production_cost ?? 0),
      poster:         c.poster || '',
      poster_id:      c.poster_id || '',
      scheduled_post_date: c.scheduled_post_date || '',
      actual_submit_date:  c.actual_submit_date || '',
      approved_at:    c.approved_at || '',
      actual_post_date:    c.actual_post_date || '',
      post_link:      c.post_link || '',
      file_link:      c.file_link || '',
      issues:         c.issues || '',
    })
    setEditError('')
  }

  async function saveEdit() {
    if (!editingRow) return
    if (!editForm.deadline) { setEditError('กรุณาระบุกำหนดส่ง — ใช้แจ้งเตือนงานใกล้/เลยกำหนด'); return }
    setSavingEdit(true); setEditError('')

    const prevProducerId  = editingRow.producer_id
    const prevApproverId  = editingRow.approver_id
    const prevAssigneeId  = editingRow.assigned_to_id

    // Reset acknowledged_at when producer changes
    const producerChanged  = editForm.producer_id !== (prevProducerId || '')
    const assigneeChanged  = editForm.assigned_to_id !== (prevAssigneeId || '')

    const { error: updErr } = await supabase.from('contents').update({
      product_id:     editForm.product_id,
      seq:            Number(editForm.seq) || editingRow.seq,
      type:           editForm.type,
      title:          editForm.title,
      objective:      editForm.objective || null,
      channel:        editForm.channel || null,
      hook:           editForm.hook || null,
      message:        editForm.message   || null,
      cta:            editForm.cta       || null,
      format_size:    editForm.format_size || null,
      deadline:       editForm.deadline || null,
      assigned_to:    editForm.assigned_to || null,
      assigned_to_id: editForm.assigned_to_id || null,
      assigned_date:  assigneeChanged && editForm.assigned_to_id ? todayStr() : editingRow.assigned_date,
      extra_assignee_ids: editForm.extra_assignee_ids,
      extra_assignees:    editForm.extra_assignees,
      producer:       editForm.producer || null,
      producer_id:    editForm.producer_id || null,
      approver:       editForm.approver || null,
      approver_id:    editForm.approver_id || null,
      extra_approver_ids: editForm.extra_approver_ids,
      extra_approvers:    editForm.extra_approvers,
      status:         editForm.status,
      production_cost: Number(editForm.production_cost) || 0,
      poster:         editForm.poster || null,
      poster_id:      editForm.poster_id || null,
      scheduled_post_date: editForm.scheduled_post_date || null,
      actual_submit_date:  editForm.actual_submit_date || null,
      approved_at:    editForm.approved_at || null,
      actual_post_date:    editForm.actual_post_date || null,
      post_link:      editForm.post_link || null,
      file_link:      editForm.file_link || null,
      issues:         editForm.issues || null,
      // Clear acknowledgement when producer reassigned (new person hasn't seen it yet)
      ...(producerChanged ? { acknowledged_at: null, acknowledged_by: null } : {}),
    }).eq('id', editingRow.id)

    setSavingEdit(false)
    if (updErr) { setEditError(updErr.message); showToast(updErr.message, 'error'); return }

    // Log assignment changes
    const logs = []
    if (assigneeChanged && editForm.assigned_to_id)
      logs.push(logAssignment(editingRow.id, 'assigned_to', editForm.assigned_to_id, editForm.assigned_to))
    if (producerChanged && editForm.producer_id)
      logs.push(logAssignment(editingRow.id, 'producer', editForm.producer_id, editForm.producer))
    if (editForm.approver_id !== (prevApproverId || '') && editForm.approver_id)
      logs.push(logAssignment(editingRow.id, 'approver', editForm.approver_id, editForm.approver))
    await Promise.all(logs)

    setContents(prev => prev.map(c => c.id === editingRow.id ? {
      ...c, ...editForm,
      seq: Number(editForm.seq) || editingRow.seq,
      production_cost: Number(editForm.production_cost) || 0,
      ...(producerChanged ? { acknowledged_at: null } : {}),
    } : c))
    setEditingRow(null)
    showToast('บันทึกแล้ว')
  }

  // ── Delete ────────────────────────────────────────────────────
  async function deleteRow(id: number) {
    setDeleting(true)
    const { error: delErr } = await supabase.from('contents').delete().eq('id', id)
    setDeleting(false)
    if (delErr) { showToast(delErr.message, 'error'); return }
    setConfirmDelete(null)
    setContents(prev => prev.filter(c => c.id !== id))
    showToast('ลบ Content แล้ว')
  }

  // ── Status / assignee — quick inline updates ─────────────────
  async function updateStatus(id: number, status: string) {
    const content = contents.find(c => c.id === id)
    if (!content) return

    // Hard rule: nobody can approve work that has no approver (DB enforces the same)
    if (status === 'รออนุมัติ' && !content.approver_id && !(content.extra_approver_ids || []).length) {
      showToast('ต้องเลือกผู้อนุมัติก่อนส่งงานรออนุมัติ — กดแก้ไขแล้วเลือกผู้อนุมัติ', 'error')
      return
    }

    // Soft validation — warn if required fields missing
    let missingFields: string[] = []
    if (status === 'รออนุมัติ' && !content.file_link) {
      missingFields.push('ไฟล์งาน')
    }
    if (status === 'กำหนดโพสต์' && !content.scheduled_post_date) {
      missingFields.push('วันที่กำหนดโพสต์')
    }
    if (status === 'โพสต์แล้ว' && !content.post_link) {
      missingFields.push('ลิงก์โพสต์')
    }

    if (missingFields.length > 0) {
      const confirmed = await new Promise<boolean>(resolve => {
        setConfirmAction({
          title: 'ข้อมูลยังไม่ครบ',
          message: `Content "${content.title}" ยังไม่มี: ${missingFields.join(', ')}\n\nต้องการเปลี่ยนสถานะเป็น "${status}" ต่อหรือไม่?`,
          onConfirm: () => { resolve(true); setConfirmAction(null) },
          onCancel: () => { resolve(false); setConfirmAction(null) },
        })
      })
      if (!confirmed) return
    }

    // If changing to "อนุมัติแล้ว", use approveContent logic
    if (status === 'อนุมัติแล้ว') {
      if (!isApproverOf(content)) {
        showToast('คุณไม่มีสิทธิ์อนุมัติ Content นี้', 'error')
        return
      }
      await approveContent(content)
      return
    }

    // Store old values for undo
    const oldStatus = content.status
    const oldApprovedAt = content.approved_at

    // Optimistic update
    setContents(prev => prev.map(c => c.id === id ? { ...c, status } : c))

    // API call
    const { error: updErr } = await supabase.from('contents').update({ status }).eq('id', id)
    
    if (updErr) {
      // Rollback on error
      setContents(prev => prev.map(c => c.id === id ? { ...c, status: oldStatus } : c))
      showToast(updErr.message, 'error')
      return
    }

    sendNotify({ kind: 'content', contentId: id, event: 'status' })

    // Success toast with undo
    const undoToastId = showToast(
      `เปลี่ยนเป็น ${status} แล้ว`,
      'success',
      5000,
      {
        label: 'เลิกทำ',
        onClick: async () => {
          // Undo: revert status (and approved_at if was approved)
          const updates: any = { status: oldStatus }
          if (oldStatus === 'อนุมัติแล้ว') {
            updates.approved_at = oldApprovedAt
          }
          
          const { error } = await supabase.from('contents').update(updates).eq('id', id)
          if (error) {
            showToast(error.message, 'error')
          } else {
            setContents(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c))
            showToast('ย้อนกลับสถานะแล้ว')
          }
        }
      }
    )
  }

  async function updateAssignee(id: number, assigned_to_id: string, assigned_to: string) {
    const old = contents.find(c => c.id === id)
    const prevId = old?.assigned_to_id || ''
    const { error: updErr } = await supabase.from('contents').update({
      assigned_to_id: assigned_to_id || null,
      assigned_to,
      assigned_date: assigned_to_id ? todayStr() : null,
    }).eq('id', id)
    if (updErr) {
      showToast(updErr.message, 'error')
    } else {
      setContents(prev => prev.map(c => c.id === id ? { ...c, assigned_to_id, assigned_to } : c))
      if (assigned_to_id && assigned_to_id !== prevId) {
        await logAssignment(id, 'assigned_to', assigned_to_id, assigned_to)
        sendNotify({ kind: 'content', contentId: id, event: 'assigned' })
      }
    }
  }

  // ── Inline update extra assignees ─────────────────────────
  async function updateExtraAssignees(id: number, extra_assignee_ids: string[], extra_assignees: string[]) {
    const { error } = await supabase.from('contents').update({
      extra_assignee_ids,
      extra_assignees,
    }).eq('id', id)
    if (error) { showToast(error.message, 'error'); return }
    setContents(prev => prev.map(c =>
      c.id === id ? { ...c, extra_assignee_ids, extra_assignees } as any : c,
    ))
  }

  // ── Inline approve — only callable by the content's approver or extra_approvers ──
  async function approveContent(c: any) {
    const today = todayStr()
    const { error } = await supabase.from('contents').update({
      status: 'อนุมัติแล้ว',
      approved_at: today,
    }).eq('id', c.id)
    if (error) { showToast(error.message, 'error'); return }
    setContents(prev => prev.map(x => x.id === c.id ? { ...x, status: 'อนุมัติแล้ว', approved_at: today } : x))
    showToast('อนุมัติ Content แล้ว ✓')
    sendNotify({ kind: 'content', contentId: c.id, event: 'status' })
  }

  // Helper: is current user one of the approvers for this content?
  function isApproverOf(c: any): boolean {
    if (me.role === 'admin' || me.role === 'manager') return true
    if (c.approver_id === me.id) return true
    if ((c.extra_approver_ids || []).includes(me.id)) return true
    return false
  }

  // ── Filters ──────────────────────────────────────────────────
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo]     = useState('')

  const filtered = useMemo(() => contents.filter(c =>
    (filterProduct === 'all' || c.product_id === filterProduct) &&
    (filterStatus === 'all' || c.status === filterStatus) &&
    (!dateFrom || (c.deadline && c.deadline >= dateFrom)) &&
    (!dateTo   || (c.deadline && c.deadline <= dateTo)) &&
    (search === '' || (() => {
      const q = search.toLowerCase()
      return (c.title || '').toLowerCase().includes(q)
        || (c.hook || '').toLowerCase().includes(q)
        || (c.product_id || '').toLowerCase().includes(q)
        || (c.assigned_to || '').toLowerCase().includes(q)
        || (c.producer || '').toLowerCase().includes(q)
        || (c.objective || '').toLowerCase().includes(q)
    })()),
  ), [contents, filterProduct, filterStatus, search, dateFrom, dateTo])

  const countByStatus = useMemo(
    () => STATUSES.reduce((acc, s) => ({ ...acc, [s]: contents.filter(c => c.status === s).length }), {} as Record<string, number>),
    [contents],
  )

  const hasFilters = filterProduct !== 'all' || filterStatus !== 'all' || search !== '' || !!dateFrom || !!dateTo

  // Pagination — reset when filters change
  const [visibleCount, setVisibleCount] = useState(10)
  useEffect(() => { setVisibleCount(10) }, [filterProduct, filterStatus, search, dateFrom, dateTo])

  // Tab: sync with ?tab= URL param
  const router = useRouter()
  const rawTab = searchParams.get('tab')
  const activeTab: 'list' | 'types' = rawTab === 'types' ? 'types' : 'list'

  function setActiveTab(tab: 'list' | 'types') {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === 'list') params.delete('tab')
    else params.set('tab', tab)
    router.replace(`/contents?${params.toString()}`)
  }

  return (
    <div className={pagePadCls}>

      {/* ── Page header ── */}
      <PageHeader
        eyebrow="Content"
        title="Content Pipeline"
        action={activeTab === 'list' && canInsert ? (
          <button onClick={() => { setAddForm({ ...EMPTY_ADD_FORM }); setAddError(''); setShowAdd(true) }}
            className={btnPrimary}>
            <IconPlus />เพิ่ม Content
          </button>
        ) : undefined}
      />

      {/* ── Tabs ──────────────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-[var(--color-border-soft)]">
        <button
          onClick={() => setActiveTab('list')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] duration-150 ${
            activeTab === 'list'
              ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]'
              : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          รายการ Content
        </button>
        <button
          onClick={() => setActiveTab('types')}
          className={`px-4 py-2.5 text-[13px] font-medium border-b-2 -mb-px transition-[color,border-color] duration-150 ${
            activeTab === 'types'
              ? 'border-[var(--color-accent)] text-[var(--color-accent-text)]'
              : 'border-transparent text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
          }`}
        >
          ตั้งค่า
        </button>
      </div>

      {/* ── Tab: ประเภท ───────────────────────────────────────── */}
      {activeTab === 'types' && (
        <ContentSettingsPanel />
      )}

      {/* ── Tab: รายการ (guard) ───────────────────────────────── */}
      {activeTab === 'list' && (<>

      {loadError && (
        <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
          <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {loadError}</span>
          <button onClick={load} className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0">ลองใหม่</button>
        </div>
      )}

      {/* ── Status filter pills ───────────────────────────────── */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterStatus('all')}
          className={filterStatus === 'all'
            ? 'px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium border bg-[var(--color-accent)] text-white border-[var(--color-accent)] transition-colors'
            : 'px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium border bg-[var(--color-surface-raised)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:border-[var(--color-border)] transition-colors'}>
          ทั้งหมด <span className="ml-1 opacity-60 tabular-nums">{contents.length}</span>
        </button>
        {STATUSES.map(s => (
          <button key={s} onClick={() => setFilterStatus(filterStatus === s ? 'all' : s)}
            className={`px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium border transition-colors
              ${filterStatus === s
                ? (statusStyle[s] || '') + ' border-current/20'
                : 'bg-[var(--color-surface-raised)] border-[var(--color-border)] text-[var(--color-text-muted)] hover:bg-[var(--color-canvas)] hover:border-[var(--color-border)]'}`}>
            {s} <span className="ml-1 tabular-nums opacity-60">{countByStatus[s] || 0}</span>
          </button>
        ))}
      </div>

      {/* ── Toolbar: search + filters + count ────────────────── */}
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-1 min-w-0 flex-wrap">
          <SearchInput value={search} onChange={setSearch} placeholder="ค้นหาชื่อ, Hook, Product, ผู้รับผิดชอบ..." />
          <select value={filterProduct} onChange={e => setFilterProduct(e.target.value)}
            className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)] text-[var(--color-text)]">
            <option value="all">ทุก Product</option>
            {products.map(p => <option key={p.product_id} value={p.product_id}>{p.product_id} — {p.name}</option>)}
          </select>
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
              className={dateInputCls} />
            <span className="text-xs text-[var(--color-text-faint)]">–</span>
            <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
              className={dateInputCls} />
          </div>
          {hasFilters && (
            <button onClick={() => { setFilterProduct('all'); setFilterStatus('all'); setSearch(''); setDateFrom(''); setDateTo('') }}
              className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text)] px-2 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface)] transition-colors">
              ล้างตัวกรอง ✕
            </button>
          )}
        </div>
        <span className="text-xs text-[var(--color-text-faint)] whitespace-nowrap tabular-nums">{filtered.length} / {contents.length} รายการ</span>
      </div>

      {/* ── Table ─────────────────────────────────────────────── */}
      <div className={tableWrapCls}>
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-[var(--color-canvas)]/50 border-b border-[var(--color-border-soft)]">
                <th className={thCls}></th>
                <th className={thCls}>#</th>
                <th className={thCls}>Product</th>
                <th className={thCls}>ประเภท</th>
                <th className={thCls}>ชื่อ Content</th>
                <th className={thCls}>ช่องทาง</th>
                <th className={thCls}>ผู้รับผิดชอบ</th>
                <th className={thCls}>ผู้อนุมัติ</th>
                <th className={thCls}>ต้นทุน</th>
                <th className={thCls}>กำหนดส่ง</th>
                <th className={thCls}>สถานะ</th>
                <th className={thCls}>โพสต์</th>
                <th className={thCls}></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-border-soft)]/60">
              {loading ? (
                <TableSkeleton cols={13} />
              ) : filtered.length === 0 ? (
                <EmptyState message="ไม่พบ Content ที่ตรงเงื่อนไข" />
              ) : filtered.slice(0, visibleCount).map(c => {
                const overdue = c.deadline && c.deadline < TODAY && c.status !== DONE_STATUS
                const daysUntil = c.deadline && c.status !== DONE_STATUS
                  ? Math.round((new Date(c.deadline).getTime() - TODAY_MS) / 86400000) : null
                const soon = !overdue && daysUntil !== null && daysUntil >= 0 && daysUntil <= SOON_DAYS
                const daysLate = overdue ? Math.round((TODAY_MS - new Date(c.deadline!).getTime()) / 86400000) : 0
                const rowBg = overdue ? 'bg-[var(--color-danger-soft)]/40' : soon ? 'bg-[var(--color-warning-soft)]/40' : ''
                const isNew = !c.acknowledged_at && (
                  c.producer_id === me.id || c.assigned_to_id === me.id
                ) && c.status !== DONE_STATUS
                const isExpanded = expandedId === c.id
                const assets = assetsMap[c.id] || []
                const assetCount = assetsMap[c.id] !== undefined ? assets.length : (assetCounts[c.id] || 0)
                const workOrderCount = assetsMap[c.id] !== undefined
                  ? assets.filter(a => a.category === 'work_order').length
                  : (workOrderCounts[c.id] || 0)
                const deliverableCount = assetCount - workOrderCount

                return (
                  <React.Fragment key={c.id}>
                    <tr className={`transition-colors ${rowBg} ${isExpanded ? 'bg-[var(--color-accent-soft)]/30' : 'hover:bg-[var(--color-canvas)]/60'}`}>
                      {/* Expand */}
                      <td className="px-3 py-3.5 w-8">
                        <button onClick={() => handleExpandRow(c.id)}
                          title={isExpanded ? 'ซ่อนรายละเอียด' : 'ดูรายละเอียด / assets'}
                          className={`w-7 h-7 flex items-center justify-center rounded-[var(--radius-md)] transition-all text-[var(--color-text-faint)] hover:text-[var(--color-accent-text)] hover:bg-[var(--color-accent-soft)] ${isExpanded ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] rotate-180' : ''}`}>
                          <IconChevronDown />
                        </button>
                      </td>
                      <td className={`${tdCls} text-sm text-[var(--color-text-faint)] tabular-nums font-medium`}>{c.seq}</td>
                      <td className={tdCls}>
                        <span className="font-mono text-xs font-medium bg-[var(--color-surface)] text-[var(--color-text-muted)] px-2 py-1 rounded-md">{c.product_id}</span>
                      </td>
                      <td className={tdCls}>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-md ${typeStyleOf(contentTypes, c.type)}`}>
                          {c.type}
                        </span>
                      </td>
                      <td className={`${tdCls} max-w-[220px]`}>
                        <div className="flex items-center gap-1.5">
                          {isNew && <span className="shrink-0 text-[10px] font-semibold bg-[var(--color-accent)] text-white px-1.5 py-0.5 rounded-full">ใหม่</span>}
                          <span className="font-semibold text-[var(--color-text)] truncate block" title={c.title}>{c.title}</span>
                        </div>
                        {c.objective && <span className="text-xs text-[var(--color-text-faint)] truncate block mt-0.5" title={c.objective}>{c.objective}</span>}
                        {c.producer && <span className="text-xs text-[var(--color-text-muted)] mt-0.5 block">ผู้ผลิต: {c.producer}</span>}
                        {assetCount > 0 && (
                          <div className="flex items-center gap-1 mt-1 flex-wrap">
                            {workOrderCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--color-warning)] bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] px-1.5 py-0.5 rounded-full">
                                📋 {workOrderCount}
                              </span>
                            )}
                            {deliverableCount > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] border border-[var(--color-accent-soft)] px-1.5 py-0.5 rounded-full">
                                ✅ {deliverableCount}
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className={`${tdCls} text-xs text-[var(--color-text-muted)] whitespace-nowrap`}>
                        {c.channel
                          ? <span className="bg-[var(--color-surface)] text-[var(--color-text-muted)] px-2 py-0.5 rounded-md">{c.channel}</span>
                          : <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <div className="flex flex-col gap-1">
                          <InlineMultiPersonPicker
                            primaryId={c.assigned_to_id || ''}
                            primaryName={c.assigned_to || ''}
                            selectedIds={(c as any).extra_assignee_ids || []}
                            selectedNames={(c as any).extra_assignees || []}
                            profiles={profileOptions}
                            disabled={!canUpdate}
                            onChange={(ids, names) => updateExtraAssignees(c.id, ids, names)}
                            placeholder="มอบหมาย"
                          />
                        </div>
                      </td>
                      <td className={`${tdCls} text-xs text-[var(--color-text-muted)]`}>
                        <div className="flex flex-col gap-1">
                          {c.approver
                            ? <span className="bg-[var(--color-purple-soft)] text-[var(--color-purple)] px-2 py-0.5 rounded-md font-medium">{c.approver}</span>
                            : <span className="text-[var(--color-text-faint)]">—</span>}
                          {/* Extra approvers */}
                          {((c as any).extra_approvers || []).length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {((c as any).extra_approvers as string[]).map((name: string, i: number) => (
                                <span key={i} className="text-[10px] bg-[var(--color-purple-soft)] text-[var(--color-purple)] border border-[var(--color-purple-soft)] px-1.5 py-0.5 rounded-md font-medium">
                                  +{name}
                                </span>
                              ))}
                            </div>
                          )}
                          {/* Approve button — visible when status = รออนุมัติ and user is an approver */}
                          {c.status === 'รออนุมัติ' && isApproverOf(c) && (
                            <button
                              onClick={() => approveContent(c)}
                              className="text-[10px] font-semibold text-[var(--color-success)] bg-[var(--color-success-soft)] border border-[var(--color-success-soft)] hover:bg-[var(--color-success-soft)] px-2 py-1 rounded-[var(--radius-md)] transition-colors flex items-center gap-1 w-fit"
                            >
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
                                <polyline points="20 6 9 17 4 12"/>
                              </svg>
                              อนุมัติ
                            </button>
                          )}
                        </div>
                      </td>
                      <td className={`${tdCls} text-sm tabular-nums text-[var(--color-text-muted)] whitespace-nowrap`}>
                        {Number(c.production_cost) > 0
                          ? <span>฿{Number(c.production_cost).toLocaleString()}</span>
                          : <span className="text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        {c.deadline ? (
                          <div className="flex flex-col">
                            <span className={`text-sm ${overdue ? 'text-[var(--color-danger)] font-semibold' : soon ? 'text-[var(--color-warning)] font-medium' : 'text-[var(--color-text-muted)]'}`}>
                              {new Date(c.deadline).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}
                            </span>
                            {overdue && <span className="text-xs text-[var(--color-danger)] font-medium">เลย {daysLate} วัน</span>}
                            {soon && <span className="text-xs text-[var(--color-warning)] font-medium">อีก {daysUntil} วัน</span>}
                          </div>
                        ) : <span className="text-sm text-[var(--color-text-faint)]">—</span>}
                      </td>
                      <td className={tdCls}>
                        <StatusSelect 
                          value={c.status ?? 'รอผลิต'} 
                          options={STATUSES} 
                          styleMap={statusStyle}
                          disabled={!canUpdate} 
                          onChange={v => updateStatus(c.id, v)}
                          filterFn={(opt) => opt !== 'อนุมัติแล้ว' || isApproverOf(c)} 
                        />
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        {c.actual_post_date ? (
                          <div className="flex flex-col gap-0.5">
                            <span className="text-xs text-[var(--color-success)] font-medium">
                              {new Date(c.actual_post_date).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}
                            </span>
                            {c.post_link && (
                              <a href={c.post_link} target="_blank" rel="noreferrer"
                                className="text-[10px] text-[var(--color-accent-text)] hover:text-[var(--color-accent-text)] truncate max-w-[100px] block">
                                ดูโพสต์ →
                              </a>
                            )}
                          </div>
                        ) : c.scheduled_post_date ? (
                          <span className="text-xs text-[var(--color-warning)]">
                            ⏰ {new Date(c.scheduled_post_date).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}
                          </span>
                        ) : <span className="text-[var(--color-text-faint)] text-xs">—</span>}
                      </td>
                      <td className={`${tdCls} whitespace-nowrap`}>
                        <div className="flex items-center gap-1">
                          {canUpdate && (
                            <button onClick={() => openEdit(c)} title="แก้ไข" className={btnSecondary}>
                              <IconPencil />แก้ไข
                            </button>
                          )}
                          {canDelete && (
                            <button onClick={() => setConfirmDelete(c.id)} title="ลบ" className={btnDanger}>
                              <IconTrash />
                            </button>
                          )}
                          {!canUpdate && !canDelete && <span className="text-xs text-[var(--color-text-faint)]">—</span>}
                        </div>
                      </td>
                    </tr>
                    {/* Assets panel — expanded row */}
                    {isExpanded && (
                      <tr className="bg-[var(--color-canvas)]/60">
                        <td colSpan={13} className="px-6 pb-5 pt-3">
                          <ContentAssets
                            contentId={c.id}
                            assets={assetsMap[c.id] || []}
                            canWrite={canInsert}
                            canDelete={me.role === 'admin' || me.role === 'manager'}
                            onAssetsChange={updated => {
                              setAssetsMap(prev => ({ ...prev, [c.id]: updated }))
                              setAssetCounts(prev => ({ ...prev, [c.id]: updated.length }))
                              setWorkOrderCounts(prev => ({
                                ...prev,
                                [c.id]: updated.filter(a => a.category === 'work_order').length,
                              }))
                            }}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                )
              })}
            </tbody>
          </table>
          {visibleCount < filtered.length && (
            <div className="px-4 py-4 border-t border-[var(--color-border-soft)] text-center">
              <button onClick={() => setVisibleCount(v => v + 10)}
                className="text-sm text-[var(--color-accent-text)] font-medium hover:text-[var(--color-accent-text)] transition-colors">
                ดูเพิ่มเติม ({filtered.length - visibleCount} รายการ)
              </button>
            </div>
          )}
        </div>

        {/* Mobile card list (hidden md+) */}
        <div className="md:hidden divide-y divide-[var(--color-border-soft)]">
          {loading ? (
            <div className="p-6 text-center text-sm text-[var(--color-text-faint)]">กำลังโหลด...</div>
          ) : filtered.length === 0 ? (
            <div className="p-6 text-center text-sm text-[var(--color-text-faint)]">ไม่พบ Content ที่ตรงเงื่อนไข</div>
          ) : filtered.slice(0, visibleCount).map(c => {
            const overdue = c.deadline && c.deadline < TODAY && c.status !== DONE_STATUS
            const daysUntil = c.deadline && c.status !== DONE_STATUS
              ? Math.round((new Date(c.deadline).getTime() - TODAY_MS) / 86400000) : null
            const soon = !overdue && daysUntil !== null && daysUntil >= 0 && daysUntil <= SOON_DAYS
            const daysLate = overdue ? Math.round((TODAY_MS - new Date(c.deadline!).getTime()) / 86400000) : 0
            return (
              <div key={c.id} className={`p-4 space-y-2 ${overdue ? 'bg-[var(--color-danger-soft)]/40' : soon ? 'bg-[var(--color-warning-soft)]/40' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${typeStyleOf(contentTypes, c.type)}`}>{c.type}</span>
                      <span className="font-mono text-xs text-[var(--color-text-faint)]">{c.product_id} #{c.seq}</span>
                    </div>
                    <p className="text-sm font-medium text-[var(--color-text)] leading-snug">{c.title}</p>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                      {c.channel && <span className="text-xs text-[var(--color-text-faint)]">{c.channel}</span>}
                      {c.assigned_to && <span className="text-xs text-[var(--color-text-muted)]">👤 {c.assigned_to}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <StatusSelect 
                      value={c.status ?? ''} 
                      options={STATUSES} 
                      styleMap={statusStyle}
                      disabled={!canUpdate} 
                      onChange={v => updateStatus(c.id, v)}
                      filterFn={(opt) => opt !== 'อนุมัติแล้ว' || isApproverOf(c)}
                    />
                    {c.deadline && (
                      <span className={`text-xs font-medium whitespace-nowrap ${overdue ? 'text-[var(--color-danger)]' : soon ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-faint)]'}`}>
                        {overdue ? `เลย ${daysLate} วัน` : soon ? `⚡ อีก ${daysUntil} วัน` : new Date(c.deadline!).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {canUpdate && (
                    <button onClick={() => openEdit(c)} className="flex items-center gap-1 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-accent-text)] px-2.5 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-accent-soft)] border border-[var(--color-border)] transition-colors">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      แก้ไข
                    </button>
                  )}
                  {canDelete && (
                    <button onClick={() => setConfirmDelete(c.id)} className="flex items-center gap-1 text-xs text-[var(--color-text-faint)] hover:text-[var(--color-danger)] px-2.5 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-danger-soft)] border border-transparent transition-colors">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/></svg>
                      ลบ
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          {visibleCount < filtered.length && (
            <div className="p-4 text-center">
              <button onClick={() => setVisibleCount(v => v + 10)}
                className="text-sm text-[var(--color-accent-text)] font-medium hover:text-[var(--color-accent-text)] transition-colors">
                ดูเพิ่มเติม ({filtered.length - visibleCount} รายการ)
              </button>
            </div>
          )}
        </div>
      </div>

      {/* end of 'list' tab */}
      </>)}

      {/* ── DELETE confirm ─────────────────────────────────────── */}
      <ConfirmModal
        open={confirmDelete !== null}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteRow(confirmDelete!)}
        loading={deleting}
        title="ยืนยันลบ Content"
        message={(() => {
          const target = contents.find(c => c.id === confirmDelete)
          return <><strong>{target?.title}</strong> ({target?.product_id} #{target?.seq}) จะถูกลบถาวร</>
        })()}
      />

      {/* ── STATUS CHANGE confirm (soft validation) ────────────── */}
      {confirmAction && (
        <ConfirmModal
          open={true}
          onClose={confirmAction.onCancel}
          onConfirm={confirmAction.onConfirm}
          loading={false}
          title={confirmAction.title}
          message={confirmAction.message}
        />
      )}

      {/* ── ADD modal ──────────────────────────────────────────── */}
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="เพิ่ม Content ใหม่" width="max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Product" required>
            <select value={addForm.product_id}
              onChange={e => setAddForm(f => ({ ...f, product_id: e.target.value }))}
              className={selectCls}>
              <option value="">เลือก Product</option>
              {products.map(p => <option key={p.product_id} value={p.product_id}>{p.product_id} — {p.name}</option>)}
            </select>
          </Field>
          <Field label="ลำดับชิ้น (seq)" hint={addForm.product_id && suggestedSeq > 0 ? `แนะนำ: ${suggestedSeq}` : undefined}>
            <div className="flex gap-2">
              <input type="number" placeholder={String(suggestedSeq || 1)} value={addForm.seq}
                onChange={e => setAddForm({ ...addForm, seq: e.target.value })} className={inputCls} />
              {suggestedSeq > 0 && addForm.seq === '' && (
                <button type="button" onClick={() => setAddForm({ ...addForm, seq: String(suggestedSeq) })}
                  className="shrink-0 text-xs text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] px-3 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-accent-soft)]">
                  ใช้ {suggestedSeq}
                </button>
              )}
            </div>
          </Field>
          <Field label="ประเภท" required>
            <select value={addForm.type || (contentTypes[0]?.name ?? '')} onChange={e => setAddForm({ ...addForm, type: e.target.value })} className={selectCls}>
              {contentTypes.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="ชื่อ Content" required>
            <input placeholder="ชื่อ Content" value={addForm.title}
              onChange={e => setAddForm({ ...addForm, title: e.target.value })} className={inputCls} />
          </Field>
          <Field label="วัตถุประสงค์">
            <input list="objectives-list" placeholder="Awareness / Conversion / ฯลฯ" value={addForm.objective}
              onChange={e => setAddForm({ ...addForm, objective: e.target.value })} className={inputCls} />
            {settingObjectives.length > 0 && (
              <datalist id="objectives-list">
                {settingObjectives.map(o => <option key={o} value={o} />)}
              </datalist>
            )}
          </Field>
          <Field label="ช่องทาง">
            <select value={addForm.channel || defaultChannel}
              onChange={e => setAddForm({ ...addForm, channel: e.target.value })}
              className={selectCls}>
              {settingChannels.map(ch => <option key={ch} value={ch}>{ch}</option>)}
            </select>
          </Field>
          <Field label="Hook" hint="ประโยคเปิด ดึงดูดความสนใจ">
            <input placeholder="Hook ของ Content" value={addForm.hook}
              onChange={e => setAddForm({ ...addForm, hook: e.target.value })} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ข้อความหลัก (Message)" hint="ใจความสำคัญที่ต้องการสื่อ">
              <textarea rows={3} placeholder="ข้อความหลักของ Content นี้"
                value={addForm.message}
                onChange={e => setAddForm({ ...addForm, message: e.target.value })}
                className={inputCls + ' resize-none'} />
            </Field>
          </div>
          <Field label="CTA (Call to Action)" hint="สิ่งที่ต้องการให้คนทำหลังเห็น Content">
            <input placeholder="เช่น คลิกลิงก์ด้านล่าง, ส่งข้อความมาเลย"
              value={addForm.cta}
              onChange={e => setAddForm({ ...addForm, cta: e.target.value })} className={inputCls} />
          </Field>
          <Field label="Format / ขนาด">
            <input placeholder="เช่น 1:1 1080x1080" value={addForm.format_size}
              onChange={e => setAddForm({ ...addForm, format_size: e.target.value })} className={inputCls} />
          </Field>

          {/* Assignment section */}
          <Field label="ผู้รับผิดชอบหลัก">
            <ProfilePicker value={addForm.assigned_to_id}
              profiles={getProfilesForProduct(addForm.product_id)}
              onChange={(id, name) => setAddForm({ ...addForm, assigned_to_id: id, assigned_to: name })}
              placeholder="เลือกผู้รับผิดชอบ" />
          </Field>
          <Field label="กำหนดส่ง" required>
            <input type="date" value={addForm.deadline}
              onChange={e => setAddForm({ ...addForm, deadline: e.target.value })} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ผู้รับผิดชอบเพิ่มเติม" hint="เพิ่มได้หลายคน — ทุกคนจะเห็นงานนี้ใน 'งานของฉัน'">
              <MultiPersonPicker
                selectedIds={addForm.extra_assignee_ids}
                selectedNames={addForm.extra_assignees}
                profiles={getProfilesForProduct(addForm.product_id)}
                excludeIds={addForm.assigned_to_id ? [addForm.assigned_to_id] : []}
                onChange={(ids, names) => setAddForm({ ...addForm, extra_assignee_ids: ids, extra_assignees: names })}
                placeholder="เพิ่มผู้รับผิดชอบ..."
              />
            </Field>
          </div>
          <Field label="ผู้ผลิต (producer)">
            <ProfilePicker value={addForm.producer_id}
              profiles={getProfilesForProduct(addForm.product_id)}
              onChange={(id, name) => setAddForm({ ...addForm, producer_id: id, producer: name })}
              placeholder="เลือกผู้ผลิต" />
          </Field>
          <Field label="ผู้อนุมัติหลัก" hint="admin / manager เท่านั้น">
            <ProfilePicker value={addForm.approver_id}
              profiles={approverOptions}
              onChange={(id, name) => setAddForm({ ...addForm, approver_id: id, approver: name })}
              placeholder="เลือกผู้อนุมัติ" />
          </Field>
          <div className="col-span-2">
            <Field label="ผู้อนุมัติเพิ่มเติม" hint="เพิ่มได้หลายคน — ทุกคนกดปุ่มอนุมัติได้">
              <MultiPersonPicker
                selectedIds={addForm.extra_approver_ids}
                selectedNames={addForm.extra_approvers}
                profiles={approverOptions}
                excludeIds={addForm.approver_id ? [addForm.approver_id] : []}
                onChange={(ids, names) => setAddForm({ ...addForm, extra_approver_ids: ids, extra_approvers: names })}
                placeholder="เพิ่มผู้อนุมัติ..."
              />
            </Field>
          </div>
          <Field label="สถานะ">
            <select value={addForm.status} onChange={e => setAddForm({ ...addForm, status: e.target.value })} className={selectCls}>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="ต้นทุนผลิต (฿)" hint="ค่าจ้างผู้ผลิต / ค่าตัดต่อ / ฯลฯ">
            <input type="number" min="0" placeholder="0"
              value={addForm.production_cost}
              onChange={e => setAddForm({ ...addForm, production_cost: e.target.value })}
              className={inputCls} />
          </Field>
          <Field label="กำหนดโพสต์">
            <input type="date" value={addForm.scheduled_post_date}
              onChange={e => setAddForm({ ...addForm, scheduled_post_date: e.target.value })} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ปัญหา / ติดขัด">
              <input placeholder="บันทึกปัญหาหรือสิ่งที่ติดขัด (ถ้ามี)"
                value={addForm.issues}
                onChange={e => setAddForm({ ...addForm, issues: e.target.value })}
                className={inputCls} />
            </Field>
          </div>
        </div>
        {addError && <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5 mt-4">{addError}</p>}
        <div className="flex gap-2 mt-6">
          <button onClick={saveAdd} disabled={saving || !addForm.product_id || !addForm.title}
            className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] transition-colors">
            {saving ? 'กำลังบันทึก...' : 'บันทึก'}
          </button>
          <button onClick={() => setShowAdd(false)}
            className="px-5 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">
            ยกเลิก
          </button>
        </div>
      </Modal>

      {/* ── EDIT modal ─────────────────────────────────────────── */}
      <Modal open={!!editingRow} onClose={() => setEditingRow(null)} title={`แก้ไข Content — ${editingRow?.product_id} #${editingRow?.seq}`} width="max-w-2xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label="Product" required>
            <select value={editForm.product_id} onChange={e => setEditForm(f => ({ ...f, product_id: e.target.value }))} className={selectCls}>
              <option value="">เลือก Product</option>
              {products.map(p => <option key={p.product_id} value={p.product_id}>{p.product_id} — {p.name}</option>)}
            </select>
          </Field>
          <Field label="ลำดับชิ้น (seq)">
            <input type="number" value={editForm.seq} onChange={e => setEditForm(f => ({ ...f, seq: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ประเภท" required>
            <select value={editForm.type} onChange={e => setEditForm(f => ({ ...f, type: e.target.value }))} className={selectCls}>
              {contentTypes.map(t => <option key={t.id} value={t.name}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="ช่องทาง">
            <select value={editForm.channel}
              onChange={e => setEditForm(f => ({ ...f, channel: e.target.value }))}
              className={selectCls}>
              {settingChannels.map(ch => <option key={ch} value={ch}>{ch}</option>)}
            </select>
          </Field>
          <div className="col-span-2">
            <Field label="ชื่อ Content" required>
              <input value={editForm.title} onChange={e => setEditForm(f => ({ ...f, title: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <Field label="วัตถุประสงค์">
            <input list="objectives-list-edit" value={editForm.objective} onChange={e => setEditForm(f => ({ ...f, objective: e.target.value }))} className={inputCls} />
            {settingObjectives.length > 0 && (
              <datalist id="objectives-list-edit">
                {settingObjectives.map(o => <option key={o} value={o} />)}
              </datalist>
            )}
          </Field>
          <Field label="Hook" hint="ประโยคเปิด ดึงดูดความสนใจ">
            <input value={editForm.hook} onChange={e => setEditForm(f => ({ ...f, hook: e.target.value }))} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ข้อความหลัก (Message)" hint="ใจความสำคัญที่ต้องการสื่อ">
              <textarea rows={3} placeholder="ข้อความหลักของ Content"
                value={editForm.message}
                onChange={e => setEditForm(f => ({ ...f, message: e.target.value }))}
                className={inputCls + ' resize-none'} />
            </Field>
          </div>
          <Field label="CTA" hint="Call to Action">
            <input placeholder="เช่น คลิกลิงก์ด้านล่าง"
              value={editForm.cta}
              onChange={e => setEditForm(f => ({ ...f, cta: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="Format / ขนาด">
            <input value={editForm.format_size} onChange={e => setEditForm(f => ({ ...f, format_size: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="กำหนดส่ง" required>
            <input type="date" value={editForm.deadline} onChange={e => setEditForm(f => ({ ...f, deadline: e.target.value }))} className={inputCls} />
          </Field>

          {/* Assignment section */}
          <Field label="ผู้รับผิดชอบหลัก">
            <ProfilePicker value={editForm.assigned_to_id}
              profiles={getProfilesForProduct(editForm.product_id)}
              onChange={(id, name) => setEditForm(f => ({ ...f, assigned_to_id: id, assigned_to: name }))}
              placeholder="เลือกผู้รับผิดชอบ" />
          </Field>
          <Field label="ผู้ผลิต (producer)">
            <ProfilePicker value={editForm.producer_id}
              profiles={getProfilesForProduct(editForm.product_id)}
              onChange={(id, name) => setEditForm(f => ({ ...f, producer_id: id, producer: name }))}
              placeholder="เลือกผู้ผลิต" />
          </Field>
          <div className="col-span-2">
            <Field label="ผู้รับผิดชอบเพิ่มเติม" hint="เพิ่มได้หลายคน — ทุกคนจะเห็นงานนี้ใน 'งานของฉัน'">
              <MultiPersonPicker
                selectedIds={editForm.extra_assignee_ids}
                selectedNames={editForm.extra_assignees}
                profiles={getProfilesForProduct(editForm.product_id)}
                excludeIds={[
                  ...(editForm.assigned_to_id ? [editForm.assigned_to_id] : []),
                  ...(editForm.producer_id    ? [editForm.producer_id]    : []),
                ]}
                onChange={(ids, names) => setEditForm(f => ({ ...f, extra_assignee_ids: ids, extra_assignees: names }))}
                placeholder="เพิ่มผู้รับผิดชอบ..."
              />
            </Field>
          </div>
          <Field label="ผู้อนุมัติหลัก" hint="admin / manager เท่านั้น">
            <ProfilePicker value={editForm.approver_id}
              profiles={approverOptions}
              onChange={(id, name) => setEditForm(f => ({ ...f, approver_id: id, approver: name }))}
              placeholder="เลือกผู้อนุมัติ" />
          </Field>
          <div className="col-span-2">
            <Field label="ผู้อนุมัติเพิ่มเติม" hint="เพิ่มได้หลายคน — ทุกคนกดปุ่มอนุมัติได้">
              <MultiPersonPicker
                selectedIds={editForm.extra_approver_ids}
                selectedNames={editForm.extra_approvers}
                profiles={approverOptions}
                excludeIds={editForm.approver_id ? [editForm.approver_id] : []}
                onChange={(ids, names) => setEditForm(f => ({ ...f, extra_approver_ids: ids, extra_approvers: names }))}
                placeholder="เพิ่มผู้อนุมัติ..."
              />
            </Field>
          </div>
          <Field label="สถานะ">
            <select value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))} className={selectCls}>
              {STATUSES.map(s => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="ต้นทุนผลิต (฿)" hint="ค่าจ้างผู้ผลิต / ค่าตัดต่อ / ฯลฯ">
            <input type="number" min="0" placeholder="0"
              value={editForm.production_cost}
              onChange={e => setEditForm(f => ({ ...f, production_cost: e.target.value }))}
              className={inputCls} />
          </Field>

          {/* ── Post-production tracking ── */}
          <div className="col-span-2 border-t border-[var(--color-border-soft)] pt-4 mt-1">
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-3">ติดตามหลังผลิต</p>
          </div>
          <Field label="วันส่งจริง">
            <input type="date" value={editForm.actual_submit_date}
              onChange={e => setEditForm(f => ({ ...f, actual_submit_date: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="วันที่อนุมัติ">
            <input type="date" value={editForm.approved_at}
              onChange={e => setEditForm(f => ({ ...f, approved_at: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ผู้โพสต์">
            <ProfilePicker value={editForm.poster_id}
              profiles={profileOptions}
              onChange={(id, name) => setEditForm(f => ({ ...f, poster_id: id, poster: name }))}
              placeholder="เลือกผู้โพสต์" />
          </Field>
          <Field label="กำหนดโพสต์">
            <input type="date" value={editForm.scheduled_post_date}
              onChange={e => setEditForm(f => ({ ...f, scheduled_post_date: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="วันโพสต์จริง">
            <input type="date" value={editForm.actual_post_date}
              onChange={e => setEditForm(f => ({ ...f, actual_post_date: e.target.value }))} className={inputCls} />
          </Field>
          <Field label="ลิงก์ไฟล์งาน">
            <input placeholder="https://..." value={editForm.file_link}
              onChange={e => setEditForm(f => ({ ...f, file_link: e.target.value }))} className={inputCls} />
          </Field>
          <div className="col-span-2">
            <Field label="ลิงก์โพสต์จริง">
              <input placeholder="https://..." value={editForm.post_link}
                onChange={e => setEditForm(f => ({ ...f, post_link: e.target.value }))} className={inputCls} />
            </Field>
          </div>
          <div className="col-span-2">
            <Field label="ปัญหา / ติดขัด">
              <textarea rows={2} placeholder="บันทึกปัญหาหรือสิ่งที่ติดขัด"
                value={editForm.issues}
                onChange={e => setEditForm(f => ({ ...f, issues: e.target.value }))}
                className={inputCls + ' resize-none'} />
            </Field>
          </div>
        </div>
        {editError && <p className="text-sm bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5 mt-4">{editError}</p>}
        <div className="flex gap-2 mt-6">
          <button onClick={saveEdit} disabled={savingEdit || !editForm.title || !editForm.product_id}
            className="flex-1 bg-[var(--color-accent)] text-white py-2.5 rounded-[var(--radius-md)] text-sm font-semibold disabled:opacity-40 hover:bg-[var(--color-accent-hover)] transition-colors">
            {savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
          </button>
          <button onClick={() => setEditingRow(null)}
            className="px-5 py-2.5 text-sm text-[var(--color-text-muted)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">
            ยกเลิก
          </button>
        </div>
      </Modal>
    </div>
  )
}
