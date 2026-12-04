'use client'

// Design token object — mirrors the one in Dashboard.tsx
// Kept local so this component has zero runtime coupling to the parent.
const V = {
  text:        'var(--color-text)',
  textFaint:   'var(--color-text-faint)',
  borderSoft:  'var(--color-border-soft)',
  success:     'var(--color-success)',
  successSoft: 'var(--color-success-soft)',
  warning:     'var(--color-warning)',
  warningSoft: 'var(--color-warning-soft)',
  info:        'var(--color-info)',
  infoSoft:    'var(--color-info-soft)',
  purple:      'var(--color-purple)',
  purpleSoft:  'var(--color-purple-soft)',
  accent:      'var(--color-accent)',
  accentSoft:  'var(--color-accent-soft)',
  accentText:  'var(--color-accent-text)',
} as const

export type KPIAccent = 'emerald' | 'amber' | 'blue' | 'violet' | 'indigo'
export type KPIIcon   = 'baht' | 'ads' | 'trending' | 'edit' | 'cart'

interface DashboardKPICardProps {
  label:      string
  value:      string
  sub:        string
  rangeNote?: string
  pct?:       number
  accent:     KPIAccent
  icon:       KPIIcon
  active:     boolean
  onClick:    () => void
}

export function DashboardKPICard({
  label, value, sub, rangeNote, pct, accent, icon, active, onClick,
}: DashboardKPICardProps) {
  const accentMap: Record<KPIAccent, { bar: string; bg: string; fg: string }> = {
    emerald: { bar: V.success,  bg: V.successSoft, fg: V.success },
    amber:   { bar: V.warning,  bg: V.warningSoft, fg: V.warning },
    blue:    { bar: V.info,     bg: V.infoSoft,    fg: V.info },
    violet:  { bar: V.purple,   bg: V.purpleSoft,  fg: V.purple },
    indigo:  { bar: V.accent,   bg: V.accentSoft,  fg: V.accentText },
  }
  const a = accentMap[accent]
  const barColor = pct !== undefined
    ? (pct >= 80 ? V.success : pct >= 40 ? V.warning : V.info)
    : a.bar

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        text-left rounded-[var(--radius-lg)] border p-4 md:p-5 w-full relative overflow-hidden
        hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] active:scale-[0.98]
        transition-[transform,box-shadow,border-color,background-color] duration-150 cursor-pointer
        ${active
          ? 'border-[var(--color-accent)] shadow-[var(--shadow-sm)] bg-[var(--color-surface-raised)]'
          : 'border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-border)]'
        }
      `}
    >
      {/* Top accent stripe */}
      <div
        className={`absolute top-0 left-0 right-0 rounded-t-[var(--radius-lg)] transition-all duration-200 ${active ? 'h-[4px]' : 'h-[3px]'}`}
        style={{ backgroundColor: a.bar }}
      />

      {/* Row 1: label + icon */}
      <div className="flex items-center justify-between mb-3 mt-0.5">
        <p className="text-[11px] font-semibold uppercase tracking-wide font-ibm leading-none" style={{ color: V.textFaint }}>
          {label}
        </p>
        <div className="size-6 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0" style={{ backgroundColor: a.bg }}>
          {icon === 'baht'     && <span className="text-[11px] font-bold font-ibm" style={{ color: a.fg }}>฿</span>}
          {icon === 'ads'      && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/></svg>}
          {icon === 'trending' && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>}
          {icon === 'edit'     && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>}
          {icon === 'cart'     && <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>}
        </div>
      </div>

      {/* Row 2: ตัวเลขหลัก */}
      <p className="text-[22px] font-semibold leading-none font-ibm tabular-nums" style={{ color: V.text }}>
        {value}
      </p>

      {/* Row 3: ข้อความรอง */}
      <p className="text-[12px] mt-1.5 leading-snug" style={{ color: V.textFaint }}>
        {sub}
      </p>

      {/* Progress bar */}
      {pct !== undefined && (
        <div className="mt-3">
          <div className="w-full h-1 rounded-full overflow-hidden" style={{ backgroundColor: V.borderSoft }}>
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out"
              style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: barColor }}
            />
          </div>
        </div>
      )}

      {/* Row 4: range note */}
      {rangeNote && (
        <p className="text-[10px] mt-2 font-medium font-ibm" style={{ color: a.fg }}>
          {rangeNote}
        </p>
      )}

      {/* Active chevron */}
      {active && (
        <div className="absolute bottom-3 right-3 opacity-40">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </div>
      )}
    </button>
  )
}
