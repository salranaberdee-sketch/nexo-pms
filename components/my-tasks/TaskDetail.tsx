/**
 * TaskDetail.tsx - Task detail panel (expanded view)
 * Phase 1 Commit 7: Extract detail grid, links, and ContentAssets panel
 * Verbatim copy from MyTasks.tsx TaskRow expanded panel
 */

'use client'
import Link from 'next/link'
import { MyTask, MyRole } from './types'
import { fmtDate } from './utils'
import { ProgressIndicator } from './ProgressIndicator'
import ContentAssets, { type ContentAsset } from '../ContentAssets'

interface TaskDetailProps {
  task: MyTask
  myRole: MyRole
  canManage: boolean
  assets: ContentAsset[]
  onAssetsChange: (updated: ContentAsset[]) => void
}

export function TaskDetail({
  task,
  myRole,
  canManage,
  assets,
  onAssetsChange,
}: TaskDetailProps) {
  return (
    <div className="border-t border-[var(--color-border-soft)] bg-[var(--color-canvas)]/40 px-5 py-4 space-y-4">
      {/* Progress indicator (full) */}
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] p-4 border border-[var(--color-border-soft)]">
        <p className="text-xs font-semibold text-[var(--color-text-muted)] mb-3">Pipeline Progress</p>
        <ProgressIndicator task={task} myRole={myRole} />
      </div>

      {/* Detail grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <InfoPair label="ประเภท" value={task.type} />
        <InfoPair label="ช่องทาง" value={task.channel} />
        <InfoPair label="Format" value={task.format_size || '—'} />
        <InfoPair label="Deadline" value={task.deadline ? fmtDate(task.deadline) : '—'} />
        {task.objective && <InfoPair label="Objective" value={task.objective} className="col-span-2" />}
        {task.hook && <InfoPair label="Hook" value={task.hook} className="col-span-2" />}
        {task.issues && (
          <div className="col-span-2 sm:col-span-4 bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] px-3 py-2">
            <p className="text-xs font-semibold text-[var(--color-danger)] mb-0.5">Issues / ข้อแก้ไข</p>
            <p className="text-xs text-[var(--color-danger)]">{task.issues}</p>
          </div>
        )}
      </div>

      {/* Links */}
      <div className="flex gap-3 flex-wrap">
        {task.file_link && (
          <a
            href={task.file_link}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-[var(--color-info)] hover:underline flex items-center gap-1"
          >
            ไฟล์งาน
          </a>
        )}
        {task.post_link && (
          <a
            href={task.post_link}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-[var(--color-success)] hover:underline flex items-center gap-1"
          >
            ลิงก์โพสต์
          </a>
        )}
        <Link
          href={`/contents?product=${task.product_id}`}
          className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-accent-text)] hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          → ดูใน Contents
        </Link>
      </div>

      {/* Assets panel */}
      <div className="border-t border-[var(--color-border-soft)] pt-3" onClick={(e) => e.stopPropagation()}>
        <ContentAssets
          contentId={task.id}
          assets={assets}
          canWrite={myRole === 'producer' || myRole === 'assigned_to' || canManage}
          canDelete={canManage}
          onAssetsChange={onAssetsChange}
        />
      </div>
    </div>
  )
}

// ─── InfoPair helper ───────────────────────────────────────────

function InfoPair({
  label,
  value,
  className = '',
}: {
  label: string
  value: string
  className?: string
}) {
  return (
    <div className={className}>
      <p className="text-[var(--color-text-faint)] mb-0.5 text-[10px] uppercase tracking-wide">{label}</p>
      <p className="text-[var(--color-text)] font-medium">{value}</p>
    </div>
  )
}
