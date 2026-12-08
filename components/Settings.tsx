'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'
import { inputCls, btnPrimary, btnSecondary, tableWrapCls, pagePadCls } from '@/lib/cx'
import { usePwa } from '@/lib/use-pwa'
import { THEMES, applyTheme, DEFAULT_THEME_KEY } from '@/lib/theme'
import { useSettings } from '@/lib/app-settings'
import PageHeader from './PageHeader'
import { UserNotificationPreferences } from './UserNotificationPreferences'
import { PushNotificationSetup } from './PushNotificationSetup'

// ─────────────────────────────────────────────────────────────
//  CSS Variable Tokens (Design System v2.0)
// ─────────────────────────────────────────────────────────────
const V = {
  // Text colors
  text: 'var(--color-text)',
  textMuted: 'var(--color-text-muted)',
  textFaint: 'var(--color-text-faint)',
  // Surface colors
  canvas: 'var(--color-canvas)',
  surface: 'var(--color-surface)',
  surfaceRaised: 'var(--color-surface-raised)',
  // Border colors
  border: 'var(--color-border)',
  borderSoft: 'var(--color-border-soft)',
  // Accent colors
  accent: 'var(--color-accent)',
  accentSoft: 'var(--color-accent-soft)',
  accentText: 'var(--color-accent-text)',
  accentHover: 'var(--color-accent-hover)',
  // Semantic colors
  success: 'var(--color-success)',
  successSoft: 'var(--color-success-soft)',
  warning: 'var(--color-warning)',
  warningSoft: 'var(--color-warning-soft)',
  danger: 'var(--color-danger)',
  dangerSoft: 'var(--color-danger-soft)',
  info: 'var(--color-info)',
  infoSoft: 'var(--color-info-soft)',
  // Border radius
  radiusSm: 'var(--radius-sm)',
  radiusMd: 'var(--radius-md)',
  radiusLg: 'var(--radius-lg)',
  // Shadows
  shadowSm: 'var(--shadow-sm)',
  shadowMd: 'var(--shadow-md)',
} as const

type Setting = { key: string; value: string; description: string; updated_at: string }
type SettingsMap = Record<string, string>

// ─── Icons ────────────────────────────────────────────────────────────────────

function IconBuilding() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" /><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  )
}

// ─── Logo Upload Section ──────────────────────────────────────────────────────

function IconImage() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  )
}

