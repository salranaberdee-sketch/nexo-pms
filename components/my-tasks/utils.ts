/**
 * components/my-tasks/utils.ts
 * Pure utility functions for MyTasks feature.
 */

import type { MyTask, MyRole, GroupKey, TeamItem } from './types'
import { DONE_STATUS } from './constants'

/**
 * Formats a YYYY-MM-DD date string to Thai short format: "5 ม.ค."
 * Returns '—' for null/empty.
 */
export function fmtDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('th-TH', {
    day: 'numeric',
    month: 'short',
  })
}

/**
 * Role label mapping (Thai).
 */
export const roleLabel: Record<MyRole, string> = {
  producer:    'ผู้ผลิต',
  approver:    'ผู้อนุมัติ',
  assigned_to: 'ผู้รับผิดชอบ',
  poster:      'ผู้โพสต์',
}

/**
 * Role color class mapping (using design tokens).
 */
export const roleColor: Record<MyRole, string> = {
  producer:    'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  approver:    'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
  assigned_to: 'bg-[var(--color-teal-soft)] text-[var(--color-teal)]',
  poster:      'bg-[var(--color-orange-soft)] text-[var(--color-orange)]',
}

/**
 * Content type icon mapping.
 */
export const typeIcon: Record<string, string> = {
  GRAPHIC: '🖼',
  VIDEO:   '🎬',
  COPY:    '📝',
}

/**
 * Groups tasks by priority (Mine tab).
 * First-match-wins logic (matches docs).
 */
export function groupTasks(
  tasks: MyTask[],
  TODAY: string,
): Record<GroupKey, MyTask[]> {
  const TODAY_MS = new Date(TODAY).getTime()
  const grouped: Record<GroupKey, MyTask[]> = {
    new: [],
    approve: [],
    post_today: [],
    overdue: [],
    pending: [],
    done: [],
  }

  for (const t of tasks) {
    const isDone      = t.status === DONE_STATUS
    const isNew       = !t.acknowledged_at && !isDone
    const isOverdue   = !isDone && !!t.deadline && t.deadline < TODAY
    const isApprove   = t.myRole === 'approver' && t.status === 'รออนุมัติ'
    const isPostToday = !isDone && t.status === 'กำหนดโพสต์' && !!t.scheduled_post_date && t.scheduled_post_date <= TODAY

    if (isDone)           grouped.done.push(t)
    else if (isNew)       grouped.new.push(t)
    else if (isApprove)   grouped.approve.push(t)
    else if (isPostToday) grouped.post_today.push(t)
    else if (isOverdue)   grouped.overdue.push(t)
    else                  grouped.pending.push(t)
  }

  return grouped
}

/**
 * Groups tasks by responsible person (Team tab).
 * Deduplicates content when user holds multiple roles.
 */
export function groupByTeam(
  tasks: MyTask[],
  profiles: Array<{ id: string; name: string; role: string }>,
): TeamItem[] {
  const map = new Map<string, TeamItem>()
  const seen = new Set<string>() // dedupe: `${personId}:${contentId}`

  for (const t of tasks) {
    // Priority: producer > assigned_to > approver > poster
    const personId   = t.producer_id || t.assigned_to_id || t.approver_id || t.poster_id || ''
    const personName = t.producer || t.assigned_to || t.approver || t.poster || '(ไม่มีผู้รับผิดชอบ)'
    const dedupKey   = `${personId}:${t.id}`

    if (seen.has(dedupKey)) continue
    seen.add(dedupKey)

    if (!map.has(personId)) {
      const profile = profiles.find(p => p.id === personId)
      map.set(personId, {
        person_id: personId,
        person_name: personName,
        role: profile?.role || '',
        tasks: [],
      })
    }
    map.get(personId)!.tasks.push(t)
  }

  return [...map.values()].sort((a, b) => b.tasks.length - a.tasks.length)
}

/**
 * Updates local task state (both tasks and teamTasks).
 * Global fields apply to all rows of the same content_id.
 * Role-scoped fields apply only to the matching myRole row.
 * Verbatim from MyTasks.tsx updateLocalTask() (line ~540).
 */
export function updateLocalTask(
  id: number,
  role: MyRole,
  patch: Partial<MyTask>,
  setTasks: React.Dispatch<React.SetStateAction<MyTask[]>>,
  setTeamTasks: React.Dispatch<React.SetStateAction<MyTask[]>>,
): void {
  const globalFields: (keyof MyTask)[] = [
    'status', 'actual_post_date', 'actual_submit_date',
    'file_link', 'post_link', 'scheduled_post_date', 'issues',
    'producer', 'producer_id', 'approver', 'approver_id',
    'assigned_to', 'assigned_to_id', 'poster', 'poster_id',
  ]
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
