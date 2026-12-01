'use client'

/**
 * useAppSettings — fetches app_settings from Supabase once per mount.
 * Returns a typed helper so components get strongly-typed values with fallbacks.
 *
 * Usage:
 *   const { getSetting, channels, productTypes, brands, loading } = useAppSettings()
 */

import { createContext, useContext, useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { parseCSV } from '@/lib/utils'
import { applyTheme, getCachedThemeKey, DEFAULT_THEME_KEY } from '@/lib/theme'

export type SettingsMap = Record<string, string>

// ─── Context (optional — for sharing across a subtree without prop drilling) ───
const AppSettingsContext = createContext<AppSettingsValue | null>(null)

export type AppSettingsValue = {
  settings: SettingsMap
  loading:  boolean
  reload:   () => Promise<void>
  // Convenience getters with fallback defaults
  companyName:     string
  companyTagline:  string
  companyLogo:     string   // URL from Supabase Storage, empty = use default letter mark
  channels:        string[]  // content_channels split by comma
  defaultChannel:  string
  objectives:      string[]  // content_objectives split by comma
  productTypes:    string[]  // product_types split by comma
  brands:          string[]  // brands split by comma
  fiscalYearStart: string    // "01" – "12"
  salesPeriodDays: number
  // service presets parsed from "name|price,name|price,..." format
  servicePresets:  { name: string; price: number }[]
  // theme
  themeKey: string
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAppSettings(): AppSettingsValue {
  const [settings, setSettings] = useState<SettingsMap>({})
  const [loading, setLoading]   = useState(true)

  const reload = useCallback(async () => {
    const supabase = createClient()
    const { data } = await supabase.from('app_settings').select('key, value')
    if (data) {
      const map: SettingsMap = {}
      for (const row of data) map[row.key] = row.value ?? ''
      setSettings(map)
      // Apply theme immediately when settings load
      const key = map.theme_key ?? DEFAULT_THEME_KEY
      applyTheme(key)
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    // Apply cached theme instantly before DB fetch (avoids flash)
    applyTheme(getCachedThemeKey())
    reload()
  }, [reload])

  // ── Realtime: re-apply theme when any other tab/user changes app_settings ──
  useEffect(() => {
    const supabase = createClient()
    const channel = supabase
      .channel('app_settings_theme')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_settings', filter: 'key=eq.theme_key' },
        (payload: { new: { key: string; value: string } }) => {
          const newKey = payload.new?.value ?? DEFAULT_THEME_KEY
          applyTheme(newKey)
          setSettings(prev => ({ ...prev, theme_key: newKey }))
        },
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const channelList = parseCSV(settings.content_channels)

  return {
    settings,
    loading,
    reload,
    companyName:     settings.company_name     ?? 'Nexo PMS',
    companyTagline:  settings.company_tagline   ?? 'Product Management System',
    companyLogo:     settings.company_logo      ?? '',
    channels:        channelList.length > 0
                       ? channelList
                       : ['Facebook', 'Line', 'TikTok', 'YouTube', 'Instagram', 'X', 'Website'],
    defaultChannel:  settings.default_channel   ?? 'Facebook',
    objectives:      parseCSV(settings.content_objectives),
    productTypes:    parseCSV(settings.product_types),
    brands:          parseCSV(settings.brands),
    fiscalYearStart: settings.fiscal_year_start ?? '01',
    salesPeriodDays: parseInt(settings.sales_period_days ?? '30', 10) || 30,
    servicePresets:  parseCSV(settings.service_presets).map(s => {
      const [name, price] = s.split('|')
      return { name: (name || s).trim(), price: parseFloat(price ?? '0') || 0 }
    }),
    themeKey: settings.theme_key ?? DEFAULT_THEME_KEY,
  }
}

// ─── Provider (use in layout to share one fetch across the whole subtree) ─────
export function AppSettingsProvider({ children }: { children: React.ReactNode }) {
  const value = useAppSettings()
  return <AppSettingsContext.Provider value={value}>{children}</AppSettingsContext.Provider>
}

// ─── Consumer ─────────────────────────────────────────────────────────────────
export function useSettings(): AppSettingsValue {
  const ctx = useContext(AppSettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside AppSettingsProvider')
  return ctx
}