function LogoUploadSection({ currentLogoUrl, onLogoChange }: {
  currentLogoUrl: string
  onLogoChange: (url: string) => Promise<void>
}) {
  const supabase = createClient()
  const fileRef  = useRef<HTMLInputElement>(null)
  const [preview,   setPreview]   = useState(currentLogoUrl)
  const [uploading, setUploading] = useState(false)
  const [removing,  setRemoving]  = useState(false)

  useEffect(() => { setPreview(currentLogoUrl) }, [currentLogoUrl])

  // Resize raster images to max 256×256 before upload (SVG skipped — vector scales natively)
  async function resizeImage(file: File, maxPx = 256): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image()
      const url = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(url)
        const scale = Math.min(1, maxPx / Math.max(img.naturalWidth, img.naturalHeight))
        const w = Math.round(img.naturalWidth  * scale)
        const h = Math.round(img.naturalHeight * scale)
        const canvas = document.createElement('canvas')
        canvas.width  = w
        canvas.height = h
        const ctx = canvas.getContext('2d')!
        ctx.drawImage(img, 0, 0, w, h)
        canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('toBlob failed')), 'image/webp', 0.85)
      }
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image load failed')) }
      img.src = url
    })
  }

  async function handleFile(file: File) {
    if (!file.type.startsWith('image/')) {
      showToast('กรุณาเลือกไฟล์ภาพ (PNG, JPG, SVG)', 'error')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      showToast('ไฟล์ต้องไม่เกิน 5 MB', 'error')
      return
    }
    setUploading(true)

    // SVG: upload as-is; raster: resize to max 256×256
    let uploadBlob: Blob = file
    let uploadMime = file.type
    let ext = file.name.split('.').pop()?.toLowerCase() ?? 'png'

    if (file.type !== 'image/svg+xml') {
      try {
        uploadBlob = await resizeImage(file)
        uploadMime = 'image/webp'
        ext = 'webp'
      } catch {
        showToast('ไม่สามารถ resize รูปได้ กรุณาลองใหม่', 'error')
        setUploading(false)
        return
      }
    }

    const path = `company-logo/logo.${ext}`
    // Remove old file first (ignore error if not exist)
    await supabase.storage.from('avatars').remove([`company-logo/logo.png`, `company-logo/logo.jpg`, `company-logo/logo.jpeg`, `company-logo/logo.webp`, `company-logo/logo.svg`])

    const { error: uploadError } = await supabase.storage
      .from('avatars')
      .upload(path, uploadBlob, { upsert: true, contentType: uploadMime })

    if (uploadError) {
      showToast(uploadError.message, 'error')
      setUploading(false)
      return
    }

    const { data } = supabase.storage.from('avatars').getPublicUrl(path)
    // Add cache-busting so browsers reload the new image
    const url = `${data.publicUrl}?t=${Date.now()}`
    setPreview(url)
    await onLogoChange(url)
    setUploading(false)
    showToast('อัปโหลดโลโก้สำเร็จ')
  }

  async function handleRemove() {
    setRemoving(true)
    await onLogoChange('')
    setPreview('')
    setRemoving(false)
    showToast('ลบโลโก้แล้ว — ระบบจะแสดงตัวอักษรแทน')
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) void handleFile(file)
  }

  return (
    <FieldRow
      label="โลโก้บริษัท"
      description="PNG, JPG หรือ SVG — ระบบ resize อัตโนมัติเป็น 256×256px ก่อนอัปโหลด ไม่เกิน 5 MB"
    >
      <div className="flex items-start gap-4 flex-wrap">
        {/* Preview */}
        <div
          className="size-14 rounded-[var(--radius-md)] border-2 border-dashed border-[var(--color-border)] flex items-center justify-center shrink-0 overflow-hidden bg-[var(--color-canvas)] transition-colors duration-150"
          style={{ borderColor: preview ? 'var(--color-accent)' : undefined }}
        >
          {preview ? (
            <img src={preview} alt="logo" className="w-full h-full object-contain" />
          ) : (
            <span className="text-xl font-bold text-[var(--color-accent)] font-ibm select-none">N</span>
          )}
        </div>

        {/* Drop zone + actions */}
        <div className="flex-1 min-w-[180px]">
          <div
            onDrop={onDrop}
            onDragOver={e => e.preventDefault()}
            onClick={() => fileRef.current?.click()}
            className="cursor-pointer border border-dashed border-[var(--color-border)] rounded-[var(--radius-md)] px-4 py-3 text-center hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)] transition-[border-color,background-color] duration-150 mb-2"
          >
            <p className="text-xs font-medium text-[var(--color-text-muted)]">
              {uploading ? 'กำลังอัปโหลด…' : 'คลิกเพื่อเลือกไฟล์ หรือลากมาวาง'}
            </p>
            <p className="text-[11px] text-[var(--color-text-faint)] mt-0.5">PNG · JPG · SVG · resize อัตโนมัติ · max 5 MB</p>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={e => { const f = e.target.files?.[0]; if (f) void handleFile(f) }}
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={uploading}
              className={`${btnPrimary} py-1.5 text-xs disabled:opacity-60`}
            >
              {uploading ? 'อัปโหลด…' : 'เลือกรูป'}
            </button>
            {preview && (
              <button
                type="button"
                onClick={handleRemove}
                disabled={removing}
                className={`${btnSecondary} py-1.5 text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-60`}
              >
                {removing ? 'ลบ…' : 'ลบโลโก้'}
              </button>
            )}
          </div>
        </div>
      </div>
    </FieldRow>
  )
}
function IconCalendar() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  )
}
function IconSave() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
      <polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" />
    </svg>
  )
}

// ─── Section wrapper ──────────────────────────────────────────────────────────

