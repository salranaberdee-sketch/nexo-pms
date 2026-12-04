/**
 * TaskActions.tsx - Task action UI (acknowledge, advance, reject, inline edit, reassign)
 * Phase 1 Commit 8: Extract all action buttons and forms from TaskRow
 * Verbatim copy from MyTasks.tsx TaskRow actions section
 */

'use client'
import { useState } from 'react'
import { MyTask, MyRole } from './types'
import { NEXT_STATUS, ADVANCE_LABEL } from './constants'

interface TaskActionsProps {
  task: MyTask
  myRole: MyRole
  isDone: boolean
  isActioning: boolean
  canManage: boolean
  showReassign: boolean
  profiles: Array<{ id: string; name: string; role: string }>
  onAcknowledge: (task: MyTask) => void
  onAdvance: (task: MyTask, extra?: Partial<MyTask>) => void
  onReject: (task: MyTask, issues: string) => void
  onUpdateField: (task: MyTask, fields: Record<string, unknown>) => void
  onReassign: (
    task: MyTask,
    roleField: 'producer_id' | 'approver_id' | 'assigned_to_id' | 'poster_id',
    personId: string,
    personName: string
  ) => void
}

export function TaskActions({
  task,
  myRole,
  isDone,
  isActioning,
  canManage,
  showReassign,
  profiles,
  onAcknowledge,
  onAdvance,
  onReject,
  onUpdateField,
  onReassign,
}: TaskActionsProps) {
  const nextStatus = NEXT_STATUS[myRole]?.[task.status]
  const advLabel = ADVANCE_LABEL[myRole]?.[task.status]

  // Expand state for reject/advance forms
  const [showRejectForm, setShowRejectForm] = useState(false)
  const [rejectIssues, setRejectIssues] = useState(task.issues || '')
  const [showAdvanceForm, setShowAdvanceForm] = useState(false)

  // Extra fields needed when advancing to certain statuses
  const [advFileLink, setAdvFileLink] = useState(task.file_link || '')
  const [advPostLink, setAdvPostLink] = useState(task.post_link || '')
  const [advSchedDate, setAdvSchedDate] = useState(task.scheduled_post_date || '')

  // Require file_link when submitting for approval
  const needsFileLink = nextStatus === 'รออนุมัติ'
  // Require scheduled_post_date when setting to กำหนดโพสต์
  const needsSchedDate = nextStatus === 'กำหนดโพสต์'
  // Require post_link when marking as posted
  const needsPostLink = nextStatus === 'โพสต์แล้ว'
  const needsAdvanceForm = needsFileLink || needsSchedDate || needsPostLink

  function handleAdvance() {
    if (needsAdvanceForm && !showAdvanceForm) {
      setShowAdvanceForm(true)
      return
    }
    // Validate required fields before calling onAdvance
    if (needsFileLink && !advFileLink.trim()) {
      alert('กรุณาใส่ลิงก์ไฟล์งานก่อนส่งอนุมัติ')
      return
    }
    if (needsSchedDate && !advSchedDate) {
      alert('กรุณาระบุวันที่กำหนดโพสต์')
      return
    }
    if (needsPostLink && !advPostLink.trim()) {
      alert('กรุณาใส่ลิงก์โพสต์จริง')
      return
    }
    onAdvance(task, {
      file_link: advFileLink.trim() || undefined,
      post_link: advPostLink.trim() || undefined,
      scheduled_post_date: advSchedDate || undefined,
    })
    setShowAdvanceForm(false)
  }

  return (
    <div className="space-y-3">
      {/* In Team tab (showReassign=true) the row represents someone else's work —
          hide acknowledge/advance/reject so manager cannot accidentally change
          another person's status. Reassign section below remains visible. */}
      {!showReassign && (
        <>
          {/* Acknowledge */}
          {!isDone && !task.acknowledged_at && (
            <div className="flex items-center gap-3 p-4 bg-gradient-to-r from-[var(--color-accent-soft)]/30 to-[var(--color-accent-soft)]/10 rounded-[var(--radius-lg)] border border-[var(--color-accent-soft)]">
              <div className="flex-1">
                <p className="text-sm font-semibold text-[var(--color-accent)] mb-0.5">งานใหม่</p>
                <p className="text-xs text-[var(--color-accent-text)]">กด "รับงาน" เพื่อยืนยันว่าเห็นงานนี้แล้ว</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  onAcknowledge(task)
                }}
                disabled={!!isActioning}
                className="shrink-0 text-sm font-semibold bg-[var(--color-accent)] text-white px-6 py-2.5 rounded-[var(--radius-lg)] hover:bg-[var(--color-accent-hover)] transition-all disabled:opacity-40 shadow-md hover:shadow-lg active:scale-[0.98]"
              >
                {isActioning ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner />
                  </span>
                ) : (
                  '✓ รับงาน'
                )}
              </button>
            </div>
          )}

          {/* Advance status — producer / assigned_to / poster */}
          {(myRole === 'producer' || myRole === 'assigned_to' || myRole === 'poster') && advLabel && !isDone && (
            <div className="space-y-2">
              {/* Optional extra fields */}
              {showAdvanceForm && (
                <div className="space-y-2 bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border)] p-3">
                  {needsFileLink && (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">
                        ลิงก์ไฟล์งาน (สำหรับ approver)
                      </label>
                      <input
                        value={advFileLink}
                        onChange={(e) => setAdvFileLink(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="https://drive.google.com/..."
                        className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
                      />
                    </div>
                  )}
                  {needsSchedDate && (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">วันที่กำหนดโพสต์</label>
                      <input
                        type="date"
                        value={advSchedDate}
                        onChange={(e) => setAdvSchedDate(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
                      />
                    </div>
                  )}
                  {needsPostLink && (
                    <div>
                      <label className="text-xs text-[var(--color-text-muted)] block mb-1">ลิงก์โพสต์จริง</label>
                      <input
                        value={advPostLink}
                        onChange={(e) => setAdvPostLink(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        placeholder="https://facebook.com/..."
                        className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleAdvance()
                  }}
                  disabled={!!isActioning}
                  className="flex-1 text-sm font-semibold bg-[var(--color-accent)] text-white px-5 py-2.5 rounded-[var(--radius-lg)] hover:bg-[var(--color-accent-hover)] transition-all disabled:opacity-40 shadow-sm hover:shadow-md active:scale-[0.98]"
                >
                  {isActioning ? (
                    <span className="inline-flex items-center gap-2">
                      <Spinner />
                      กำลังดำเนินการ...
                    </span>
                  ) : (
                    advLabel
                  )}
                </button>
                {showAdvanceForm && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      setShowAdvanceForm(false)
                    }}
                    className="text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-4 py-2.5 rounded-[var(--radius-lg)] hover:bg-[var(--color-surface)] transition-colors"
                  >
                    ยกเลิก
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Approve / Reject — approver */}
          {myRole === 'approver' && task.status === 'รออนุมัติ' && (
            <div className="space-y-3">
              <div className="flex gap-3">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    onAdvance(task)
                  }}
                  disabled={!!isActioning}
                  className="flex-1 text-sm font-semibold bg-[var(--color-success)] text-white px-5 py-3 rounded-[var(--radius-lg)] hover:bg-[var(--color-success)] hover:brightness-110 transition-all disabled:opacity-40 shadow-sm hover:shadow-md active:scale-[0.98]"
                >
                  {isActioning ? (
                    <span className="inline-flex items-center justify-center gap-2">
                      <Spinner />
                      กำลังอนุมัติ...
                    </span>
                  ) : (
                    '✓ อนุมัติ'
                  )}
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    setShowRejectForm(!showRejectForm)
                    setRejectIssues(task.issues || '')
                  }}
                  className="flex-1 text-sm font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] border border-[var(--color-danger)]/20 px-5 py-3 rounded-[var(--radius-lg)] hover:bg-[var(--color-danger)]/10 transition-all"
                >
                  ✕ ส่งกลับแก้ไข
                </button>
              </div>
              {showRejectForm && (
                <div
                  className="bg-[var(--color-surface-raised)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] p-3 space-y-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label className="text-xs font-medium text-[var(--color-danger)]">ระบุข้อแก้ไข</label>
                  <textarea
                    value={rejectIssues}
                    onChange={(e) => setRejectIssues(e.target.value)}
                    rows={2}
                    placeholder="บอกสิ่งที่ต้องแก้ไข..."
                    className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-danger)] resize-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => {
                        onReject(task, rejectIssues)
                        setShowRejectForm(false)
                      }}
                      disabled={!!isActioning}
                      className="text-xs font-semibold bg-[var(--color-danger)] text-white px-4 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-danger)] disabled:opacity-40"
                    >
                      {isActioning ? '...' : 'ส่งกลับ'}
                    </button>
                    <button
                      onClick={() => setShowRejectForm(false)}
                      className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)]"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Inline file_link update — producer, any active status (not poster) */}
          {(myRole === 'producer' || myRole === 'assigned_to') && !isDone && task.status !== 'รออนุมัติ' && (
            <InlineFieldUpdate
              label="อัปเดตลิงก์ไฟล์งาน"
              value={task.file_link || ''}
              placeholder="https://drive.google.com/..."
              onSave={(val) => onUpdateField(task, { file_link: val || null })}
            />
          )}
        </>
      )}

      {/* Reassign — manager/admin */}
      {showReassign && canManage && (
        <div className="border-t border-[var(--color-border-soft)] pt-3 space-y-2">
          <p className="text-xs font-semibold text-[var(--color-text-muted)]">มอบหมายใหม่</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <ReassignPicker
              label="ผู้ผลิต"
              currentId={task.producer_id || ''}
              currentName={task.producer}
              profiles={profiles}
              onSave={(id, name) => onReassign(task, 'producer_id', id, name)}
            />
            <ReassignPicker
              label="ผู้อนุมัติ"
              currentId={task.approver_id || ''}
              currentName={task.approver}
              profiles={profiles}
              onSave={(id, name) => onReassign(task, 'approver_id', id, name)}
            />
            <ReassignPicker
              label="ผู้รับผิดชอบ"
              currentId={task.assigned_to_id || ''}
              currentName={task.assigned_to}
              profiles={profiles}
              onSave={(id, name) => onReassign(task, 'assigned_to_id', id, name)}
            />
            <ReassignPicker
              label="ผู้โพสต์"
              currentId={task.poster_id || ''}
              currentName={task.poster}
              profiles={profiles}
              onSave={(id, name) => onReassign(task, 'poster_id', id, name)}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Spinner ───────────────────────────────────────────────────

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  )
}

// ─── InlineFieldUpdate helper ──────────────────────────────────

function InlineFieldUpdate({
  label,
  value,
  placeholder,
  onSave,
}: {
  label: string
  value: string
  placeholder: string
  onSave: (val: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [val, setVal] = useState(value)

  function handleSave() {
    onSave(val)
    setEditing(false)
  }

  if (!editing) {
    return (
      <button
        onClick={(e) => {
          e.stopPropagation()
          setEditing(true)
        }}
        className="text-xs text-[var(--color-info)] hover:underline"
      >
        {label}
      </button>
    )
  }

  return (
    <div className="bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-md)] p-3 space-y-2">
      <label className="text-xs font-medium text-[var(--color-text-muted)]">{label}</label>
      <input
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        placeholder={placeholder}
        className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
      />
      <div className="flex gap-2">
        <button
          onClick={handleSave}
          className="text-xs font-semibold bg-[var(--color-info)] text-white px-4 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-info)] transition-colors"
        >
          บันทึก
        </button>
        <button
          onClick={() => setEditing(false)}
          className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)]"
        >
          ยกเลิก
        </button>
      </div>
    </div>
  )
}

// ─── ReassignPicker helper ─────────────────────────────────────

function ReassignPicker({
  label,
  currentId,
  currentName,
  profiles,
  onSave,
}: {
  label: string
  currentId: string
  currentName: string
  profiles: Array<{ id: string; name: string; role: string }>
  onSave: (id: string, name: string) => void
}) {
  const [editing, setEditing] = useState(false)
  const [selectedId, setSelectedId] = useState(currentId)

  function handleSave() {
    const profile = profiles.find((p) => p.id === selectedId)
    if (profile) {
      onSave(profile.id, profile.name)
    }
    setEditing(false)
  }

  if (!editing) {
    return (
      <div className="flex items-center justify-between p-2 bg-[var(--color-surface)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)]">
        <div className="flex-1 min-w-0">
          <p className="text-[10px] text-[var(--color-text-faint)] uppercase tracking-wide">{label}</p>
          <p className="text-xs text-[var(--color-text)] font-medium truncate">{currentName || '(ไม่มี)'}</p>
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation()
            setEditing(true)
          }}
          className="text-[10px] text-[var(--color-info)] hover:underline shrink-0"
        >
          เปลี่ยน
        </button>
      </div>
    )
  }

  return (
    <div className="p-2 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-md)] space-y-2">
      <p className="text-[10px] text-[var(--color-text-faint)] uppercase tracking-wide">{label}</p>
      <select
        value={selectedId}
        onChange={(e) => setSelectedId(e.target.value)}
        onClick={(e) => e.stopPropagation()}
        className="w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
      >
        <option value="">(ไม่มี)</option>
        {profiles.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <div className="flex gap-1">
        <button
          onClick={handleSave}
          className="text-[10px] font-semibold bg-[var(--color-info)] text-white px-2 py-1 rounded-[var(--radius-sm)] hover:bg-[var(--color-info)]"
        >
          บันทึก
        </button>
        <button
          onClick={() => setEditing(false)}
          className="text-[10px] text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] px-2 py-1"
        >
          ยกเลิก
        </button>
      </div>
    </div>
  )
}
