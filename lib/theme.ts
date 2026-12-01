/**
 * lib/theme.ts — Single source of truth for all colour themes.
 *
 * How it works:
 *   1. Admin picks a theme in /settings → saved to app_settings.theme_key
 *   2. AppSettingsProvider detects the change (via reload or Realtime)
 *   3. layout.tsx calls applyTheme(key) → injects CSS vars onto <html>
 *   4. Every component reads vars → updates immediately, no re-render needed
 *
 * Adding a new theme: add an entry to THEMES, done.
 */

export type ThemeVars = {
  // Accent (primary brand colour)
  accent:       string   // oklch or hex
  accentHover:  string
  accentSoft:   string   // tinted bg for active / selected
  accentText:   string   // text colour on white bg
  accentRing:   string   // focus ring (semi-transparent)

  // Canvas & surfaces
  canvas:         string
  surface:        string
  surfaceRaised:  string

  // Borders
  border:     string
  borderSoft: string

  // Text
  text:      string
  textMuted: string
  textFaint: string

  // Semantic (success/warning/info/danger stay fixed — only accent changes)
  success:     string
  successSoft: string
  warning:     string
  warningSoft: string
  info:        string
  infoSoft:    string
  danger:      string
  dangerSoft:  string
}

export type Theme = {
  key:   string
  label: string
  emoji: string
  vars:  ThemeVars
}

// ── Shared semantic palette (same across all themes) ──────────────────────────
const SEMANTIC: Pick<ThemeVars, 'success'|'successSoft'|'warning'|'warningSoft'|'info'|'infoSoft'|'danger'|'dangerSoft'> = {
  success:     'oklch(60% 0.14 160)',
  successSoft: 'oklch(96% 0.04 160)',
  warning:     'oklch(72% 0.15 60)',
  warningSoft: 'oklch(97% 0.04 60)',
  info:        'oklch(60% 0.14 240)',
  infoSoft:    'oklch(96% 0.04 240)',
  danger:      'oklch(58% 0.20 25)',
  dangerSoft:  'oklch(97% 0.05 25)',
}

// ── Shared warm neutral surfaces (same across all themes) ─────────────────────
const WARM_NEUTRAL = {
  canvas:        'oklch(97.5% 0.006 15)',
  surface:       'oklch(99.5% 0.003 15)',
  surfaceRaised: 'oklch(100% 0 0)',
  border:        'oklch(91% 0.008 15)',
  borderSoft:    'oklch(95% 0.005 15)',
  text:          'oklch(22% 0.012 260)',
  textMuted:     'oklch(55% 0.015 260)',
  textFaint:     'oklch(72% 0.010 260)',
}

// ── Cool neutral surfaces (for cool-hue accent themes) ────────────────────────
const COOL_NEUTRAL = {
  canvas:        'oklch(97.5% 0.006 240)',
  surface:       'oklch(99.5% 0.003 240)',
  surfaceRaised: 'oklch(100% 0 0)',
  border:        'oklch(91% 0.008 240)',
  borderSoft:    'oklch(95% 0.005 240)',
  text:          'oklch(22% 0.012 260)',
  textMuted:     'oklch(55% 0.015 260)',
  textFaint:     'oklch(72% 0.010 260)',
}

// ── Pure neutral surfaces ─────────────────────────────────────────────────────
const PURE_NEUTRAL = {
  canvas:        'oklch(97% 0 0)',
  surface:       'oklch(99% 0 0)',
  surfaceRaised: 'oklch(100% 0 0)',
  border:        'oklch(90% 0 0)',
  borderSoft:    'oklch(94% 0 0)',
  text:          'oklch(20% 0 0)',
  textMuted:     'oklch(50% 0 0)',
  textFaint:     'oklch(70% 0 0)',
}

// ─── Theme definitions ────────────────────────────────────────────────────────

