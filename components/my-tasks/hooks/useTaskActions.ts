/**
 * useTaskActions - Task action handlers
 * Phase 1 Commit 6: Extract all task mutation logic (acknowledge, advance, reject, updateField, reassign)
 * Verbatim copy from MyTasks.tsx lines ~380-560, using utils.updateLocalTask()
 */

'use client'
import { useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { MyTask } from '../types'
import { NEXT_STATUS } from '../constants'
import { updateLocalTask } from '../utils'
import { sendNotify } from '@/lib/notify-client'
import type { ContentAsset } from '../../ContentAssets'

const supabase = createClient()

function todayStr() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date())
}

interface UseTaskActionsProps {
  me: { id: string; name: string; role: string }
  tasks: MyTask[]
  teamTasks: MyTask[]
  setTasks: React.Dispatch<React.SetStateAction<MyTask[]>>
  setTeamTasks: React.Dispatch<React.SetStateAction<MyTask[]>>
  showToast: (msg: string, type?: 'success' | 'error') => void
}

export function useTaskActions({
  me,
  tasks,
  teamTasks,
  setTasks,
  setTeamTasks,
  showToast,
}: UseTaskActionsProps) {
  // Guard: prevent double-submit during async operations
  const [actioning, setActioning] = useState<Set<string>>(new Set())
  const [assetsMap, setAssetsMap] = useState<Record<number, ContentAsset[]>>({})

  // ── Acknowledge ──────────────────────────────────────────────────
  const acknowledge = useCallback(
    async (task: MyTask) => {
      if (task.acknowledged_at) return
      const key = `${task.id}-ack`
      // Guard double-submit: button is disabled while actioning, but check here too
      if (actioning.has(key)) return
      setActioning((prev) => new Set(prev).add(key))
      const now = new Date().toISOString()
      try {
        const { error } = await supabase
          .from('contents')
          .update({
            acknowledged_at: now,
            acknowledged_by: me.id,
          })
          .eq('id', task.id)
        if (error) {
          showToast(error.message, 'error')
          return
        }
        updateLocalTask(task.id, task.myRole, { acknowledged_at: now }, setTasks, setTeamTasks)
        showToast('รับงานแล้ว')
      } finally {
        setActioning((prev) => {
          const s = new Set(prev)
          s.delete(key)
          return s
        })
      }
    },
    [actioning, me.id, showToast, setTasks, setTeamTasks]
  )

  // ── Advance status (next step) ────────────────────────────────
  const advanceStatus = useCallback(
    async (task: MyTask, extraFields?: Partial<MyTask>) => {
      const nextStatus = NEXT_STATUS[task.myRole]?.[task.status]
      if (!nextStatus) return
      const key = `${task.id}-advance`
      if (actioning.has(key)) return // ignore double-clicks while a request is in flight
      setActioning((prev) => new Set(prev).add(key))
      const payload: Record<string, unknown> = { status: nextStatus }
      // ── Use todayStr() (Asia/Bangkok) consistently — not toISOString() (UTC) ──
      // toISOString() gives UTC date which is "yesterday" in TH during 00:00–07:00
      if (nextStatus === 'โพสต์แล้ว' && !task.actual_post_date) {
        payload.actual_post_date = todayStr()
      }
      if (nextStatus === 'รออนุมัติ' && !task.actual_submit_date) {
        payload.actual_submit_date = todayStr()
      }
      if (extraFields?.file_link) payload.file_link = extraFields.file_link
      if (extraFields?.post_link) payload.post_link = extraFields.post_link
      if (extraFields?.scheduled_post_date) payload.scheduled_post_date = extraFields.scheduled_post_date
      // Acknowledge automatically on first action
      if (!task.acknowledged_at) {
        payload.acknowledged_at = new Date().toISOString()
        payload.acknowledged_by = me.id
      }
      try {
        // Compare-and-set: only advance if nobody changed the status since we loaded it,
        // and .select() so a row silently filtered out by RLS is not reported as success.
        const { data, error } = await supabase
          .from('contents')
          .update(payload)
          .eq('id', task.id)
          .eq('status', task.status)
          .select('id')
        if (error) {
          showToast(error.message, 'error')
          return
        }
        if (!data || data.length === 0) {
          showToast('สถานะงานนี้ถูกเปลี่ยนไปแล้ว กรุณารีเฟรชหน้า', 'error')
          return
        }
        updateLocalTask(
          task.id,
          task.myRole,
          { status: nextStatus, ...payload } as Partial<MyTask>,
          setTasks,
          setTeamTasks
        )
        showToast(`อัปเดตเป็น "${nextStatus}" แล้ว`)
        sendNotify({ kind: 'content', contentId: task.id, event: 'status' })
      } finally {
        setActioning((prev) => {
          const s = new Set(prev)
          s.delete(key)
          return s
        })
      }
    },
    [actioning, me.id, showToast, setTasks, setTeamTasks]
  )

  // ── Reject (approver sends back) ──────────────────────────────
  const rejectContent = useCallback(
    async (task: MyTask, issues: string) => {
      const key = `${task.id}-reject`
      setActioning((prev) => new Set(prev).add(key))
      try {
        const { error } = await supabase
          .from('contents')
          .update({
            status: 'ผลิตอยู่',
            issues: issues || null,
          })
          .eq('id', task.id)
        if (error) {
          showToast(error.message, 'error')
          return
        }
        updateLocalTask(task.id, task.myRole, { status: 'ผลิตอยู่', issues }, setTasks, setTeamTasks)
        showToast('ส่งกลับแก้ไขแล้ว')
        sendNotify({ kind: 'content', contentId: task.id, event: 'rejected' })
      } finally {
        setActioning((prev) => {
          const s = new Set(prev)
          s.delete(key)
          return s
        })
      }
    },
    [actioning, showToast, setTasks, setTeamTasks]
  )

  // ── Inline field update ────────────────────────────────────────
  const updateField = useCallback(
    async (task: MyTask, fields: Record<string, unknown>) => {
      const key = `${task.id}-field`
      setActioning((prev) => new Set(prev).add(key))
      try {
        const { error } = await supabase.from('contents').update(fields).eq('id', task.id)
        if (error) {
          showToast(error.message, 'error')
          return
        }
        updateLocalTask(task.id, task.myRole, fields as Partial<MyTask>, setTasks, setTeamTasks)
      } finally {
        setActioning((prev) => {
          const s = new Set(prev)
          s.delete(key)
          return s
        })
      }
    },
    [actioning, showToast, setTasks, setTeamTasks]
  )

  // ── Reassign (manager/admin) ──────────────────────────────────
  const reassign = useCallback(
    async (
      task: MyTask,
      roleField: 'producer_id' | 'approver_id' | 'assigned_to_id' | 'poster_id',
      personId: string,
      personName: string
    ) => {
      const nameField = roleField.replace('_id', '') as 'producer' | 'approver' | 'assigned_to' | 'poster'
      const logRole = nameField as 'producer' | 'approver' | 'assigned_to'
      const key = `${task.id}-reassign-${roleField}`
      setActioning((prev) => new Set(prev).add(key))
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
        if (error) {
          showToast(error.message, 'error')
          return
        }
        // Log assignment (only for the 3 roles that content_assignment_log tracks)
        if (personId && (logRole === 'producer' || logRole === 'approver' || logRole === 'assigned_to')) {
          const { error: logError } = await supabase.from('content_assignment_log').insert([
            {
              content_id: task.id,
              role: logRole,
              assigned_to_id: personId,
              assigned_to_name: personName,
              assigned_by_id: me.id,
              assigned_by_name: me.name,
            },
          ])
          // log failure is non-fatal — content update already succeeded
          if (logError) console.warn('assignment_log insert failed:', logError.message)
        }
        updateLocalTask(
          task.id,
          task.myRole,
          { [nameField]: personName, [roleField]: personId || null } as Partial<MyTask>,
          setTasks,
          setTeamTasks
        )
        showToast('มอบหมายงานแล้ว')
        if (logRole === 'assigned_to' && personId) sendNotify({ kind: 'content', contentId: task.id, event: 'assigned' })
      } finally {
        setActioning((prev) => {
          const s = new Set(prev)
          s.delete(key)
          return s
        })
      }
    },
    [actioning, me.id, me.name, showToast, setTasks, setTeamTasks]
  )

  // ── Assets ────────────────────────────────────────────────────
  const loadAssets = useCallback(async (contentId: number) => {
    if (assetsMap[contentId] !== undefined) return
    const { data } = await supabase
      .from('content_assets')
      .select(
        'id, content_id, asset_type, category, label, url, storage_path, file_size, mime_type, sort_order, uploaded_by, created_at'
      )
      .eq('content_id', contentId)
      .order('sort_order')
      .order('created_at')
    setAssetsMap((prev) => ({ ...prev, [contentId]: (data || []) as ContentAsset[] }))
  }, [assetsMap])

  return {
    acknowledge,
    advanceStatus,
    rejectContent,
    updateField,
    reassign,
    loadAssets,
    actioning,
    assetsMap,
  }
}
