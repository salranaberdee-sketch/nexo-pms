/**
 * Shared UI class constants — single source of truth for all components.
 * Palette: warm off-white canvas + dusty rose accent (minimal-cute).
 * Motion: press scale (active:scale-[0.96]) on interactive elements.
 */

// ── Form inputs ─────────────────────────────────────────────────────────────
export const inputCls =
  'w-full border border-[var(--color-border)] rounded-xl px-3.5 py-2.5 text-sm ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'placeholder:text-[var(--color-text-faint)] bg-white ' +
  'transition-shadow duration-150'

export const selectCls =
  'w-full border border-[var(--color-border)] rounded-xl px-3.5 py-2.5 text-sm ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'bg-white transition-shadow duration-150'

export const textareaCls =
  'w-full border border-[var(--color-border)] rounded-xl px-3.5 py-2.5 text-sm ' +
  'focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] focus:border-[var(--color-accent)] ' +
  'placeholder:text-[var(--color-text-faint)] bg-white resize-none ' +
  'transition-shadow duration-150'

// ── Table ────────────────────────────────────────────────────────────────────
/** Default table header cell — quiet, not shouting */
export const thCls =
  'text-left px-4 py-3 text-[11px] font-medium text-[var(--color-text-faint)] whitespace-nowrap'

/** Right-aligned table header cell */
export const thRightCls =
  'text-right px-4 py-3 text-[11px] font-medium text-[var(--color-text-faint)] whitespace-nowrap'

/** Default table data cell */
export const tdCls = 'px-4 py-3'

/** Right-aligned table data cell */
export const tdRightCls = 'px-4 py-3 text-right tabular-nums'

// ── Summary / KPI cards ──────────────────────────────────────────────────────
export const cardCls =
  'bg-[var(--color-surface-raised)] rounded-2xl border border-[var(--color-border-soft)] p-5 ' +
  'shadow-[var(--shadow-sm)]'

// ── Buttons ──────────────────────────────────────────────────────────────────
/** Primary action — rose accent, press scale */
export const btnPrimary =
  'inline-flex items-center gap-2 ' +
  'bg-[var(--color-accent)] text-white px-4 py-2.5 rounded-xl text-sm font-medium ' +
  'hover:bg-[var(--color-accent-hover)] active:scale-[0.96] ' +
  'transition-[transform,background-color,box-shadow] duration-150 ' +
  'shadow-[var(--shadow-xs)] ' +
  'select-none'

/** Secondary / ghost button */
export const btnSecondary =
  'inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium ' +
  'text-[var(--color-text-muted)] bg-white border border-[var(--color-border)] ' +
  'hover:bg-[var(--color-canvas)] hover:border-[var(--color-border)] ' +
  'active:scale-[0.96] rounded-lg ' +
  'transition-[transform,background-color,border-color] duration-150 ' +
  'select-none'

/** Destructive ghost button */
export const btnDanger =
  'inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs font-medium ' +
  'text-[var(--color-text-faint)] border border-transparent ' +
  'hover:bg-[var(--color-danger-soft)] hover:text-[var(--color-danger)] hover:border-[var(--color-danger-soft)] ' +
  'active:scale-[0.96] rounded-lg ' +
  'transition-[transform,background-color,color,border-color] duration-150 ' +
  'select-none'

// ── Filter pill ──────────────────────────────────────────────────────────────
export const pillActive =
  'px-3.5 py-1.5 rounded-lg text-sm font-medium ' +
  'bg-[var(--color-accent)] text-white border border-[var(--color-accent)] ' +
  'active:scale-[0.96] transition-[transform,background-color] duration-150 ' +
  'select-none'

export const pillInactive =
  'px-3.5 py-1.5 rounded-lg text-sm font-medium ' +
  'bg-white border border-[var(--color-border)] text-[var(--color-text-muted)] ' +
  'hover:bg-[var(--color-canvas)] hover:border-[var(--color-border)] ' +
  'active:scale-[0.96] transition-[transform,background-color,border-color] duration-150 ' +
  'select-none'

// ── Table container ──────────────────────────────────────────────────────────
export const tableWrapCls =
  'bg-[var(--color-surface-raised)] rounded-2xl border border-[var(--color-border-soft)] ' +
  'overflow-hidden shadow-[var(--shadow-sm)]'

// ── Page section header ──────────────────────────────────────────────────────
export const sectionLabelCls =
  'text-[11px] font-medium text-[var(--color-text-faint)] uppercase tracking-wide'

// ── Mobile-safe page padding ──────────────────────────────────────────────────
export const pagePadCls = 'p-4 md:p-6 space-y-4 md:space-y-5'

// ── Mobile card ───────────────────────────────────────────────────────────────
export const mobileCardCls =
  'bg-[var(--color-surface-raised)] rounded-2xl border border-[var(--color-border-soft)] p-4 ' +
  'shadow-[var(--shadow-sm)]'
