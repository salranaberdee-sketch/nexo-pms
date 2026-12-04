/**
 * MineView.tsx - "งานของฉัน" tab view
 * Phase 1 Commit 10: Extract Mine tab rendering logic
 * Verbatim copy from MyTasks.tsx Mine tab section
 */

'use client'
import { MyTask, GroupKey } from './types'
import { groupTasks } from './utils'
import { TaskRow } from './TaskRow'
import { EmptyState } from './EmptyState'
import { ContentAsset } from '../ContentAssets'
import { DONE_STATUS } from './constants'

function todayStr() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date())
}

interface MineViewProps {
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

export function MineView({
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
}: MineViewProps) {
  const TODAY = todayStr()
  const grouped = groupTasks(tasks, TODAY)

  if (tasks.length === 0) {
    return <EmptyState message="ยังไม่มีงานที่มอบหมายให้คุณ" />
  }

  const groupConfig: Array<{ key: GroupKey; label: string; accent: string }> = [
    { key: 'new', label: 'งานใหม่ — รอรับทราบ', accent: 'border-[var(--color-accent-soft)]' },
    { key: 'approve', label: 'รอฉันอนุมัติ', accent: 'border-[var(--color-warning-soft)]' },
    {
      key: 'post_today',
      label: 'ต้องโพสต์วันนี้',
      accent: 'border-[var(--color-orange)] bg-[var(--color-orange-soft)]/30',
    },
    { key: 'overdue', label: 'เกิน Deadline', accent: 'border-[var(--color-danger-soft)]' },
    { key: 'pending', label: 'กำลังดำเนินการ', accent: 'border-[var(--color-border)]' },
    { key: 'done', label: 'เสร็จแล้ว', accent: 'border-[var(--color-border-soft)] opacity-70' },
  ]

  return (
    <div className="space-y-5">
      {groupConfig
        .filter((g) => grouped[g.key].length > 0)
        .map(({ key, label, accent }) => (
          <div
            key={key}
            className={`bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border overflow-hidden shadow-sm ${accent}`}
          >
            {/* Group header */}
            <div className="px-5 py-3 border-b border-[var(--color-border-soft)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--color-text)]">{label}</h2>
                {/* Fix #5: show overdue warning inside "งานใหม่" group */}
                {key === 'new' && (() => {
                  const overdueInNew = grouped.new.filter(
                    (t) => t.status !== DONE_STATUS && t.deadline && t.deadline < TODAY
                  ).length
                  return overdueInNew > 0 ? (
                    <span className="text-[10px] font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-full">
                      {overdueInNew} เกิน deadline
                    </span>
                  ) : null
                })()}
              </div>
              <span className="text-xs text-[var(--color-text-faint)] tabular-nums">
                {grouped[key].length} รายการ
              </span>
            </div>

            {/* Tasks */}
            <div className="divide-y divide-[var(--color-border-soft)]">
              {grouped[key].map((task, index) => (
                <div
                  key={`${task.id}-${task.myRole}`}
                  className="animate-in fade-in slide-in-from-left-1 duration-300"
                  style={{ animationDelay: `${index * 30}ms`, animationFillMode: 'backwards' }}
                >
                  <TaskRow
                    task={task}
                    myRole={task.myRole}
                    expandKey={`${task.id}-${task.myRole}`}
                    expanded={expandedId === `${task.id}-${task.myRole}`}
                    onToggleExpand={() => {
                      const key = `${task.id}-${task.myRole}`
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
                    showReassign={false}
                  />
                </div>
              ))}
            </div>
          </div>
        ))}
    </div>
  )
}