function Section({ icon, title, description, children }: {
  icon: React.ReactNode; title: string; description?: string; children: React.ReactNode
}) {
  return (
    <div className={tableWrapCls}>
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center gap-3">
        <div className="w-8 h-8 rounded-[var(--radius-md)] bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] flex items-center justify-center shrink-0">
          {icon}
        </div>
        <div>
          <h2 className="text-sm font-semibold text-[var(--color-text)]">{title}</h2>
          {description && <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{description}</p>}
        </div>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

// ─── Field row ────────────────────────────────────────────────────────────────

function FieldRow({ label, description, children }: {
  label: string; description?: string | React.ReactNode; children: React.ReactNode
}) {
  return (
    <div className="flex flex-col md:flex-row md:gap-6 py-4 border-b border-[var(--color-border-soft)] last:border-0 items-start gap-2">
      <div className="md:w-48 md:shrink-0 w-full">
        <p className="text-sm font-medium text-[var(--color-text)]">{label}</p>
        {description && <p className="text-xs text-[var(--color-text-faint)] mt-0.5 leading-relaxed">{description}</p>}
      </div>
      <div className="flex-1 w-full">{children}</div>
    </div>
  )
}

// ─── PWA Install Section ──────────────────────────────────────────────────────

function IconSmartphone() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="5" y="2" width="14" height="20" rx="2" ry="2"/>
      <line x1="12" y1="18" x2="12.01" y2="18"/>
    </svg>
  )
}

function IconPalette() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
      <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
      <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>
      <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
    </svg>
  )
}

// ─── Theme Section ────────────────────────────────────────────────────────────

function ThemeSection({ currentKey, onSave }: { currentKey: string; onSave: (key: string) => Promise<void> }) {
  const [selected, setSelected] = useState(currentKey)
  const [saving, setSaving] = useState(false)

  // Sync when parent changes (e.g. after DB reload)
  useEffect(() => { setSelected(currentKey) }, [currentKey])

  async function handleSave() {
    if (selected === currentKey) return
    setSaving(true)
    await onSave(selected)
    setSaving(false)
  }

  const isDirty = selected !== currentKey

  return (
    <Section
      icon={<IconPalette />}
      title="ธีมสี"
      description="เปลี่ยนสีหลักทั้งระบบ — มีผลกับทุกคนทันที"
    >
      {/* Swatches grid */}
      <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 mb-4">
        {THEMES.map(theme => {
          const isActive = selected === theme.key
          return (
            <button
              key={theme.key}
              type="button"
              onClick={() => {
                setSelected(theme.key)
                // Preview instantly — will revert if user discards
                applyTheme(theme.key)
              }}
              className={`group flex flex-col items-center gap-1.5 p-2 rounded-[var(--radius-md)] border-2 transition-all duration-150
                active:scale-[0.94]
                ${isActive
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] shadow-[var(--shadow-sm)]'
                  : 'border-[var(--color-border-soft)] hover:border-[var(--color-border)] bg-[var(--color-surface-raised)]'
                }`}
              title={theme.label}
            >
              {/* Colour dot */}
              <span
                className="size-7 rounded-full shadow-[var(--shadow-xs)]"
                style={{ background: theme.vars.accent }}
              />
              <span className={`text-[10px] font-medium leading-none ${isActive ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-text-faint)]'}`}>
                {theme.emoji}
              </span>
              <span className={`text-[10px] leading-none ${isActive ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-text-faint)]'}`}>
                {theme.label}
              </span>
            </button>
          )
        })}
      </div>

      {/* Preview strip */}
      <div className="flex items-center gap-2 p-3 rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-canvas)] mb-4">
        <div className="size-6 rounded-[var(--radius-md)] flex items-center justify-center shrink-0 bg-[var(--color-accent)] overflow-hidden shadow-[0_2px_6px_var(--color-accent-ring)]">
          <span className="text-white text-[10px] font-semibold select-none">N</span>
        </div>
        <span className="text-xs font-medium text-[var(--color-text)]">ตัวอย่างสีหลัก</span>
        <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]">
          Active
        </span>
        <button className="text-xs font-medium px-3 py-1.5 rounded-[var(--radius-md)] bg-[var(--color-accent)] text-white active:scale-[0.96] transition-transform duration-150">
          ปุ่มหลัก
        </button>
      </div>

      {/* Save button */}
      {isDirty && (
        <div className="flex items-center gap-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className={btnPrimary + ' ' + (saving ? 'opacity-60' : '')}
          >
            {saving ? 'กำลังบันทึก...' : 'บันทึกธีมนี้'}
          </button>
          <button
            onClick={() => { setSelected(currentKey); applyTheme(currentKey) }}
            className={btnSecondary}
          >
            ยกเลิก
          </button>
          <span className="text-xs text-[var(--color-text-faint)]">มีผลกับทุกคนในระบบทันที</span>
        </div>
      )}
    </Section>
  )
}

