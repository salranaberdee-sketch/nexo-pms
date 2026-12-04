'use client'

import { useEffect, useState, useMemo, useRef, useCallback } from 'react'
import Link from 'next/link'
import { useSearchParams, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { todayStr } from '@/lib/utils'
import { showToast } from './Toast'
import ContentAssets, { type ContentAsset } from './ContentAssets'
import { EmptyStateBlock } from './TableState'
import { pagePadCls } from '@/lib/cx'
import { contentStatusStyle as statusStyle } from '@/lib/status-styles'
import PageHeader from './PageHeader'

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
  radiusXl: 'var(--radius-xl)',
  // Shadows
  shadowSm: 'var(--shadow-sm)',
  shadowMd: 'var(--shadow-md)',
  shadowLg: 'var(--shadow-lg)',
} as const

// ─── Constants ────────────────────────────────────────────────────────────────

const DONE_STATUS    = 'โพสต์แล้ว'
const ACTIVE_STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์']
const ALL_STATUSES   = [...ACTIVE_STATUSES, DONE_STATUS]

// Next-step transitions per status, scoped by myRole
const NEXT_STATUS: Record<string, Record<string, string>> = {
  producer: {
    'รอผลิต':      'ผลิตอยู่',
    'ผลิตอยู่':     'รออนุมัติ',
    'อนุมัติแล้ว': 'กำหนดโพสต์',
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
  assigned_to: {
    'รอผลิต':  'ผลิตอยู่',
    'ผลิตอยู่': 'รออนุมัติ',
  },
  approver: {
    'รออนุมัติ': 'อนุมัติแล้ว',
  },
  // poster role: only responsible for the final posting step
  poster: {
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
}

// Label for the "advance" button per role + status
const ADVANCE_LABEL: Record<string, Record<string, string>> = {
  producer: {
    'รอผลิต':      'เริ่มผลิต',
    'ผลิตอยู่':     'ส่งอนุมัติ',
    'อนุมัติแล้ว': 'กำหนดโพสต์',
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
  assigned_to: {
    'รอผลิต':  'เริ่มผลิต',
    'ผลิตอยู่': 'ส่งอนุมัติ',
  },
  approver: {
    'รออนุมัติ': 'อนุมัติ',
  },
  poster: {
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
}

// ─── Types ────────────────────────────────────────────────────────────────────

type MyTask = {
  id: number
  product_id: string
  product_name: string
  seq: number
  type: string
  title: string
  objective: string | null
  hook: string | null
  format_size: string | null
  channel: string
  file_link: string | null
  post_link: string | null
  issues: string | null
  status: string
  deadline: string | null
  scheduled_post_date: string | null
  actual_post_date: string | null
  actual_submit_date: string | null
  acknowledged_at: string | null
  assigned_date: string | null
  assigned_by: string
  assigned_by_id: string
  producer: string
  producer_id: string | null
  approver: string
  approver_id: string | null
  assigned_to: string
  assigned_to_id: string | null
  poster: string
  poster_id: string | null
  myRole: 'producer' | 'approver' | 'assigned_to' | 'poster'
  brand: string
}

type GroupKey = 'new' | 'approve' | 'post_today' | 'overdue' | 'pending' | 'done'

type TeamItem = {
  person_id: string
  person_name: string
  role: string
  tasks: MyTask[]
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function MyTasks() {
  const me     = useProfile()
  const canManage = me.role === 'admin' || me.role === 'manager'
  const searchParams = useSearchParams()
  const router       = useRouter()

  const [tasks, setTasks]         = useState<MyTask[]>([])
  const [teamTasks, setTeamTasks] = useState<MyTask[]>([]) // all tasks (manager/admin)
  const [profiles, setProfiles]   = useState<{ id: string; name: string; role: string }[]>([])
  const [loading, setLoading]     = useState(true)
  const [loadError, setLoadError] = useState('')
  // Tab: sync with ?tab= URL param
  const rawTab = searchParams.get('tab')
  const activeTab: 'mine' | 'team' = rawTab === 'team' ? 'team' : 'mine'
  function setActiveTab(tab: 'mine' | 'team') {
    const params = new URLSearchParams(searchParams.toString())
    if (tab === 'mine') params.delete('tab')
    else params.set('tab', tab)
    router.replace(`/my-tasks?${params.toString()}`)
  }
  const [filterBrand, setFilterBrand]   = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [expandedId, setExpandedId]     = useState<string | null>(null) // `${id}-${role}`
  // ── Fix #4: use Set for exact-match actioning keys instead of string prefix check ──
  const [actioning, setActioning]       = useState<Set<string>>(new Set())
  const [assetsMap, setAssetsMap]       = useState<Record<number, ContentAsset[]>>({})
  const supabase = createClient()

  // ── Fix #3: request counter — prevents a stale fetch from overwriting newer state ──
  // Pattern: increment on every load call, capture the value, check before every setState.
  // Works for both me.id changes and rapid "รีเฟรช" button clicks.
  const reqRef = useRef(0)

  // ── Fix #3: wrap load in useCallback — re-created only when me.id or canManage changes ──
  const load = useCallback(async () => {
    setLoadError('')
    setLoading(true)
    const reqId = ++reqRef.current

    const CONTENT_SELECT = `id, product_id, seq, type, title, objective, hook, format_size, channel,
                 file_link, post_link, issues,
                 status, deadline, scheduled_post_date, actual_post_date, actual_submit_date,
                 acknowledged_at, assigned_date,
                 producer, producer_id, approver, approver_id,
                 assigned_to, assigned_to_id, poster, poster_id,
                 extra_assignee_ids, extra_assignees,
                 extra_approver_ids, extra_approvers`

    try {
      // ── Phase 1: contents (mine + team) + products in parallel ────────────
      const [cRes, pRes, prRes] = await Promise.all([
        // Q1: My tasks — contents where I hold any role (primary or extra assignee/approver)
        supabase
          .from('contents')
          .select(CONTENT_SELECT)
          .or(`producer_id.eq.${me.id},approver_id.eq.${me.id},assigned_to_id.eq.${me.id},poster_id.eq.${me.id},extra_assignee_ids.cs.{${me.id}},extra_approver_ids.cs.{${me.id}}`),
        // Q2: All active contents (team view — manager/admin only)
        canManage
          ? supabase
              .from('contents')
              .select(CONTENT_SELECT)
              .in('status', ACTIVE_STATUSES)
          : Promise.resolve({ data: [] as any[], error: null }),
        // Q3: Products (name + brand lookup)
        supabase.from('products').select('product_id, name, brand'),
      ])

      // Discard if a newer request has already started
      if (reqRef.current !== reqId) return

      // Surface errors from all three queries — not just Q1
      const phase1Error = cRes.error || pRes.error || prRes.error
      if (phase1Error) { setLoadError(phase1Error.message); setLoading(false); return }

      // ── Fix #1: deduplicated union of ids from Q1 + Q2 ───────────────────
      // Set handles overlap when manager is also assigned to some content
      const myIds   = (cRes.data  || []).map((c: any) => c.id as number)
      const teamIds = (pRes.data  || []).map((c: any) => c.id as number)
      const allIds  = [...new Set([...myIds, ...teamIds])]

      // ── Fix #1: batch log queries to avoid PostgREST URL length limits ────
      // 200 ids/batch ≈ 1.6 KB per URL — safe for all major proxies.
      // Batches run in parallel so latency ≈ slowest batch, not n × latency.
      async function fetchLogBatched(ids: number[]): Promise<any[]> {
        if (ids.length === 0) return []
        const BATCH = 200
        const batches: number[][] = []
        for (let i = 0; i < ids.length; i += BATCH) batches.push(ids.slice(i, i + BATCH))
        const results = await Promise.all(
          batches.map(batch =>
            supabase
              .from('content_assignment_log')
              .select('content_id, role, assigned_by_id, assigned_by_name, assigned_at')
              .in('content_id', batch)
              .order('assigned_at', { ascending: false })
          )
        )
        // log is supplementary data — warn on error but don't fail the whole load
        results.forEach(r => { if (r.error) console.warn('assignment_log batch error:', r.error.message) })
        // Merge all batches. Each batch is sorted desc within itself; a given
        // content_id only appears in one batch, so .find() on the merged array
        // still returns the latest log entry for that content+role pair.
        return results.flatMap(r => r.data || [])
      }

      // ── Phase 2: assignment_log (filtered + batched) + profiles in parallel ─
      const [logData, profilesRes] = await Promise.all([
        fetchLogBatched(allIds),
        canManage
          ? supabase
              .from('profiles')
              .select('id, name, role')
              .eq('approval_status', 'approved')
              .order('name')
          : Promise.resolve({ data: [] as any[], error: null }),
      ])

      // Discard again after the second await
      if (reqRef.current !== reqId) return

      if (canManage) setProfiles(profilesRes.data || [])

      const productMap = new Map<string, { product_id: string; name: string; brand: string }>(
        (prRes.data || []).map((p: any) => [p.product_id, p]),
      )

      // ── Fix #3 (perf): pre-build a Map for log lookup instead of O(n×m) find() ──
      // Key: `${content_id}-${role}` → first match = most recent entry (sorted desc)
      const logMap = new Map<string, any>()
      for (const l of (logData || [])) {
        const k = `${l.content_id}-${l.role}`
        if (!logMap.has(k)) logMap.set(k, l)   // keep first (= latest, since sorted desc)
      }

      function buildTasks(rows: any[]): MyTask[] {
        const result: MyTask[] = []
        for (const c of rows) {
          const product = productMap.get(c.product_id)
          const brand   = product?.brand || ''
          const pname   = product?.name  || c.product_id

          const roles: MyTask['myRole'][] = []
          if (c.producer_id    === me.id) roles.push('producer')
          if (c.approver_id    === me.id) roles.push('approver')
          if (c.assigned_to_id === me.id && c.producer_id !== me.id) roles.push('assigned_to')
          // poster role: only if not already producer
          if (c.poster_id === me.id && c.producer_id !== me.id) roles.push('poster')
          // extra assignees
          if (
            (c as any).extra_assignee_ids?.includes(me.id) &&
            c.producer_id !== me.id &&
            c.assigned_to_id !== me.id
          ) roles.push('assigned_to')
          // extra approvers — same as approver role
          if (
            (c as any).extra_approver_ids?.includes(me.id) &&
            c.approver_id !== me.id
          ) roles.push('approver')

          // For non-my-tasks items (team view) just push once as 'producer' placeholder
          if (roles.length === 0) roles.push('producer')

          for (const role of roles) {
            const log = logMap.get(`${c.id}-${role}`)
            result.push({
              id:                  c.id,
              product_id:          c.product_id,
              product_name:        pname,
              seq:                 c.seq,
              type:                c.type || 'GRAPHIC',
              title:               c.title,
              objective:           c.objective,
              hook:                c.hook,
              format_size:         c.format_size,
              channel:             c.channel || 'Facebook',
              file_link:           c.file_link,
              post_link:           c.post_link,
              issues:              c.issues,
              status:              c.status || 'รอผลิต',
              deadline:            c.deadline,
              scheduled_post_date: c.scheduled_post_date,
              actual_post_date:    c.actual_post_date,
              actual_submit_date:  c.actual_submit_date,
              acknowledged_at:     c.acknowledged_at,
              assigned_date:       c.assigned_date,
              assigned_by:         log?.assigned_by_name || '',
              assigned_by_id:      log?.assigned_by_id   || '',
              producer:            c.producer     || '',
              producer_id:         c.producer_id  || null,
              approver:            c.approver     || '',
              approver_id:         c.approver_id  || null,
              assigned_to:         c.assigned_to  || '',
              assigned_to_id:      c.assigned_to_id || null,
              poster:              c.poster     || '',
              poster_id:           c.poster_id  || null,
              myRole:              role,
              brand,
            })
          }
        }
        return result
      }

      setTasks(buildTasks(cRes.data || []))
      setTeamTasks(buildTasks(pRes.data || []))
      setLoading(false)

    } catch (e: any) {
      // Network failure or unexpected throw — only update state if this is still
      // the latest request (a newer load may have already set its own error/loading state)
      if (reqRef.current === reqId) {
        setLoadError(e?.message || 'โหลดข้อมูลไม่สำเร็จ')
        setLoading(false)
      }
    }
  }, [me.id, canManage]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fix #3: depend on `load` identity — fires when me.id OR canManage changes ──
  // load() is a useCallback that re-creates only when [me.id, canManage] changes,
  // so this effect does not loop. The request counter inside load() handles
  // concurrent calls from rapid button clicks.
  useEffect(() => { load() }, [load])

  // ── Acknowledge ──────────────────────────────────────────────
  async function acknowledge(task: MyTask) {
    if (task.acknowledged_at) return
    const key = `${task.id}-ack`
    // Guard double-submit: button is disabled while actioning, but check here too
    if (actioning.has(key)) return
    setActioning(prev => new Set(prev).add(key))
    const now = new Date().toISOString()
    try {
      const { error } = await supabase.from('contents').update({
        acknowledged_at: now, acknowledged_by: me.id,
      }).eq('id', task.id)
      if (error) { showToast(error.message, 'error'); return }
      updateLocalTask(task.id, task.myRole, { acknowledged_at: now })
      showToast('รับงานแล้ว')
    } finally {
      setActioning(prev => { const s = new Set(prev); s.delete(key); return s })
    }
  }

  // ── Advance status (next step) ────────────────────────────────
  async function advanceStatus(task: MyTask, extraFields?: Partial<MyTask>) {
    const nextStatus = NEXT_STATUS[task.myRole]?.[task.status]
    if (!nextStatus) return
    const key = `${task.id}-advance`
    setActioning(prev => new Set(prev).add(key))
    const payload: Record<string, unknown> = { status: nextStatus }
    // ── Use todayStr() (Asia/Bangkok) consistently — not toISOString() (UTC) ──
    // toISOString() gives UTC date which is "yesterday" in TH during 00:00–07:00
    if (nextStatus === 'โพสต์แล้ว' && !task.actual_post_date) {
      payload.actual_post_date = todayStr()
    }
    if (nextStatus === 'รออนุมัติ' && !task.actual_submit_date) {
      payload.actual_submit_date = todayStr()
    }
    if (extraFields?.file_link)           payload.file_link           = extraFields.file_link
    if (extraFields?.post_link)           payload.post_link           = extraFields.post_link
    if (extraFields?.scheduled_post_date) payload.scheduled_post_date = extraFields.scheduled_post_date
    // Acknowledge automatically on first action
    if (!task.acknowledged_at) {
      payload.acknowledged_at = new Date().toISOString()
      payload.acknowledged_by = me.id
    }
    try {
      const { error } = await supabase.from('contents').update(payload).eq('id', task.id)
      if (error) { showToast(error.message, 'error'); return }
      updateLocalTask(task.id, task.myRole, { status: nextStatus, ...payload } as Partial<MyTask>)
      showToast(`อัปเดตเป็น "${nextStatus}" แล้ว`)
    } finally {
      setActioning(prev => { const s = new Set(prev); s.delete(key); return s })
    }
  }

  // ── Reject (approver sends back) ──────────────────────────────
  async function rejectContent(task: MyTask, issues: string) {
    const key = `${task.id}-reject`
    setActioning(prev => new Set(prev).add(key))
    try {
      const { error } = await supabase.from('contents').update({
        status: 'ผลิตอยู่',
        issues: issues || null,
      }).eq('id', task.id)
      if (error) { showToast(error.message, 'error'); return }
      updateLocalTask(task.id, task.myRole, { status: 'ผลิตอยู่', issues })
      showToast('ส่งกลับแก้ไขแล้ว')
    } finally {
      setActioning(prev => { const s = new Set(prev); s.delete(key); return s })
    }
  }

  // ── Inline field update ────────────────────────────────────────
  async function updateField(task: MyTask, fields: Record<string, unknown>) {
    const key = `${task.id}-field`
    setActioning(prev => new Set(prev).add(key))
    try {
      const { error } = await supabase.from('contents').update(fields).eq('id', task.id)
      if (error) { showToast(error.message, 'error'); return }
      updateLocalTask(task.id, task.myRole, fields as Partial<MyTask>)
    } finally {
      setActioning(prev => { const s = new Set(prev); s.delete(key); return s })
    }
  }

  // ── Reassign (manager/admin) ──────────────────────────────────
  async function reassign(task: MyTask, roleField: 'producer_id' | 'approver_id' | 'assigned_to_id' | 'poster_id', personId: string, personName: string) {
    const nameField = roleField.replace('_id', '') as 'producer' | 'approver' | 'assigned_to' | 'poster'
    const logRole   = nameField as 'producer' | 'approver' | 'assigned_to'
    const key = `${task.id}-reassign-${roleField}`
    setActioning(prev => new Set(prev).add(key))
    try {
      const payload: Record<string, unknown> = {
        [roleField]: personId || null,
        [nameField]: personName,
      }
      if (logRole === 'producer' && personId !== (task.producer_id || '')) {
        payload.acknowledged_at = null
        payload.acknowledged_by = null
      }
      const { error } = await supabase.from('contents').update(payload).eq('id', task.id)
      if (error) { showToast(error.message, 'error'); return }
      // Log assignment (only for the 3 roles that content_assignment_log tracks)
      if (personId && (logRole === 'producer' || logRole === 'approver' || logRole === 'assigned_to')) {
        const { error: logError } = await supabase.from('content_assignment_log').insert([{
          content_id:       task.id,
          role:             logRole,
          assigned_to_id:   personId,
          assigned_to_name: personName,
          assigned_by_id:   me.id,
          assigned_by_name: me.name,
        }])
        // log failure is non-fatal — content update already succeeded
        if (logError) console.warn('assignment_log insert failed:', logError.message)
      }
      updateLocalTask(task.id, task.myRole, { [nameField]: personName, [roleField]: personId || null } as Partial<MyTask>)
      showToast('มอบหมายงานแล้ว')
    } finally {
      setActioning(prev => { const s = new Set(prev); s.delete(key); return s })
    }
  }

  // ── Assets ────────────────────────────────────────────────────
  async function loadAssets(contentId: number) {
    if (assetsMap[contentId] !== undefined) return
    const { data } = await supabase
      .from('content_assets')
      .select('id, content_id, asset_type, category, label, url, storage_path, file_size, mime_type, sort_order, uploaded_by, created_at')
      .eq('content_id', contentId)
      .order('sort_order').order('created_at')
    setAssetsMap(prev => ({ ...prev, [contentId]: (data || []) as ContentAsset[] }))
  }

  // ── Local state helper ────────────────────────────────────────
  // Patch all rows of the same content id (status/dates apply to every role row)
  // but keep role-specific fields (acknowledged_at etc.) scoped by role when needed
  function updateLocalTask(id: number, role: MyTask['myRole'], patch: Partial<MyTask>) {
    // Fields that change globally (same content — same values for all roles)
    const globalFields: (keyof MyTask)[] = [
      'status', 'actual_post_date', 'actual_submit_date',
      'file_link', 'post_link', 'scheduled_post_date', 'issues',
      'producer', 'producer_id', 'approver', 'approver_id',
      'assigned_to', 'assigned_to_id', 'poster', 'poster_id',
    ]
    // Fields that are role-scoped (only update the specific role's row)
    const roleScopedFields: (keyof MyTask)[] = ['acknowledged_at', 'myRole']

    const globalPatch = Object.fromEntries(
      Object.entries(patch).filter(([k]) => globalFields.includes(k as keyof MyTask))
    ) as Partial<MyTask>
    const scopedPatch = Object.fromEntries(
      Object.entries(patch).filter(([k]) => roleScopedFields.includes(k as keyof MyTask))
    ) as Partial<MyTask>

    const patchFn = (prev: MyTask[]) =>
      prev.map(t => {
        if (t.id !== id) return t
        // Apply global fields to ALL rows of this content
        const updated = { ...t, ...globalPatch }
        // Apply scoped fields only to the matching role row
        if (t.myRole === role) return { ...updated, ...scopedPatch }
        return updated
      })
    setTasks(patchFn)
    setTeamTasks(patchFn)
  }

  // ── Filters ───────────────────────────────────────────────────
  const displayTasks = activeTab === 'mine' ? tasks : teamTasks
  const allBrands = useMemo(() =>
    [...new Set(displayTasks.map(t => t.brand).filter(Boolean))].sort(),
  [displayTasks])

  const filtered = useMemo(() => displayTasks.filter(t =>
    (filterBrand  === 'all' || t.brand  === filterBrand) &&
    (filterStatus === 'all' || t.status === filterStatus),
  ), [displayTasks, filterBrand, filterStatus])

  // ── Grouping (mine tab) ──────────────────────────────────────
  const TODAY = todayStr()
  const grouped = useMemo(() => {
    const g: Record<GroupKey, MyTask[]> = { new: [], approve: [], post_today: [], overdue: [], pending: [], done: [] }
    for (const t of filtered) {
      const isDone      = t.status === DONE_STATUS
      const isNew       = !t.acknowledged_at && !isDone
      const isOverdue   = !isDone && !!t.deadline && t.deadline < TODAY
      const isApprove   = t.myRole === 'approver' && t.status === 'รออนุมัติ'
      // "โพสต์วันนี้": status = กำหนดโพสต์ AND scheduled_post_date = today (or overdue sched date)
      const isPostToday = !isDone && t.status === 'กำหนดโพสต์' && !!t.scheduled_post_date && t.scheduled_post_date <= TODAY

      if (isDone)           g.done.push(t)
      else if (isNew)       g.new.push(t)
      else if (isApprove)   g.approve.push(t)
      else if (isPostToday) g.post_today.push(t)
      else if (isOverdue)   g.overdue.push(t)
      else                  g.pending.push(t)
    }
    return g
  }, [filtered, TODAY])

  // ── Team grouping (by person) ─────────────────────────────────
  const teamGroups = useMemo((): TeamItem[] => {
    if (activeTab !== 'team') return []
    const map = new Map<string, TeamItem>()

    // Dedup: in team view, one content should appear once per responsible person.
    // Use a Set to track (personId, contentId) pairs already added.
    const seen = new Set<string>()

    for (const t of filtered) {
      // Determine the actual responsible person — prefer producer, then assigned_to, then approver, then poster
      const personId   = t.producer_id || t.assigned_to_id || t.approver_id || t.poster_id || ''
      const personName = t.producer || t.assigned_to || t.approver || t.poster || '(ไม่มีผู้รับผิดชอบ)'
      const dedupKey = `${personId}:${t.id}`
      if (seen.has(dedupKey)) continue  // skip duplicate role rows of same content
      seen.add(dedupKey)

      if (!map.has(personId)) {
        const profile = profiles.find(p => p.id === personId)
        map.set(personId, { person_id: personId, person_name: personName, role: profile?.role || '', tasks: [] })
      }
      map.get(personId)!.tasks.push(t)
    }
    return [...map.values()].sort((a, b) => b.tasks.length - a.tasks.length)
  }, [filtered, activeTab, profiles])

  // For summary chips: count unique content ids to avoid inflating counts when user holds multiple roles
  const newCount     = useMemo(() => new Set(
    tasks.filter(t => !t.acknowledged_at && t.status !== DONE_STATUS).map(t => t.id)
  ).size, [tasks])
  const overdueCount = useMemo(() => new Set(
    tasks.filter(t => t.status !== DONE_STATUS && t.deadline && t.deadline < TODAY).map(t => t.id)
  ).size, [tasks, TODAY])
  const approveCount = tasks.filter(t => t.myRole === 'approver' && t.status === 'รออนุมัติ').length
  // Unique content count for team badge (deduplicated by content id)
  const teamUniqueActiveCount = useMemo(() => new Set(
    teamTasks.filter(t => t.status !== DONE_STATUS).map(t => t.id)
  ).size, [teamTasks])

  if (loading) return (
    <div className="p-6 space-y-4">
      {[1,2,3].map(i => (
        <div key={i} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] p-5 space-y-3 animate-pulse">
          <div className="h-4 bg-[var(--color-surface)] rounded w-1/3" />
          <div className="h-12 bg-[var(--color-canvas)] rounded-[var(--radius-md)]" />
          <div className="h-12 bg-[var(--color-canvas)] rounded-[var(--radius-md)]" />
        </div>
      ))}
    </div>
  )

  return (
    <div className={pagePadCls}>
      {/* Header */}
      <PageHeader
        eyebrow="งานของฉัน"
        title="งานของฉัน"
        sub={`${me.name} · ${me.role}`}
        action={
          <button onClick={load}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] transition-colors">
            <RefreshIcon />
            รีเฟรช
          </button>
        }
      />

      {loadError && (
        <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger)]/20 rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
          <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {loadError}</span>
          <button onClick={load} className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0 active:scale-[0.96] transition-transform">ลองใหม่</button>
        </div>
      )}

      {/* Summary chips */}
      <div className="flex gap-2.5 flex-wrap">
        <Chip label="งานที่ยังทำอยู่" value={new Set(tasks.filter(t => t.status !== DONE_STATUS).map(t => t.id)).size} color="slate" />
        {newCount     > 0 && <Chip label="งานใหม่รอรับ" value={newCount}     color="indigo" />}
        {approveCount > 0 && <Chip label="รอฉันอนุมัติ" value={approveCount} color="amber" />}
        {overdueCount > 0 && <Chip label="เกิน deadline" value={overdueCount} color="red" />}
        {canManage && teamUniqueActiveCount > 0 && (
          <Chip label="งานทั้งทีม" value={teamUniqueActiveCount} color="purple" />
        )}
      </div>

      {/* Tabs (manager/admin only) */}
      {canManage && (
        <div className="flex gap-1 bg-[var(--color-surface)] p-1 rounded-[var(--radius-md)] w-fit">
          <TabBtn active={activeTab === 'mine'} onClick={() => setActiveTab('mine')}>งานของฉัน</TabBtn>
          <TabBtn active={activeTab === 'team'} onClick={() => setActiveTab('team')}>
            ภาพรวมทีม
            {teamUniqueActiveCount > 0 && (
              <span className="ml-1.5 bg-[var(--color-accent)] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
                {teamUniqueActiveCount}
              </span>
            )}
          </TabBtn>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 flex-wrap items-center">
        {allBrands.length > 1 && (
          <select value={filterBrand} onChange={e => setFilterBrand(e.target.value)}
            className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2 text-sm bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]">
            <option value="all">ทุก Brand</option>
            {allBrands.map(b => <option key={b} value={b}>{b}</option>)}
          </select>
        )}
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)}
          className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2 text-sm bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]">
          <option value="all">ทุกสถานะ</option>
          {ALL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
        {(filterBrand !== 'all' || filterStatus !== 'all') && (
          <button onClick={() => { setFilterBrand('all'); setFilterStatus('all') }}
            className="text-sm text-[var(--color-text-faint)] hover:text-[var(--color-text)] px-3 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">
            ล้างตัวกรอง ✕
          </button>
        )}
      </div>

      {/* ── Mine tab ─────────────────────────────────────────── */}
      {activeTab === 'mine' && (
        filtered.length === 0
          ? <EmptyStateBlock message="ยังไม่มีงานที่มอบหมายให้คุณ" />
          : <div className="space-y-5">
              {(
                [
                  { key: 'new'        as GroupKey, label: 'งานใหม่ — รอรับทราบ',      accent: 'border-[var(--color-accent-soft)]' },
                  { key: 'approve'    as GroupKey, label: 'รอฉันอนุมัติ',              accent: 'border-[var(--color-warning-soft)]' },
                  { key: 'post_today' as GroupKey, label: 'ต้องโพสต์วันนี้',           accent: 'border-[var(--color-orange)] bg-[var(--color-orange-soft)]/30' },
                  { key: 'overdue'    as GroupKey, label: 'เกิน Deadline',              accent: 'border-[var(--color-danger-soft)]' },
                  { key: 'pending'    as GroupKey, label: 'กำลังดำเนินการ',            accent: 'border-[var(--color-border)]' },
                  { key: 'done'       as GroupKey, label: 'เสร็จแล้ว',                  accent: 'border-[var(--color-border-soft)] opacity-70' },
                ]
              ).filter(g => grouped[g.key].length > 0).map(({ key, label, accent }) => (
                <div key={key} className={`bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border overflow-hidden shadow-sm ${accent}`}>
                  <div className="px-5 py-3 border-b border-[var(--color-border-soft)] flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold text-[var(--color-text)]">{label}</h2>
                      {/* ── Fix #5: show overdue warning inside "งานใหม่" group ──
                          Tasks land here (not in "เกิน Deadline") due to first-match-wins priority.
                          A badge makes it visible without changing the grouping order. */}
                      {key === 'new' && (() => {
                        // group "งานใหม่" cannot contain done tasks by grouping logic,
                        // but guard explicitly for safety when reading the code
                        const overdueInNew = grouped.new.filter(
                          t => t.status !== DONE_STATUS && t.deadline && t.deadline < TODAY
                        ).length
                        return overdueInNew > 0 ? (
                          <span className="text-[10px] font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-full">
                            {overdueInNew} เกิน deadline
                          </span>
                        ) : null
                      })()}
                    </div>
                    <span className="text-xs text-[var(--color-text-faint)] tabular-nums">{grouped[key].length} รายการ</span>
                  </div>
                  <div className="divide-y divide-[var(--color-border-soft)]">
                    {grouped[key].map(task => (
                      <TaskRow
                        key={`${task.id}-${task.myRole}`}
                        task={task}
                        myRole={task.myRole}
                        expandKey={`${task.id}-${task.myRole}`}
                        expanded={expandedId === `${task.id}-${task.myRole}`}
                        onToggleExpand={() => {
                          const key = `${task.id}-${task.myRole}`
                          setExpandedId(p => p === key ? null : key)
                          loadAssets(task.id)
                        }}
                        assets={assetsMap[task.id] || []}
                        onAssetsChange={updated => setAssetsMap(prev => ({ ...prev, [task.id]: updated }))}
                        actioning={actioning}
                        onAcknowledge={acknowledge}
                        onAdvance={advanceStatus}
                        onReject={rejectContent}
                        onUpdateField={updateField}
                        onReassign={reassign}
                        profiles={profiles}
                        canManage={canManage}
                        showReassign={false}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
      )}

      {/* ── Team tab ─────────────────────────────────────────── */}
      {activeTab === 'team' && (
        teamGroups.length === 0
          ? <EmptyStateBlock message="ไม่มีงานที่กำลังดำเนินการในทีม" />
          : <div className="space-y-4">
              {teamGroups.map(group => (
                <div key={group.person_id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border)] overflow-hidden shadow-sm">
                  {/* Person header */}
                  <div className="px-5 py-3 bg-[var(--color-canvas)] border-b border-[var(--color-border-soft)] flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-[var(--color-text-muted)] flex items-center justify-center text-white text-xs font-bold shrink-0">
                      {group.person_name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[var(--color-text)] truncate">{group.person_name}</p>
                      <p className="text-xs text-[var(--color-text-faint)]">{group.role}</p>
                    </div>
                    <div className="flex gap-1.5">
                      {group.tasks.filter(t => t.status !== DONE_STATUS).length > 0 && (
                        <span className="text-xs font-semibold bg-[var(--color-info-soft)] text-[var(--color-info)] px-2 py-0.5 rounded-full">
                          {group.tasks.filter(t => t.status !== DONE_STATUS).length} งาน
                        </span>
                      )}
                      {group.tasks.filter(t => t.deadline && t.deadline < TODAY && t.status !== DONE_STATUS).length > 0 && (
                        <span className="text-xs font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-full">
                          {group.tasks.filter(t => t.deadline && t.deadline < TODAY && t.status !== DONE_STATUS).length} เกิน deadline
                        </span>
                      )}
                      {group.tasks.filter(t => t.status === DONE_STATUS).length > 0 && (
                        <span className="text-xs font-semibold bg-[var(--color-success-soft)] text-[var(--color-success)] px-2 py-0.5 rounded-full">
                          {group.tasks.filter(t => t.status === DONE_STATUS).length} เสร็จ
                        </span>
                      )}
                    </div>
                  </div>
                  {/* Tasks */}
                  <div className="divide-y divide-[var(--color-border-soft)]">
                    {group.tasks.map(task => (
                      <TaskRow
                        key={`team-${task.id}-${task.myRole}`}
                        task={task}
                        myRole={'producer'}
                        expandKey={`team-${task.id}-${task.myRole}`}
                        expanded={expandedId === `team-${task.id}-${task.myRole}`}
                        onToggleExpand={() => {
                          const key = `team-${task.id}-${task.myRole}`
                          setExpandedId(p => p === key ? null : key)
                          loadAssets(task.id)
                        }}
                        assets={assetsMap[task.id] || []}
                        onAssetsChange={updated => setAssetsMap(prev => ({ ...prev, [task.id]: updated }))}
                        actioning={actioning}
                        onAcknowledge={acknowledge}
                        onAdvance={advanceStatus}
                        onReject={rejectContent}
                        onUpdateField={updateField}
                        onReassign={reassign}
                        profiles={profiles}
                        canManage={canManage}
                        showReassign={true}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
      )}
    </div>
  )
}

// ─── TaskRow ───────────────────────────────────────────────────────────────────

function TaskRow({
  task, myRole, expandKey, expanded, onToggleExpand,
  actioning, onAcknowledge, onAdvance, onReject, onUpdateField, onReassign,
  profiles, canManage, showReassign,
  assets, onAssetsChange,
}: {
  task:            MyTask
  myRole:          MyTask['myRole']
  expandKey:       string
  expanded:        boolean
  onToggleExpand:  () => void
  // ── Fix #4: Set<string> instead of string | null — exact-match per action key ──
  actioning:       Set<string>
  onAcknowledge:   (t: MyTask) => void
  onAdvance:       (t: MyTask, extra?: Partial<MyTask>) => void
  onReject:        (t: MyTask, issues: string) => void
  onUpdateField:   (t: MyTask, fields: Record<string, unknown>) => void
  onReassign:      (t: MyTask, roleField: 'producer_id'|'approver_id'|'assigned_to_id'|'poster_id', id: string, name: string) => void
  profiles:        { id: string; name: string; role: string }[]
  canManage:       boolean
  showReassign:    boolean
  assets:          ContentAsset[]
  onAssetsChange:  (updated: ContentAsset[]) => void
}) {
  const TODAY_STR   = todayStr()
  const isDone      = task.status === DONE_STATUS
  const overdue     = !isDone && task.deadline && task.deadline < TODAY_STR
  const daysLate    = overdue ? Math.round((Date.now() - new Date(task.deadline!).getTime()) / 86400000) : 0
  const daysLeft    = !isDone && task.deadline && task.deadline >= TODAY_STR
    ? Math.round((new Date(task.deadline).getTime() - Date.now()) / 86400000)
    : null
  const isNew       = !task.acknowledged_at && !isDone

  const nextStatus  = NEXT_STATUS[myRole]?.[task.status]
  const advLabel    = ADVANCE_LABEL[myRole]?.[task.status]
  // ── Fix #4: prefix-with-delimiter check — safe against id=1 matching id=10,
  //    and automatically covers any future action keys added for this content. ──
  const isActioning = [...actioning].some(k => k.startsWith(`${task.id}-`))

  // Expand state for reject/advance forms
  const [showRejectForm, setShowRejectForm]     = useState(false)
  const [rejectIssues, setRejectIssues]         = useState(task.issues || '')
  const [showAdvanceForm, setShowAdvanceForm]   = useState(false)
  // Extra fields needed when advancing to certain statuses
  const [advFileLink, setAdvFileLink]           = useState(task.file_link || '')
  const [advPostLink, setAdvPostLink]           = useState(task.post_link || '')
  const [advSchedDate, setAdvSchedDate]         = useState(task.scheduled_post_date || '')

  const roleLabel: Record<string, string> = {
    producer: 'ผู้ผลิต', approver: 'ผู้อนุมัติ', assigned_to: 'ผู้รับผิดชอบ', poster: 'ผู้โพสต์',
  }
  const roleColor: Record<string, string> = {
    producer: 'bg-[var(--color-info-soft)] text-[var(--color-info)]', approver: 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
    assigned_to: 'bg-[var(--color-teal-soft)] text-[var(--color-teal)]', poster: 'bg-[var(--color-orange-soft)] text-[var(--color-orange)]',
  }
  const typeIcon: Record<string, string> = { GRAPHIC: '', VIDEO: '', COPY: '' }

  // Require file_link when submitting for approval
  const needsFileLink = nextStatus === 'รออนุมัติ'
  // Require scheduled_post_date when setting to กำหนดโพสต์
  const needsSchedDate = nextStatus === 'กำหนดโพสต์'
  // Require post_link when marking as posted
  const needsPostLink = nextStatus === 'โพสต์แล้ว'
  const needsAdvanceForm = needsFileLink || needsSchedDate || needsPostLink

  function handleAdvance() {
    if (needsAdvanceForm && !showAdvanceForm) {
      setShowAdvanceForm(true)
      return
    }
    // ── Validate required fields before calling onAdvance ──────────────────
    // Spec: each transition has a mandatory field — block if empty
    if (needsFileLink && !advFileLink.trim()) {
      showToast('กรุณาใส่ลิงก์ไฟล์งานก่อนส่งอนุมัติ', 'error')
      return
    }
    if (needsSchedDate && !advSchedDate) {
      showToast('กรุณาระบุวันที่กำหนดโพสต์', 'error')
      return
    }
    if (needsPostLink && !advPostLink.trim()) {
      showToast('กรุณาใส่ลิงก์โพสต์จริง', 'error')
      return
    }
    onAdvance(task, {
      file_link:           advFileLink.trim()  || undefined,
      post_link:           advPostLink.trim()  || undefined,
      scheduled_post_date: advSchedDate        || undefined,
    })
    setShowAdvanceForm(false)
  }

  return (
    <div className={`transition-colors ${isNew ? 'bg-[var(--color-accent-soft)]/20' : 'bg-[var(--color-surface-raised)]'}`}>
      {/* ── Main row ── */}
      <div
        className="flex items-center gap-3 px-5 py-3.5 cursor-pointer hover:bg-[var(--color-canvas)]/60 transition-colors group"
        onClick={onToggleExpand}
      >
        {/* New dot */}
        <div className="shrink-0 w-2">
          {isNew && <div className="w-2 h-2 rounded-full bg-[var(--color-accent-soft)] animate-pulse" />}
        </div>

        {/* Type badge */}
        <span className="shrink-0 text-[10px] font-semibold text-[var(--color-text-faint)] w-10 text-center">{task.type}</span>

        {/* Role badge */}
        <span className={`shrink-0 hidden sm:inline text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-md)] ${roleColor[myRole]}`}>
          {roleLabel[myRole]}
        </span>

        {/* Title + meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {isNew && (
              <span className="shrink-0 text-[10px] font-semibold bg-[var(--color-accent-soft)] text-white px-1.5 py-0.5 rounded-full">ใหม่</span>
            )}
            <p className="font-medium text-[var(--color-text)] truncate text-sm leading-snug">
              {task.title}
            </p>
          </div>
          <p className="text-xs text-[var(--color-text-faint)] mt-0.5 truncate">
            <span className="font-mono">{task.product_id}</span>
            {task.brand && <> · {task.brand}</>}
            {task.assigned_by && <> · มอบโดย <span className="text-[var(--color-text-muted)]">{task.assigned_by}</span></>}
          </p>
        </div>

        {/* Deadline */}
        <div className="shrink-0 text-right hidden sm:block min-w-[70px]">
          {task.deadline ? (
            <>
              <p className={`text-xs font-medium ${overdue ? 'text-[var(--color-danger)]' : daysLeft !== null && daysLeft <= 3 ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]'}`}>
                {fmtDate(task.deadline)}
              </p>
              {overdue
                ? <p className="text-[10px] text-[var(--color-danger)]">เลย {daysLate} วัน</p>
                : daysLeft !== null && daysLeft <= 3
                  ? <p className="text-[10px] text-[var(--color-warning)]">อีก {daysLeft} วัน</p>
                  : null}
            </>
          ) : <span className="text-xs text-[var(--color-text-faint)]">—</span>}
        </div>

        {/* Status pill */}
        <span className={`shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full ${statusStyle[task.status] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>
          {task.status}
        </span>

        {/* Expand chevron */}
        <span className={`shrink-0 text-[var(--color-text-faint)] group-hover:text-[var(--color-text-muted)] transition-transform ${expanded ? 'rotate-180' : ''}`}>
          <ChevronIcon />
        </span>
      </div>

      {/* ── Expanded panel ── */}
      {expanded && (
        <div className="border-t border-[var(--color-border-soft)] bg-[var(--color-canvas)]/40 px-5 py-4 space-y-4">

          {/* Detail grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <InfoPair label="ประเภท"   value={task.type} />
            <InfoPair label="ช่องทาง"  value={task.channel} />
            <InfoPair label="Format"   value={task.format_size || '—'} />
            <InfoPair label="Deadline" value={task.deadline ? fmtDate(task.deadline) : '—'} />
            {task.objective && <InfoPair label="Objective" value={task.objective} className="col-span-2" />}
            {task.hook      && <InfoPair label="Hook"      value={task.hook}      className="col-span-2" />}
            {task.issues    && (
              <div className="col-span-2 sm:col-span-4 bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3 py-2">
                <p className="text-xs font-semibold text-[var(--color-danger)] mb-0.5">Issues / ข้อแก้ไข</p>
                <p className="text-xs text-[var(--color-danger)]">{task.issues}</p>
              </div>
            )}
          </div>

          {/* Links */}
          <div className="flex gap-3 flex-wrap">
            {task.file_link && (
              <a href={task.file_link} target="_blank" rel="noreferrer"
                className="text-xs text-[var(--color-info)] hover:underline flex items-center gap-1">
                ไฟล์งาน
              </a>
            )}
            {task.post_link && (
              <a href={task.post_link} target="_blank" rel="noreferrer"
                className="text-xs text-[var(--color-success)] hover:underline flex items-center gap-1">
                ลิงก์โพสต์
              </a>
            )}
            <Link href={`/contents?product=${task.product_id}`}
              className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-accent-text)] hover:underline"
              onClick={e => e.stopPropagation()}>
              → ดูใน Contents
            </Link>
          </div>

          {/* ─── Assets panel ─── */}
          <div className="border-t border-[var(--color-border-soft)] pt-3" onClick={e => e.stopPropagation()}>
            <ContentAssets
              contentId={task.id}
              assets={assets}
              canWrite={myRole === 'producer' || myRole === 'assigned_to' || canManage}
              canDelete={canManage}
              onAssetsChange={onAssetsChange}
            />
          </div>

          {/* ─── Actions by role ─── */}
          {/* In Team tab (showReassign=true) the row represents someone else's work —
              hide acknowledge/advance/reject so manager cannot accidentally change
              another person's status. Reassign section below remains visible. */}
          {!showReassign && (
            <>
          {/* Acknowledge */}
          {!isDone && !task.acknowledged_at && (
            <div className="flex items-center gap-2 p-3 bg-[var(--color-accent-soft)] rounded-[var(--radius-md)] border border-[var(--color-accent-soft)]">
              <span className="text-xs text-[var(--color-accent-text)] flex-1">กด "รับงาน" เพื่อยืนยันว่าเห็นงานนี้แล้ว</span>
              <button
                onClick={e => { e.stopPropagation(); onAcknowledge(task) }}
                disabled={!!isActioning}
                className="text-xs font-semibold bg-[var(--color-accent)] text-white px-4 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-accent-hover)] transition-colors disabled:opacity-40"
              >
                {isActioning ? '...' : 'รับงาน'}
              </button>
            </div>
          )}

          {/* Advance status — producer / assigned_to / poster */}
          {(myRole === 'producer' || myRole === 'assigned_to' || myRole === 'poster') && advLabel && !isDone && (
            <div className="space-y-2">
              {/* Optional extra fields */}
              {showAdvanceForm && (
                <div className="space-y-2 bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
                  {needsFileLink && (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">ลิงก์ไฟล์งาน (สำหรับ approver)</label>
                      <input
                        value={advFileLink}
                        onChange={e => setAdvFileLink(e.target.value)}
                        onClick={e => e.stopPropagation()}
                        placeholder="https://drive.google.com/..."
                        className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
                      />
                    </div>
                  )}
                  {needsSchedDate && (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">วันที่กำหนดโพสต์</label>
                      <input
                        type="date"
                        value={advSchedDate}
                        onChange={e => setAdvSchedDate(e.target.value)}
                        onClick={e => e.stopPropagation()}
                        className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
                      />
                    </div>
                  )}
                  {needsPostLink && (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">ลิงก์โพสต์จริง</label>
                      <input
                        value={advPostLink}
                        onChange={e => setAdvPostLink(e.target.value)}
                        onClick={e => e.stopPropagation()}
                        placeholder="https://facebook.com/..."
                        className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={e => { e.stopPropagation(); handleAdvance() }}
                  disabled={!!isActioning}
                  className="text-xs font-semibold bg-[var(--color-success)] text-white px-4 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-success)] transition-colors disabled:opacity-40"
                >
                  {isActioning ? '...' : advLabel}
                </button>
                {showAdvanceForm && (
                  <button
                    onClick={e => { e.stopPropagation(); setShowAdvanceForm(false) }}
                    className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] px-3 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)]"
                  >
                    ยกเลิก
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Approve / Reject — approver */}
          {myRole === 'approver' && task.status === 'รออนุมัติ' && (
            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  onClick={e => { e.stopPropagation(); onAdvance(task) }}
                  disabled={!!isActioning}
                  className="text-xs font-semibold bg-[var(--color-success)] text-white px-4 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-success)] transition-colors disabled:opacity-40"
                >
                  {isActioning ? '...' : 'อนุมัติ'}
                </button>
                <button
                  onClick={e => { e.stopPropagation(); setShowRejectForm(!showRejectForm); setRejectIssues(task.issues || '') }}
                  className="text-xs font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger-soft)] px-4 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-danger-soft)] transition-colors"
                >
                  ส่งกลับแก้ไข
                </button>
              </div>
              {showRejectForm && (
                <div className="bg-[var(--color-surface-raised)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] p-3 space-y-2" onClick={e => e.stopPropagation()}>
                  <label className="text-xs font-medium text-[var(--color-danger)]">ระบุข้อแก้ไข</label>
                  <textarea
                    value={rejectIssues}
                    onChange={e => setRejectIssues(e.target.value)}
                    rows={2}
                    placeholder="บอกสิ่งที่ต้องแก้ไข..."
                    className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-danger)] resize-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => { onReject(task, rejectIssues); setShowRejectForm(false) }}
                      disabled={!!isActioning}
                      className="text-xs font-semibold bg-[var(--color-danger)] text-white px-4 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-danger)] disabled:opacity-40"
                    >
                      {isActioning ? '...' : 'ส่งกลับ'}
                    </button>
                    <button
                      onClick={() => setShowRejectForm(false)}
                      className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)]"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline file_link update — producer, any active status (not poster) */}
          {(myRole === 'producer' || myRole === 'assigned_to') && !isDone && task.status !== 'รออนุมัติ' && (
            <InlineFieldUpdate
              label="อัปเดตลิงก์ไฟล์งาน"
              value={task.file_link || ''}
              placeholder="https://drive.google.com/..."
              onSave={val => onUpdateField(task, { file_link: val || null })}
            />
          )}
            </>
          )}

          {/* Reassign — manager/admin */}
          {showReassign && canManage && (
            <div className="border-t border-[var(--color-border-soft)] pt-3 space-y-2">
              <p className="text-xs font-semibold text-[var(--color-text-muted)]">มอบหมายใหม่</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <ReassignPicker
                  label="ผู้ผลิต"
                  currentId={task.producer_id || ''}
                  currentName={task.producer}
                  profiles={profiles}
                  onSave={(id, name) => onReassign(task, 'producer_id', id, name)}
                />
                <ReassignPicker
                  label="ผู้อนุมัติ"
                  currentId={task.approver_id || ''}
                  currentName={task.approver}
                  profiles={profiles}
                  onSave={(id, name) => onReassign(task, 'approver_id', id, name)}
                />
                <ReassignPicker
                  label="ผู้รับผิดชอบ"
                  currentId={task.assigned_to_id || ''}
                  currentName={task.assigned_to}
                  profiles={profiles}
                  onSave={(id, name) => onReassign(task, 'assigned_to_id', id, name)}
                />
                <ReassignPicker
                  label="ผู้โพสต์"
                  currentId={task.poster_id || ''}
                  currentName={task.poster}
                  profiles={profiles}
                  onSave={(id, name) => onReassign(task, 'poster_id', id, name)}
                />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Small components ──────────────────────────────────────────────────────────

function InlineFieldUpdate({ label, value, placeholder, onSave }: {
  label: string; value: string; placeholder?: string; onSave: (v: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [val, setVal]         = useState(value)
  const inputRef              = useRef<HTMLInputElement>(null)

  useEffect(() => { if (editing) inputRef.current?.focus() }, [editing])

  if (!editing) {
    return (
      <button
        onClick={e => { e.stopPropagation(); setVal(value); setEditing(true) }}
        className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-accent-text)] hover:underline transition-colors"
      >
        {label}
        {value && <span className="text-[var(--color-text-muted)] ml-1 truncate max-w-[160px] inline-block align-bottom">{value}</span>}
      </button>
    )
  }
  return (
    <div className="flex gap-2 items-center" onClick={e => e.stopPropagation()}>
      <input
        ref={inputRef}
        value={val}
        onChange={e => setVal(e.target.value)}
        placeholder={placeholder}
        className="flex-1 border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
        onKeyDown={e => {
          if (e.key === 'Enter')  { onSave(val); setEditing(false) }
          if (e.key === 'Escape') { setEditing(false) }
        }}
      />
      <button onClick={() => { onSave(val); setEditing(false) }} className="text-xs text-[var(--color-success)] font-semibold hover:underline">บันทึก</button>
      <button onClick={() => setEditing(false)} className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)]">ยกเลิก</button>
    </div>
  )
}

function ReassignPicker({ label, currentId, currentName, profiles, onSave }: {
  label: string; currentId: string; currentName: string
  profiles: { id: string; name: string; role: string }[]
  onSave: (id: string, name: string) => void
}) {
  const [sel, setSel] = useState(currentId)
  const changed = sel !== currentId
  return (
    <div className="space-y-1">
      <label className="text-[10px] text-[var(--color-text-faint)] font-medium">{label}</label>
      <div className="flex gap-1">
        <select
          value={sel}
          onChange={e => setSel(e.target.value)}
          onClick={e => e.stopPropagation()}
          className="flex-1 border border-[var(--color-border)] rounded-[var(--radius-md)] px-2 py-1.5 text-xs bg-[var(--color-surface-raised)] focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] min-w-0"
        >
          <option value="">— ไม่ระบุ —</option>
          {profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        {changed && (
          <button
            onClick={e => {
              e.stopPropagation()
              const name = profiles.find(p => p.id === sel)?.name || ''
              onSave(sel, name)
            }}
            className="shrink-0 text-[10px] font-semibold bg-[var(--color-success)] text-white px-2 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-success)]"
          >
            บันทึก
          </button>
        )}
      </div>
    </div>
  )
}

function Chip({ label, value, color }: { label: string; value: number; color: string }) {
  const colors: Record<string, string> = {
    slate:  'bg-[var(--color-surface-raised)] border-[var(--color-border-soft)] text-[var(--color-text)]',
    indigo: 'bg-[var(--color-accent-soft)] border-[var(--color-accent-soft)] text-[var(--color-accent-text)]',
    amber:  'bg-[var(--color-warning-soft)] border-[var(--color-warning-soft)] text-[var(--color-warning)]',
    red:    'bg-[var(--color-danger-soft)] border-[var(--color-danger-soft)] text-[var(--color-danger)]',
    purple: 'bg-[var(--color-purple-soft)] border-[var(--color-purple-soft)] text-[var(--color-purple)]',
  }
  return (
    <div className={`rounded-[var(--radius-md)] border px-4 py-2.5 flex items-center gap-2 shadow-sm ${colors[color] || colors.slate}`}>
      <span className="text-sm">{label}</span>
      <span className="text-sm font-bold tabular-nums">{value}</span>
    </div>
  )
}

function TabBtn({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-1.5 rounded-[var(--radius-md)] text-sm font-medium transition-colors flex items-center gap-1 ${
        active ? 'bg-[var(--color-surface-raised)] text-[var(--color-text)] shadow-sm' : 'text-[var(--color-text-muted)] hover:text-[var(--color-text)]'
      }`}
    >
      {children}
    </button>
  )
}

function InfoPair({ label, value, className }: { label: string; value: string; className?: string }) {
  return (
    <div className={className}>
      <p className="text-[10px] text-[var(--color-text-faint)] font-medium mb-0.5">{label}</p>
      <p className="text-xs text-[var(--color-text)] break-words">{value}</p>
    </div>
  )
}


function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })
}

function RefreshIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <polyline points="6 9 12 15 18 9"/>
    </svg>
  )
}
