'use client'

import Link from 'next/link'
import { contentStatusStyle } from '@/lib/status-styles'

interface ContentsPanelProps {
  contents: any[]
  TODAY: string
  TODAY_MS: number
}

export function ContentsPanel({ contents, TODAY, TODAY_MS }: ContentsPanelProps) {
  const STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์', 'โพสต์แล้ว']
  const countByStatus = STATUSES.reduce((acc, s) => ({ ...acc, [s]: contents.filter(c => c.status === s).length }), {} as Record<string, number>)
  const overdue = contents.filter(c => c.deadline && c.deadline < TODAY && c.status !== 'โพสต์แล้ว')
  const unassigned = contents.filter(c => !c.assigned_to_id && c.status !== 'โพสต์แล้ว')

  return (
    <div className="space-y-4">
      {/* Status breakdown */}
      <div>
        <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">แยกตามสถานะ</p>
        <div className="grid grid-cols-2 gap-2">
          {STATUSES.map(s => (
            <div key={s} className={`rounded-[var(--radius-md)] px-3.5 py-3 flex items-center justify-between ${contentStatusStyle[s] || 'bg-[var(--color-surface)]'}`}>
              <span className="text-xs font-medium">{s}</span>
              <span className="text-sm font-bold tabular-nums">{countByStatus[s] || 0}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Overdue */}
      {overdue.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[var(--color-danger)] uppercase tracking-wide mb-2">เกิน Deadline ({overdue.length})</p>
          <div className="space-y-1.5">
            {overdue.sort((a, b) => (a.deadline || '').localeCompare(b.deadline || '')).map(c => {
              const daysLate = Math.round((TODAY_MS - new Date(c.deadline).getTime()) / 86400000)
              return (
                <Link key={c.id} href={`/contents?product=${c.product_id}`}
                  className="flex items-center gap-2 px-3 py-2 bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] hover:bg-[var(--color-danger-soft)] transition-colors">
                  <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{c.product_id}</span>
                  <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                  <span className="text-xs text-[var(--color-danger)] font-medium shrink-0">เลย {daysLate} วัน</span>
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {/* Unassigned */}
      {unassigned.length > 0 && (
        <div>
          <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">ยังไม่มอบหมาย ({unassigned.length})</p>
          <div className="space-y-1.5">
            {unassigned.slice(0, 5).map(c => (
              <Link key={c.id} href={`/contents?product=${c.product_id}`}
                className="flex items-center gap-2 px-3 py-2 bg-[var(--color-canvas)] border border-[var(--color-border-soft)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">
                <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{c.product_id}</span>
                <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                <span className={`text-xs px-1.5 py-0.5 rounded-md shrink-0 ${contentStatusStyle[c.status] || ''}`}>{c.status}</span>
              </Link>
            ))}
            {unassigned.length > 5 && <p className="text-xs text-[var(--color-text-faint)] text-center py-1">+{unassigned.length - 5} อื่นๆ</p>}
          </div>
        </div>
      )}
    </div>
  )
}