function InstallSection() {
  const {
    isInstalled,
    platform,
    canInstall,
    updateReady,
    promptInstall,
    applyUpdate,
    dismissUpdate,
    openInExternalBrowser,
  } = usePwa()

  const [installing, setInstalling] = useState(false)

  const PLATFORM_LABEL: Record<string, string> = {
    ios: 'iOS (Safari)',
    android: 'Android (Chrome)',
    desktop: 'Desktop (Chrome / Edge)',
    line: 'LINE Browser',
    unknown: 'Browser ทั่วไป',
  }

  async function handleInstall() {
    setInstalling(true)
    const result = await promptInstall()
    setInstalling(false)
    if (result === 'accepted') showToast('ติดตั้งแอปสำเร็จ 🎉')
    else if (result === 'dismissed') showToast('ยกเลิกการติดตั้ง', 'error')
  }

  return (
    <Section
      icon={<IconSmartphone />}
      title="ติดตั้งแอป (PWA)"
      description="เข้าใช้งาน Nexo PMS เหมือน native app — ไม่ต้องผ่าน browser"
    >
      {/* Status row */}
      <FieldRow
        label="สถานะการติดตั้ง"
        description={`กำลังใช้งานบน: ${PLATFORM_LABEL[platform] ?? platform}`}
      >
        <div className="flex items-center gap-2">
          {isInstalled ? (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--color-success)] bg-[var(--color-success-soft)] border border-[var(--color-success-soft)] px-3 py-1.5 rounded-full font-medium">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              ติดตั้งแล้ว
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-sm text-[var(--color-warning)] bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] px-3 py-1.5 rounded-full font-medium">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              ยังไม่ได้ติดตั้ง
            </span>
          )}
        </div>
      </FieldRow>

      {/* Install action — only when NOT installed */}
      {!isInstalled && (
        <FieldRow
          label="วิธีติดตั้ง"
          description="เลือกวิธีที่เหมาะกับ device ของคุณ"
        >
          <div className="space-y-3">

            {/* LINE IAB — #06C755 is LINE's official brand green, not a system design token */}
            {platform === 'line' && (
              <div className="rounded-[var(--radius-md)] border border-[#06C755]/30 bg-[#06C755]/5 p-4 space-y-2">
                <p className="text-sm font-medium text-[var(--color-text)]">🟢 เปิดใน Browser ก่อน</p>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  LINE browser ไม่รองรับการติดตั้ง PWA — กดปุ่มด้านล่างเพื่อเปิดหน้านี้ใน Safari หรือ Chrome แล้วติดตั้งจากที่นั่น
                </p>
                <button
                  onClick={openInExternalBrowser}
                  className="flex items-center gap-1.5 text-xs font-semibold bg-[#06C755] hover:bg-[#05b34b] text-white px-3 py-2 rounded-[var(--radius-md)] transition-colors"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>
                    <polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>
                  </svg>
                  เปิดใน Browser
                </button>
              </div>
            )}

            {/* iOS */}
            {platform === 'ios' && (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-info-soft)] bg-[var(--color-info-soft)] p-4 space-y-2">
                <p className="text-sm font-medium text-[var(--color-text)]">📱 วิธีติดตั้งบน iPhone / iPad</p>
                <ol className="text-xs text-[var(--color-text-muted)] space-y-1.5 pl-4 list-decimal leading-relaxed">
                  <li>กดปุ่ม <strong>แชร์</strong> (□↑) ที่ toolbar ด้านล่างของ Safari</li>
                  <li>เลื่อนหาแล้วกด <strong>"เพิ่มบนหน้าจอโฮม"</strong></li>
                  <li>กด <strong>เพิ่ม</strong> มุมขวาบน</li>
                </ol>
                <p className="text-xs text-[var(--color-text-faint)]">แอปจะปรากฏบน Home Screen เหมือน app ปกติ</p>
              </div>
            )}

            {/* Android / Desktop — native prompt */}
            {(platform === 'android' || platform === 'desktop') && canInstall && (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-accent-soft)] bg-[var(--color-accent-soft)] p-4 space-y-2">
                <p className="text-sm font-medium text-[var(--color-text)]">
                  {platform === 'desktop' ? '💻 ติดตั้งบน Desktop' : '📱 ติดตั้งบน Android'}
                </p>
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  {platform === 'desktop'
                    ? 'ติดตั้งเป็น Desktop App — เปิดได้จาก Start Menu / Dock โดยไม่ต้องเปิด browser'
                    : 'ติดตั้งบน Home Screen เหมือน app ปกติ ใช้งานได้ offline บางส่วน'}
                </p>
                <button
                  onClick={handleInstall}
                  disabled={installing}
                  className={`flex items-center gap-1.5 text-xs font-semibold bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white px-3 py-2 rounded-[var(--radius-md)] transition-colors ${installing ? 'opacity-60 cursor-not-allowed' : ''}`}
                >
                  {installing ? (
                    <>
                      <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" opacity=".3"/>
                        <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
                      </svg>
                      กำลังติดตั้ง…
                    </>
                  ) : (
                    <>
                      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                        <polyline points="7 10 12 15 17 10"/>
                        <line x1="12" y1="15" x2="12" y2="3"/>
                      </svg>
                      ติดตั้งเลย
                    </>
                  )}
                </button>
              </div>
            )}

            {/* Fallback: browser doesn't support install prompt yet */}
            {(platform === 'android' || platform === 'desktop') && !canInstall && (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-canvas)] p-4">
                <p className="text-xs text-[var(--color-text-muted)] leading-relaxed">
                  Browser ยังไม่แสดง prompt ติดตั้ง — ลองกดเมนู <strong>⋮</strong> ใน Chrome แล้วเลือก <strong>"Add to Home screen"</strong> หรือ <strong>"Install app"</strong>
                </p>
              </div>
            )}

          </div>
        </FieldRow>
      )}

      {/* Already installed — show update status */}
      {isInstalled && (
        <FieldRow label="เวอร์ชัน" description="ตรวจสอบ / อัปเดตแอป">
          {updateReady ? (
            <div className="flex items-center gap-3 bg-[var(--color-accent-soft)] border border-[var(--color-accent-soft)] rounded-[var(--radius-md)] px-4 py-3">
              <span className="text-sm text-[var(--color-accent-text)] font-medium flex-1">
                🔄 มีเวอร์ชันใหม่พร้อมติดตั้ง
              </span>
              <button
                onClick={applyUpdate}
                className="text-xs font-semibold bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] text-white px-3 py-1.5 rounded-[var(--radius-md)] transition-colors"
              >
                อัปเดตเลย
              </button>
              <button
                onClick={dismissUpdate}
                className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text)] transition-colors"
              >
                ทีหลัง
              </button>
            </div>
          ) : (
            <span className="text-sm text-[var(--color-text-muted)]">ใช้เวอร์ชันล่าสุดแล้ว ✓</span>
          )}
        </FieldRow>
      )}
    </Section>
  )
}



