/**
 * TaskRow.tsx - Collapsible task row (collapsed + expanded panel)
 * Phase 1 Commit 9: Extract TaskRow using TaskDetail + TaskActions
 * Verbatim copy from MyTasks.tsx TaskRow component
 */

'use client'
import { MyTask, MyRole } from './types'
import { DONE_STATUS } from './constants'
import { fmtDate, roleLabel as roleLabelMap, roleColor as roleColorMap } from './utils'
import { TaskDetail } from './TaskDetail'
import { TaskActions } from './TaskActions'
import { ProgressIndicator } from './ProgressIndicator'
import { ContentAsset } from '../ContentAssets'

function todayStr() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok' }).format(new Date())
}

const statusStyle: Record<string, string> = {
  'รอผลิต':      'bg-[var(--color-border-soft)] text-[var(--color-text-faint)]',
  'ผลิตอยู่':     'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  'รออนุมัติ':   'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'อนุมัติแล้ว': 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  'กำหนดโพสต์': 'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
  'โพสต์แล้ว':   'bg-[var(--color-success-soft)] text-[var(--color-success)]',
}

interface TaskRowProps {
  task: MyTask
  myRole: MyRole
  expandKey: string
  expanded: boolean
  onToggleExpand: () => void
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
  showReassign: boolean
  assets: ContentAsset[]
  onAssetsChange: (updated: ContentAsset[]) => void
}

export function TaskRow({
  task,
  myRole,
  expandKey,
  expanded,
  onToggleExpand,
  actioning,
  onAcknowledge,
  onAdvance,
  onReject,
  onUpdateField,
  onReassign,
  profiles,
  canManage,
  showReassign,
  assets,
  onAssetsChange,
}: TaskRowProps) {
  const TODAY_STR = todayStr()
  const isDone = task.status === DONE_STATUS
  const overdue = !isDone && task.deadline && task.deadline < TODAY_STR
  const daysLate = overdue ? Math.round((Date.now() - new Date(task.deadline!).getTime()) / 86400000) : 0
  const daysLeft =
    !isDone && task.deadline && task.deadline >= TODAY_STR
      ? Math.round((new Date(task.deadline).getTime() - Date.now()) / 86400000)
      : null
  const isNew = !task.acknowledged_at && !isDone

  // Fix #4: prefix-with-delimiter check — safe against id=1 matching id=10
  const isActioning = [...actioning].some((k) => k.startsWith(`${task.id}-`))

  return (
    <div
      className={`transition-colors ${
        isNew ? 'bg-[var(--color-accent-soft)]/20' : 'bg-[var(--color-surface-raised)]'
      }`}
    >
      {/* Main row */}
      <div
        className="flex items-center gap-3 px-5 py-3.5 cursor-pointer hover:bg-[var(--color-canvas)]/60 transition-colors group"
        onClick={onToggleExpand}
      >
        {/* New dot */}
        <div className="shrink-0 w-2">
          {isNew && <div className="w-2 h-2 rounded-full bg-[var(--color-accent-soft)] animate-pulse" />}
        </div>

        {/* Type badge */}
        <span className="shrink-0 text-[10px] font-semibold text-[var(--color-text-faint)] w-10 text-center">
          {task.type}
        </span>

        {/* Role badge */}
        <span
          className={`shrink-0 hidden sm:inline text-xs font-semibold px-2 py-0.5 rounded-[var(--radius-md)] ${roleColorMap[myRole]}`}
        >
          {roleLabelMap[myRole]}
        </span>

        {/* Title + meta */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            {isNew && (
              <span className="shrink-0 text-[10px] font-semibold bg-[var(--color-accent-soft)] text-white px-1.5 py-0.5 rounded-full">
                ใหม่
              </span>
            )}
            <p className="font-medium text-[var(--color-text)] truncate text-sm leading-snug">{task.title}</p>
          </div>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-xs text-[var(--color-text-faint)] truncate flex-shrink min-w-0">
              <span className="font-mono">{task.product_id}</span>
              {task.brand && <> · {task.brand}</>}
              {task.assigned_by && (
                <>
                  {' '}
                  · มอบโดย <span className="text-[var(--color-text-muted)]">{task.assigned_by}</span>
                </>
              )}
            </p>
            {/* Compact progress indicator */}
            <div className="hidden lg:block w-32 flex-shrink-0">
              <ProgressIndicator task={task} myRole={myRole} compact />
            </div>
          </div>
        </div>

        {/* Deadline */}
        <div className="shrink-0 text-right hidden sm:block min-w-[70px]">
          {task.deadline ? (
            <>
              <p
                className={`text-xs font-medium ${
                  overdue
                    ? 'text-[var(--color-danger)]'
                    : daysLeft !== null && daysLeft <= 3
                      ? 'text-[var(--color-warning)]'
                      : 'text-[var(--color-text-muted)]'
                }`}
              >
                {fmtDate(task.deadline)}
              </p>
              {overdue ? (
                <p className="text-[10px] text-[var(--color-danger)]">เลย {daysLate} วัน</p>
              ) : daysLeft !== null && daysLeft <= 3 ? (
                <p className="text-[10px] text-[var(--color-warning)]">อีก {daysLeft} วัน</p>
              ) : null}
            </>
          ) : (
            <span className="text-xs text-[var(--color-text-faint)]">—</span>
          )}
        </div>

        {/* Status pill */}
        <span
          className={`shrink-0 text-xs font-medium px-2.5 py-0.5 rounded-full ${
            statusStyle[task.status] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'
          }`}
        >
          {task.status}
        </span>

        {/* Expand chevron */}
        <span
          className={`shrink-0 text-[var(--color-text-faint)] group-hover:text-[var(--color-text-muted)] transition-transform ${
            expanded ? 'rotate-180' : ''
          }`}
        >
          <ChevronIcon />
        </span>
      </div>

      {/* Expanded panel */}
      {expanded && (
        <div className="animate-in fade-in slide-in-from-top-2 duration-200">
          <TaskDetail
            task={task}
            myRole={myRole}
            canManage={canManage}
            assets={assets}
            onAssetsChange={onAssetsChange}
          />
          <div className="px-5 pb-4">
            <TaskActions
              task={task}
              myRole={myRole}
              isDone={isDone}
              isActioning={isActioning}
              canManage={canManage}
              showReassign={showReassign}
              profiles={profiles}
              onAcknowledge={onAcknowledge}
              onAdvance={onAdvance}
              onReject={onReject}
              onUpdateField={onUpdateField}
              onReassign={onReassign}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── ChevronIcon ───────────────────────────────────────────────

function ChevronIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
      <path d="M4 6l4 4 4-4" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  )
}
