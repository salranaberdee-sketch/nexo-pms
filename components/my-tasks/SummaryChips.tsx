/**
 * components/my-tasks/SummaryChips.tsx
 * Summary chips displayed at the top of MyTasks page.
 */

import React, { useMemo } from 'react'
import type { MyTask } from './types'
import { DONE_STATUS } from './constants'

type ChipProps = {
  label: string
  value: number
  color: 'slate' | 'indigo' | 'amber' | 'red' | 'purple'
}

function Chip({ label, value, color }: ChipProps) {
  const colorMap = {
    slate:  'bg-[var(--color-surface)] text-[var(--color-text-muted)] border-[var(--color-border)]',
    indigo: 'bg-[var(--color-info-soft)] text-[var(--color-info)] border-[var(--color-info-soft)]',
    amber:  'bg-[var(--color-warning-soft)] text-[var(--color-warning)] border-[var(--color-warning-soft)]',
    red:    'bg-[var(--color-danger-soft)] text-[var(--color-danger)] border-[var(--color-danger-soft)]',
    purple: 'bg-[var(--color-purple-soft)] text-[var(--color-purple)] border-[var(--color-purple-soft)]',
  }

  return (
    <div
      className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium border ${colorMap[color]}`}
    >
      <span>{label}</span>
      <span className="font-semibold tabular-nums">{value}</span>
    </div>
  )
}

export function SummaryChips({
  tasks,
  teamTasks,
  canManage,
  TODAY,
}: {
  tasks: MyTask[]
  teamTasks: MyTask[]
  canManage: boolean
  TODAY: string
}) {
  // Dedup by content id to avoid inflating counts when user holds multiple roles
  const activeCount = useMemo(
    () => new Set(tasks.filter(t => t.status !== DONE_STATUS).map(t => t.id)).size,
    [tasks]
  )

  const newCount = useMemo(
    () =>
      new Set(
        tasks.filter(t => !t.acknowledged_at && t.status !== DONE_STATUS).map(t => t.id)
      ).size,
    [tasks]
  )

  const overdueCount = useMemo(
    () =>
      new Set(
        tasks.filter(t => t.status !== DONE_STATUS && t.deadline && t.deadline < TODAY).map(t => t.id)
      ).size,
    [tasks, TODAY]
  )

  const approveCount = useMemo(
    () => tasks.filter(t => t.myRole === 'approver' && t.status === 'รออนุมัติ').length,
    [tasks]
  )

  const teamUniqueActiveCount = useMemo(
    () => new Set(teamTasks.filter(t => t.status !== DONE_STATUS).map(t => t.id)).size,
    [teamTasks]
  )

  return (
    <div className="flex gap-2.5 flex-wrap">
      <Chip label="งานที่ยังทำอยู่" value={activeCount} color="slate" />
      {newCount > 0 && <Chip label="งานใหม่รอรับ" value={newCount} color="indigo" />}
      {approveCount > 0 && <Chip label="รอฉันอนุมัติ" value={approveCount} color="amber" />}
      {overdueCount > 0 && <Chip label="เกิน deadline" value={overdueCount} color="red" />}
      {canManage && teamUniqueActiveCount > 0 && (
        <Chip label="งานทั้งทีม" value={teamUniqueActiveCount} color="purple" />
      )}
    </div>
  )
}