export default function Settings() {
  const me = useProfile()
  const supabase = createClient()
  const { reload: reloadAppSettings } = useSettings()

  const [settings, setSettings]   = useState<SettingsMap>({})
  const [draft, setDraft]         = useState<SettingsMap>({})
  const [loading, setLoading]     = useState(true)
  const [saving, setSaving]       = useState(false)
  const [loadError, setLoadError] = useState('')
  const [dirtyKeys, setDirtyKeys] = useState<Set<string>>(new Set())

  const load = useCallback(async () => {
    setLoadError('')
    const { data, error } = await supabase.from('app_settings').select('key, value, description, updated_at')
    if (error) { setLoadError(error.message); setLoading(false); return }
    const map: SettingsMap = {}
    for (const row of (data as Setting[])) map[row.key] = row.value ?? ''
    setSettings(map)
    setDraft(map)
    setDirtyKeys(new Set())
    setLoading(false)
  }, [supabase])

  useEffect(() => { load() }, [load])

  function set(key: string, value: string) {
    setDraft(prev => ({ ...prev, [key]: value }))
    setDirtyKeys(prev => new Set(prev).add(key))
  }

  async function saveTheme(key: string) {
    if (!me) return
    const { error } = await supabase
      .from('app_settings')
      .upsert({ key: 'theme_key', value: key, updated_by: me.id }, { onConflict: 'key' })
    if (error) { showToast(error.message, 'error'); return }
    setSettings(prev => ({ ...prev, theme_key: key }))
    setDraft(prev => ({ ...prev, theme_key: key }))
    applyTheme(key)
    showToast('บันทึกธีมแล้ว — มีผลกับทุกคนทันที')
  }

  async function saveLogo(url: string) {
    if (!me) return
    const { error } = await supabase
      .from('app_settings')
      .upsert({ key: 'company_logo', value: url, updated_by: me.id }, { onConflict: 'key' })
    if (error) { showToast(error.message, 'error'); throw error }
    setSettings(prev => ({ ...prev, company_logo: url }))
    setDraft(prev => ({ ...prev, company_logo: url }))
    // Reload app-settings context so Sidebar + login page update immediately
    await reloadAppSettings()
  }  async function saveAll() {
    if (dirtyKeys.size === 0) return
    setSaving(true)
    const results = await Promise.all(
      Array.from(dirtyKeys).map(key =>
        supabase.from('app_settings').upsert({ key, value: draft[key] ?? '', updated_by: me.id }, { onConflict: 'key' }),
      ),
    )
    const errors = results.map(r => r.error).filter(Boolean)
    setSaving(false)
    if (errors.length > 0) { showToast(errors[0]!.message, 'error'); return }
    setSettings({ ...draft })
    setDirtyKeys(new Set())
    showToast('บันทึกการตั้งค่าแล้ว')
  }

  function discard() {
    setDraft({ ...settings })
    setDirtyKeys(new Set())
  }

  const isDirty = dirtyKeys.size > 0
  const val = (k: string) => draft[k] ?? ''

  const MONTHS = [
    { v: '01', label: 'มกราคม' }, { v: '02', label: 'กุมภาพันธ์' },
    { v: '03', label: 'มีนาคม' },  { v: '04', label: 'เมษายน' },
    { v: '05', label: 'พฤษภาคม' }, { v: '06', label: 'มิถุนายน' },
    { v: '07', label: 'กรกฎาคม' }, { v: '08', label: 'สิงหาคม' },
    { v: '09', label: 'กันยายน' }, { v: '10', label: 'ตุลาคม' },
    { v: '11', label: 'พฤศจิกายน' }, { v: '12', label: 'ธันวาคม' },
  ]

  return (
    <div className={`${pagePadCls} max-w-3xl`}>

      {/* Header */}
      <PageHeader
        eyebrow="จัดการ"
        title="ตั้งค่าระบบ"
        action={isDirty ? (
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] rounded-[var(--radius-lg)] px-4 py-2.5 shadow-[var(--shadow-sm)]">
            <span className="text-xs text-[var(--color-warning)] font-medium">มีการเปลี่ยนแปลงที่ยังไม่บันทึก</span>
            <button onClick={discard}
              className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-2.5 py-1.5 rounded-[var(--radius-sm)] hover:bg-[var(--color-surface)] transition-colors">
              ยกเลิก
            </button>
            <button onClick={saveAll} disabled={saving} className={btnPrimary + ' py-1.5'}>
              <IconSave />
              {saving ? 'กำลังบันทึก...' : 'บันทึก'}
            </button>
          </div>
        ) : undefined}
      />

      {loadError && (
        <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
          <span className="flex-1">โหลดการตั้งค่าไม่สำเร็จ: {loadError}</span>
          <button onClick={load} className="text-[var(--color-danger)] underline underline-offset-2 hover:no-underline shrink-0">ลองใหม่</button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className={tableWrapCls}>
              <div className="h-14 bg-[var(--color-canvas)] border-b border-[var(--color-border-soft)] animate-pulse" />
              <div className="p-5 space-y-4">
                {[...Array(3)].map((_, j) => <div key={j} className="h-10 bg-[var(--color-surface)] rounded-[var(--radius-md)] animate-pulse" />)}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && (
        <div className="space-y-5">

          {/* ── ข้อมูลบริษัท ─────────────────────────────────────── */}
          <Section icon={<IconBuilding />} title="ข้อมูลบริษัท / ทีม" description="ชื่อที่แสดงใน Sidebar">
            <LogoUploadSection
              currentLogoUrl={settings.company_logo ?? ''}
              onLogoChange={saveLogo}
            />
            <FieldRow label="ชื่อบริษัท / ทีม" description="แสดงใน Sidebar แทน 'Nexo PMS'">
              <input value={val('company_name')} onChange={e => set('company_name', e.target.value)}
                placeholder="เช่น Nexo Team" className={inputCls} />
            </FieldRow>
            <FieldRow label="คำอธิบายสั้น" description="tagline ใต้ชื่อบริษัทใน Sidebar">
              <input value={val('company_tagline')} onChange={e => set('company_tagline', e.target.value)}
                placeholder="เช่น Marketing & Product Team" className={inputCls} />
            </FieldRow>
          </Section>

          {/* ── ปีงบ / รอบขาย ────────────────────────────────────── */}
          <Section icon={<IconCalendar />} title="ปีงบประมาณ / รอบขาย" description="ใช้กำหนดรอบ KPI และการคำนวณ">
            <FieldRow label="เดือนเริ่มต้นปีงบ" description="เดือนแรกของปีงบประมาณ">
              <select value={val('fiscal_year_start')} onChange={e => set('fiscal_year_start', e.target.value)}
                className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)]">
                {MONTHS.map(m => <option key={m.v} value={m.v}>{m.label}</option>)}
              </select>
            </FieldRow>
            <FieldRow label="จำนวนวันต่อรอบขาย" description="ค่า default ตอนสร้าง sales period">
              <div className="flex items-center gap-2">
                <input type="number" min="1" max="365" value={val('sales_period_days')}
                  onChange={e => set('sales_period_days', e.target.value)}
                  className="w-28 border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)]" />
                <span className="text-sm text-[var(--color-text-muted)]">วัน</span>
              </div>
            </FieldRow>
            <FieldRow label="Timezone" description="สำหรับแสดงเวลา (display only)">
              <select value={val('timezone')} onChange={e => set('timezone', e.target.value)}
                className="border border-[var(--color-border)] rounded-[var(--radius-md)] px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)] bg-[var(--color-surface-raised)]">
                <option value="Asia/Bangkok">Asia/Bangkok (UTC+7)</option>
                <option value="Asia/Singapore">Asia/Singapore (UTC+8)</option>
                <option value="UTC">UTC</option>
              </select>
            </FieldRow>
          </Section>

          {/* ── ธีมสี ─────────────────────────────────────────── */}
          <ThemeSection
            currentKey={settings.theme_key ?? DEFAULT_THEME_KEY}
            onSave={saveTheme}
          />

          {/* ── ติดตั้งแอป ───────────────────────────────────── */}
          {/* ── Notification Preferences ─────────────────────────────────────── */}
          <div className="space-y-4">
            <UserNotificationPreferences />
            <PushNotificationSetup />
          </div>

          {/* ── Install Section ─────────────────────────────────────── */}
          <InstallSection />

        </div>
      )}

      {/* Sticky save bar */}
      {isDirty && !loading && (
        <div className="sticky bottom-6 flex justify-end">
          <div className="flex items-center gap-2 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-lg)] px-4 py-2.5 shadow-lg">
            <button onClick={discard} className={btnSecondary}>ยกเลิก</button>
            <button onClick={saveAll} disabled={saving} className={btnPrimary}>
              <IconSave />
              {saving ? 'กำลังบันทึก...' : 'บันทึกการตั้งค่า'}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
