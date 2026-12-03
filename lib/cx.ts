/**
 * Shared UI class constants — single source of truth for all components.
 * Palette: themed via CSS variables (see globals.css + lib/theme.ts).
 * Radius + shadow reference --radius-* and --shadow-* tokens from globals.css.
 */

// ── Form inputs ──────────────────────────────────────────────────────────────
export const inputCls =
  'w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm ' +
  'bg-[var(--color-surface-raised)] text-[var(--color-text)] ' +
  'placeholder:text-[var(--color-text-faint)] ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'transition-[border-color,box-shadow] duration-150'

export const selectCls =
  'w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm ' +
  'bg-[var(--color-surface-raised)] text-[var(--color-text)] ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'transition-[border-color,box-shadow] duration-150'

export const textareaCls =
  'w-full border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm ' +
  'bg-[var(--color-surface-raised)] text-[var(--color-text)] ' +
  'placeholder:text-[var(--color-text-faint)] resize-none ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'transition-[border-color,box-shadow] duration-150'

// ── Table ────────────────────────────────────────────────────────────────────
/** Header cell — quiet uppercase label */
export const thCls =
  'text-left px-4 py-3 text-[11px] font-medium tracking-wide ' +
  'text-[var(--color-text-faint)] whitespace-nowrap uppercase font-ibm select-none'

/** Right-aligned header cell */
export const thRightCls =
  'text-right px-4 py-3 text-[11px] font-medium tracking-wide ' +
  'text-[var(--color-text-faint)] whitespace-nowrap uppercase font-ibm select-none'

/** Default data cell */
export const tdCls = 'px-4 py-3 text-sm'

/** Right-aligned data cell */
export const tdRightCls = 'px-4 py-3 text-right text-sm tabular-nums'

// ── Summary / KPI cards ──────────────────────────────────────────────────────
export const cardCls =
  'bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] ' +
  'border border-[var(--color-border-soft)] p-5 ' +
  'shadow-[var(--shadow-sm)]'

// ── Buttons ──────────────────────────────────────────────────────────────────
/** Primary action — accent color */
export const btnPrimary =
  'inline-flex items-center gap-2 ' +
  'bg-[var(--color-accent)] text-white ' +
  'px-4 py-2 rounded-[var(--radius-md)] text-sm font-medium ' +
  'hover:bg-[var(--color-accent-hover)] active:scale-[0.96] ' +
  'transition-[transform,background-color] duration-150 ' +
  'shadow-[var(--shadow-xs)] select-none'

/** Secondary / outlined button */
export const btnSecondary =
  'inline-flex items-center gap-1.5 ' +
  'px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-medium ' +
  'text-[var(--color-text-muted)] bg-[var(--color-surface-raised)] ' +
  'border border-[var(--color-border)] ' +
  'hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)] ' +
  'active:scale-[0.96] ' +
  'transition-[transform,background-color,color,border-color] duration-150 select-none'

/** Destructive ghost button */
export const btnDanger =
  'inline-flex items-center gap-1.5 ' +
  'px-3 py-1.5 rounded-[var(--radius-md)] text-xs font-medium ' +
  'text-[var(--color-text-faint)] border border-transparent ' +
  'hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)] ' +
  'active:scale-[0.96] ' +
  'transition-[transform,background-color,color,border-color] duration-150 select-none'

// ── Filter pills ─────────────────────────────────────────────────────────────
export const pillActive =
  'px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium ' +
  'bg-[var(--color-accent)] text-white ' +
  'active:scale-[0.96] transition-[transform,background-color] duration-150 select-none'

export const pillInactive =
  'px-3.5 py-1.5 rounded-[var(--radius-md)] text-sm font-medium ' +
  'bg-[var(--color-surface-raised)] border border-[var(--color-border)] ' +
  'text-[var(--color-text-muted)] ' +
  'hover:bg-[var(--color-canvas)] hover:text-[var(--color-text)] ' +
  'active:scale-[0.96] transition-[transform,background-color,color,border-color] duration-150 select-none'

// ── Table container ──────────────────────────────────────────────────────────
export const tableWrapCls =
  'bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] ' +
  'border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]'

// ── Page section label ───────────────────────────────────────────────────────
export const sectionLabelCls =
  'text-[11px] font-medium text-[var(--color-text-faint)] uppercase tracking-wider font-ibm'

// ── Mobile-safe page padding ─────────────────────────────────────────────────
export const pagePadCls = 'p-4 md:p-6 space-y-4 md:space-y-6'

// ── Date range input ──────────────────────────────────────────────────────────
// Compact date picker used in toolbar filter rows (smaller than inputCls).
export const dateInputCls =
  'border border-[var(--color-border)] rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs ' +
  'bg-[var(--color-surface-raised)] text-[var(--color-text)] ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] w-30 ' +
  'transition-[border-color,box-shadow] duration-150'

// ── Input with leading icon (login form) ─────────────────────────────────────
// Same as inputCls but with pl-10 for a 15px icon absolutely positioned left.
export const inputIconCls =
  'w-full border border-[var(--color-border)] rounded-[var(--radius-md)] ' +
  'px-4 py-2.5 pl-10 text-[13px] ' +
  'bg-[var(--color-surface-raised)] text-[var(--color-text)] ' +
  'placeholder:text-[var(--color-text-faint)] ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'transition-[border-color,box-shadow] duration-150'

// ── Mobile card ──────────────────────────────────────────────────────────────
export const mobileCardCls =
  'bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] ' +
  'border border-[var(--color-border-soft)] p-4 shadow-[var(--shadow-sm)]'
