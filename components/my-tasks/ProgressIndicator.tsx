/**
 * ProgressIndicator.tsx - Content pipeline progress visualization
 * Phase 2: UX improvement — แสดง step ที่ content อยู่ใน workflow
 */

'use client'
import { MyTask, MyRole } from './types'

const PIPELINE_STEPS = [
  { key: 'รอผลิต', label: 'รอผลิต', icon: '⏳' },
  { key: 'ผลิตอยู่', label: 'ผลิต', icon: '🎨' },
  { key: 'รออนุมัติ', label: 'รออนุมัติ', icon: '👀' },
  { key: 'อนุมัติแล้ว', label: 'อนุมัติ', icon: '✓' },
  { key: 'กำหนดโพสต์', label: 'กำหนดโพสต์', icon: '📅' },
  { key: 'โพสต์แล้ว', label: 'เสร็จ', icon: '🎉' },
] as const

interface ProgressIndicatorProps {
  task: MyTask
  myRole: MyRole
  compact?: boolean
}

export function ProgressIndicator({ task, myRole, compact = false }: ProgressIndicatorProps) {
  const currentIndex = PIPELINE_STEPS.findIndex((s) => s.key === task.status)
  const isComplete = task.status === 'โพสต์แล้ว'

  if (compact) {
    return <CompactProgress currentIndex={currentIndex} isComplete={isComplete} />
  }

  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-hide">
      {PIPELINE_STEPS.map((step, index) => {
        const isCurrent = index === currentIndex
        const isPast = index < currentIndex
        const isFuture = index > currentIndex

        return (
          <div key={step.key} className="flex items-center shrink-0">
            {/* Step circle */}
            <div className="flex flex-col items-center gap-1">
              <div
                className={`
                  w-8 h-8 rounded-full flex items-center justify-center text-xs font-semibold
                  transition-all duration-300
                  ${
                    isCurrent
                      ? 'bg-[var(--color-accent)] text-white shadow-md scale-110'
                      : isPast
                        ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                        : 'bg-[var(--color-surface)] text-[var(--color-text-faint)] border border-[var(--color-border-soft)]'
                  }
                `}
              >
                {step.icon}
              </div>
              <span
                className={`
                  text-[10px] font-medium transition-colors
                  ${isCurrent ? 'text-[var(--color-accent)]' : isPast ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}
                `}
              >
                {step.label}
              </span>
            </div>

            {/* Connector line */}
            {index < PIPELINE_STEPS.length - 1 && (
              <div
                className={`
                  h-0.5 w-6 mx-1 transition-colors duration-300
                  ${isPast ? 'bg-[var(--color-success)]' : 'bg-[var(--color-border-soft)]'}
                `}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}

// ─── Compact Progress (สำหรับแสดงใน collapsed row) ───

function CompactProgress({ currentIndex, isComplete }: { currentIndex: number; isComplete: boolean }) {
  const progress = isComplete ? 100 : ((currentIndex + 1) / PIPELINE_STEPS.length) * 100

  return (
    <div className="flex items-center gap-2">
      {/* Progress bar */}
      <div className="flex-1 h-1 bg-[var(--color-surface)] rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-[var(--color-accent)] to-[var(--color-success)] transition-all duration-500 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Step indicator */}
      <span className="text-[10px] font-semibold text-[var(--color-text-faint)] tabular-nums shrink-0">
        {currentIndex + 1}/{PIPELINE_STEPS.length}
      </span>
    </div>
  )
}
