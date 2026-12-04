/**
 * components/my-tasks/hooks/useMyTasksData.ts
 * Data fetching hook for MyTasks — loads contents, products, assignment_log, profiles.
 */

import { useState, useRef, useCallback, useEffect, Dispatch, SetStateAction } from 'react'
import { createClient } from '@/lib/supabase'
import type { Profile } from '@/lib/profile-context'
import type { MyTask } from '../types'
import { ACTIVE_STATUSES } from '../constants'

type ProfileOption = { id: string; name: string; role: string }

export function useMyTasksData(me: Profile, canManage: boolean) {
  const [tasks, setTasks] = useState<MyTask[]>([])
  const [teamTasks, setTeamTasks] = useState<MyTask[]>([])
  const [profiles, setProfiles] = useState<ProfileOption[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const reqRef = useRef(0)
  const supabase = createClient()

  const load = useCallback(
    async () => {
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
        // ── Phase 1: contents (mine + team) + products in parallel ──
        const [cRes, pRes, prRes] = await Promise.all([
          // Q1: My tasks — contents where I hold any role
          supabase
            .from('contents')
            .select(CONTENT_SELECT)
            .or(`producer_id.eq.${me.id},approver_id.eq.${me.id},assigned_to_id.eq.${me.id},poster_id.eq.${me.id},extra_assignee_ids.cs.{${me.id}},extra_approver_ids.cs.{${me.id}}`),
          // Q2: All active contents (team view — manager/admin only)
          canManage
            ? supabase.from('contents').select(CONTENT_SELECT).in('status', ACTIVE_STATUSES)
            : Promise.resolve({ data: [] as any[], error: null }),
          // Q3: Products (name + brand lookup)
          supabase.from('products').select('product_id, name, brand'),
        ])

        // Discard if a newer request has already started
        if (reqRef.current !== reqId) return

        // Surface errors from all three queries
        const phase1Error = cRes.error || pRes.error || prRes.error
        if (phase1Error) {
          setLoadError(phase1Error.message)
          setLoading(false)
          return
        }

        // ── Deduplicated union of ids from Q1 + Q2 ──
        const myIds = (cRes.data || []).map((c: any) => c.id as number)
        const teamIds = (pRes.data || []).map((c: any) => c.id as number)
        const allIds = [...new Set([...myIds, ...teamIds])]

        // ── Batch log queries (200 ids/batch) ──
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
          results.forEach(r => {
            if (r.error) console.warn('assignment_log batch error:', r.error.message)
          })
          return results.flatMap(r => r.data || [])
        }

        // ── Phase 2: assignment_log (batched) + profiles in parallel ──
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
          (prRes.data || []).map((p: any) => [p.product_id, p])
        )

        // ── Build log map (content_id-role → latest log entry) ──
        const logMap = new Map<string, any>()
        for (const l of logData || []) {
          const k = `${l.content_id}-${l.role}`
          if (!logMap.has(k)) logMap.set(k, l) // keep first = latest (sorted desc)
        }

        function buildTasks(rows: any[]): MyTask[] {
          const result: MyTask[] = []
          for (const c of rows) {
            const product = productMap.get(c.product_id)
            const brand = product?.brand || ''
            const pname = product?.name || c.product_id

            const roles: MyTask['myRole'][] = []
            if (c.producer_id === me.id) roles.push('producer')
            if (c.approver_id === me.id) roles.push('approver')
            if (c.assigned_to_id === me.id && c.producer_id !== me.id) roles.push('assigned_to')
            if (c.poster_id === me.id && c.producer_id !== me.id) roles.push('poster')
            // extra assignees
            if (
              (c as any).extra_assignee_ids?.includes(me.id) &&
              c.producer_id !== me.id &&
              c.assigned_to_id !== me.id
            )
              roles.push('assigned_to')
            // extra approvers
            if ((c as any).extra_approver_ids?.includes(me.id) && c.approver_id !== me.id)
              roles.push('approver')

            // For non-my-tasks items (team view) just push once as 'producer' placeholder
            if (roles.length === 0) roles.push('producer')

            for (const role of roles) {
              const log = logMap.get(`${c.id}-${role}`)
              result.push({
                id: c.id,
                product_id: c.product_id,
                product_name: pname,
                seq: c.seq,
                type: c.type || 'GRAPHIC',
                title: c.title,
                objective: c.objective,
                hook: c.hook,
                format_size: c.format_size,
                channel: c.channel || 'Facebook',
                file_link: c.file_link,
                post_link: c.post_link,
                issues: c.issues,
                status: c.status || 'รอผลิต',
                deadline: c.deadline,
                scheduled_post_date: c.scheduled_post_date,
                actual_post_date: c.actual_post_date,
                actual_submit_date: c.actual_submit_date,
                acknowledged_at: c.acknowledged_at,
                assigned_date: c.assigned_date,
                assigned_by: log?.assigned_by_name || '',
                assigned_by_id: log?.assigned_by_id || '',
                producer: c.producer || '',
                producer_id: c.producer_id || null,
                approver: c.approver || '',
                approver_id: c.approver_id || null,
                assigned_to: c.assigned_to || '',
                assigned_to_id: c.assigned_to_id || null,
                poster: c.poster || '',
                poster_id: c.poster_id || null,
                myRole: role,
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
        if (reqRef.current === reqId) {
          setLoadError(e?.message || 'โหลดข้อมูลไม่สำเร็จ')
          setLoading(false)
        }
      }
    },
    [me.id, canManage] // eslint-disable-line react-hooks/exhaustive-deps
  )

  useEffect(() => {
    load()
  }, [load])

  return {
    tasks,
    teamTasks,
    profiles,
    loading,
    loadError,
    load,
    setTasks,
    setTeamTasks,
  }
}
