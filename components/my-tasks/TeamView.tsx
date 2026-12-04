/**
 * TeamView.tsx - "ภาพรวมทีม" tab view
 * Phase 1 Commit 10: Extract Team tab rendering logic
 * Verbatim copy from MyTasks.tsx Team tab section
 */

'use client'
import { MyTask } from './types'
import { groupByTeam } from './utils'
import { TaskRow } from './TaskRow'
import { EmptyState } from './EmptyState'
import { ContentAsset } from '../ContentAssets'
import { DONE_STATUS } from './constants'

function todayStr() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date())
}

interface TeamViewProps {
  tasks: MyTask[]
  expandedId: string | null
  setExpandedId: (id: string | null) => void
  actioning: Set<string>
  onAcknowledge: (t: MyTask) => void
  onAdvance: (t: MyTask, extra?: Partial<MyTask>) => void
  onReject: (t: MyTask, issues: string) => void
  onUpdateField: (t: MyTask, fields: Record<string, unknown>) => void
  onReassign: (
    t: MyTask,
    roleField: 'producer_id' | 'approver_id' | 'assigned_to_id' | 'poster_id',
    id: string,
    name: string
  ) => void
  profiles: { id: string; name: string; role: string }[]
  canManage: boolean
  assetsMap: Record<number, ContentAsset[]>
  onAssetsChange: (contentId: number, updated: ContentAsset[]) => void
  loadAssets: (contentId: number) => void
}

export function TeamView({
  tasks,
  expandedId,
  setExpandedId,
  actioning,
  onAcknowledge,
  onAdvance,
  onReject,
  onUpdateField,
  onReassign,
  profiles,
  canManage,
  assetsMap,
  onAssetsChange,
  loadAssets,
}: TeamViewProps) {
  const TODAY = todayStr()
  const teamGroups = groupByTeam(tasks, profiles)

  if (teamGroups.length === 0) {
    return <EmptyState message="ไม่มีงานที่กำลังดำเนินการในทีม" />
  }

  return (
    <div className="space-y-4">
      {teamGroups.map((group) => (
        <div
          key={group.person_id}
          className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border)] overflow-hidden shadow-sm"
        >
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
              {group.tasks.filter((t) => t.status !== DONE_STATUS).length > 0 && (
                <span className="text-xs font-semibold bg-[var(--color-info-soft)] text-[var(--color-info)] px-2 py-0.5 rounded-full">
                  {group.tasks.filter((t) => t.status !== DONE_STATUS).length} งาน
                </span>
              )}
              {group.tasks.filter((t) => t.deadline && t.deadline < TODAY && t.status !== DONE_STATUS).length > 0 && (
                <span className="text-xs font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-full">
                  {group.tasks.filter((t) => t.deadline && t.deadline < TODAY && t.status !== DONE_STATUS).length}{' '}
                  เกิน deadline
                </span>
              )}
              {group.tasks.filter((t) => t.status === DONE_STATUS).length > 0 && (
                <span className="text-xs font-semibold bg-[var(--color-success-soft)] text-[var(--color-success)] px-2 py-0.5 rounded-full">
                  {group.tasks.filter((t) => t.status === DONE_STATUS).length} เสร็จ
                </span>
              )}
            </div>
          </div>

          {/* Tasks */}
          <div className="divide-y divide-[var(--color-border-soft)]">
            {group.tasks.map((task, index) => (
              <div
                key={`team-${task.id}-${task.myRole}`}
                className="animate-in fade-in slide-in-from-left-1 duration-300"
                style={{ animationDelay: `${index * 30}ms`, animationFillMode: 'backwards' }}
              >
                <TaskRow
                  task={task}
                  myRole={'producer'}
                  expandKey={`team-${task.id}-${task.myRole}`}
                  expanded={expandedId === `team-${task.id}-${task.myRole}`}
                  onToggleExpand={() => {
                    const key = `team-${task.id}-${task.myRole}`
                    setExpandedId(expandedId === key ? null : key)
                    loadAssets(task.id)
                  }}
                  assets={assetsMap[task.id] || []}
                  onAssetsChange={(updated) => onAssetsChange(task.id, updated)}
                  actioning={actioning}
                  onAcknowledge={onAcknowledge}
                  onAdvance={onAdvance}
                  onReject={onReject}
                  onUpdateField={onUpdateField}
                  onReassign={onReassign}
                  profiles={profiles}
                  canManage={canManage}
                  showReassign={true}
                />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