export const THEMES: Theme[] = [
  {
    key: 'rose',
    label: 'Rose',
    emoji: '🌸',
    vars: {
      ...WARM_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(62% 0.18 10)',
      accentHover: 'oklch(58% 0.19 10)',
      accentSoft:  'oklch(96% 0.04 10)',
      accentText:  'oklch(52% 0.18 10)',
      accentRing:  'oklch(62% 0.18 10 / 0.3)',
    },
  },
  {
    key: 'violet',
    label: 'Violet',
    emoji: '💜',
    vars: {
      ...COOL_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(62% 0.22 290)',
      accentHover: 'oklch(57% 0.23 290)',
      accentSoft:  'oklch(96% 0.05 290)',
      accentText:  'oklch(52% 0.22 290)',
      accentRing:  'oklch(62% 0.22 290 / 0.3)',
    },
  },
  {
    key: 'indigo',
    label: 'Indigo',
    emoji: '🫐',
    vars: {
      ...COOL_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(58% 0.22 265)',
      accentHover: 'oklch(53% 0.23 265)',
      accentSoft:  'oklch(96% 0.05 265)',
      accentText:  'oklch(48% 0.22 265)',
      accentRing:  'oklch(58% 0.22 265 / 0.3)',
    },
  },
  {
    key: 'sky',
    label: 'Sky',
    emoji: '🩵',
    vars: {
      ...COOL_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(65% 0.18 220)',
      accentHover: 'oklch(60% 0.19 220)',
      accentSoft:  'oklch(96% 0.04 220)',
      accentText:  'oklch(52% 0.18 220)',
      accentRing:  'oklch(65% 0.18 220 / 0.3)',
    },
  },
  {
    key: 'teal',
    label: 'Teal',
    emoji: '🌿',
    vars: {
      ...COOL_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(62% 0.16 185)',
      accentHover: 'oklch(57% 0.17 185)',
      accentSoft:  'oklch(96% 0.04 185)',
      accentText:  'oklch(50% 0.16 185)',
      accentRing:  'oklch(62% 0.16 185 / 0.3)',
    },
  },
  {
    key: 'amber',
    label: 'Amber',
    emoji: '🍯',
    vars: {
      ...WARM_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(72% 0.17 65)',
      accentHover: 'oklch(67% 0.18 65)',
      accentSoft:  'oklch(97% 0.05 65)',
      accentText:  'oklch(55% 0.17 65)',
      accentRing:  'oklch(72% 0.17 65 / 0.3)',
    },
  },
  {
    key: 'coral',
    label: 'Coral',
    emoji: '🪸',
    vars: {
      ...WARM_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(65% 0.20 30)',
      accentHover: 'oklch(60% 0.21 30)',
      accentSoft:  'oklch(97% 0.05 30)',
      accentText:  'oklch(53% 0.20 30)',
      accentRing:  'oklch(65% 0.20 30 / 0.3)',
    },
  },
  {
    key: 'slate',
    label: 'Slate',
    emoji: '🩶',
    vars: {
      ...PURE_NEUTRAL, ...SEMANTIC,
      accent:      'oklch(45% 0.05 260)',
      accentHover: 'oklch(38% 0.05 260)',
      accentSoft:  'oklch(95% 0.02 260)',
      accentText:  'oklch(38% 0.05 260)',
      accentRing:  'oklch(45% 0.05 260 / 0.3)',
    },
  },
]

export const DEFAULT_THEME_KEY = 'rose'

export function getTheme(key: string): Theme {
  return THEMES.find(t => t.key === key) ?? THEMES[0]
}

// ── Inject theme vars onto <html> (runs client-side only) ─────────────────────
export function applyTheme(key: string): void {
  if (typeof document === 'undefined') return
  const theme = getTheme(key)
  const root  = document.documentElement

  const { vars } = theme
  root.style.setProperty('--color-accent',         vars.accent)
  root.style.setProperty('--color-accent-hover',   vars.accentHover)
  root.style.setProperty('--color-accent-soft',    vars.accentSoft)
  root.style.setProperty('--color-accent-text',    vars.accentText)
  root.style.setProperty('--color-accent-ring',    vars.accentRing)
  root.style.setProperty('--color-canvas',         vars.canvas)
  root.style.setProperty('--color-surface',        vars.surface)
  root.style.setProperty('--color-surface-raised', vars.surfaceRaised)
  root.style.setProperty('--color-border',         vars.border)
  root.style.setProperty('--color-border-soft',    vars.borderSoft)
  root.style.setProperty('--color-text',           vars.text)
  root.style.setProperty('--color-text-muted',     vars.textMuted)
  root.style.setProperty('--color-text-faint',     vars.textFaint)
  root.style.setProperty('--color-success',        vars.success)
  root.style.setProperty('--color-success-soft',   vars.successSoft)
  root.style.setProperty('--color-warning',        vars.warning)
  root.style.setProperty('--color-warning-soft',   vars.warningSoft)
  root.style.setProperty('--color-info',           vars.info)
  root.style.setProperty('--color-info-soft',      vars.infoSoft)
  root.style.setProperty('--color-danger',         vars.danger)
  root.style.setProperty('--color-danger-soft',    vars.dangerSoft)

  // Persist locally so the correct theme shows before the first DB fetch
  try { localStorage.setItem('nexo-theme', key) } catch {}
}

// ── Read the last-used theme from localStorage (for instant paint before DB) ──
export function getCachedThemeKey(): string {
  try { return localStorage.getItem('nexo-theme') ?? DEFAULT_THEME_KEY } catch {}
  return DEFAULT_THEME_KEY
}
