/**
 * ProgressIndicator.tsx - Content pipeline progress visualization
 * Phase 2: UX improvement — แสดง step ที่ content อยู่ใน workflow
 */

'use client'
import { MyTask, MyRole } from './types'

const PIPELINE_STEPS = [
  { key: 'รอผลิต', label: 'รอผลิต' },
  { key: 'ผลิตอยู่', label: 'ผลิต' },
  { key: 'รออนุมัติ', label: 'รออนุมัติ' },
  { key: 'อนุมัติแล้ว', label: 'อนุมัติ' },
  { key: 'กำหนดโพสต์', label: 'กำหนดโพสต์' },
  { key: 'โพสต์แล้ว', label: 'เสร็จ' },
] as const

// Step icons (SVG)
function StepIcon({ stepKey, isCurrent, isPast }: { stepKey: string; isCurrent: boolean; isPast: boolean }) {
  const className = isCurrent ? 'text-white' : isPast ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'
  
  switch (stepKey) {
    case 'รอผลิต':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
          <path d="M8 5v3.5M8 11h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )
    case 'ผลิตอยู่':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
          <path d="M3 8h10M8 3v10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M5 5l6 6M11 5l-6 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )
    case 'รออนุมัติ':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
          <circle cx="6" cy="7" r="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="10" cy="7" r="2" stroke="currentColor" strokeWidth="1.5" />
        </svg>
      )
    case 'อนุมัติแล้ว':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
          <path d="M3 8l3 3 7-7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )
    case 'กำหนดโพสต์':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
          <rect x="3" y="4" width="10" height="9" rx="1" stroke="currentColor" strokeWidth="1.5" />
          <path d="M3 6h10M6 3v2M10 3v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      )
    case 'โพสต์แล้ว':
      return (
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" className={className}>
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="8" cy="8" r="2" fill="currentColor" />
        </svg>
      )
    default:
      return null
  }
}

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
                  w-8 h-8 rounded-full flex items-center justify-center transition-all duration-300
                  ${
                    isCurrent
                      ? 'bg-[var(--color-accent)] shadow-md scale-110'
                      : isPast
                        ? 'bg-[var(--color-success-soft)]'
                        : 'bg-[var(--color-surface)] border border-[var(--color-border-soft)]'
                  }
                `}
              >
                <StepIcon stepKey={step.key} isCurrent={isCurrent} isPast={isPast} />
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
