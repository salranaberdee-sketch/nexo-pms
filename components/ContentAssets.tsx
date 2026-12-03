'use client'

import { useState, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'

// ─── Types ─────────────────────────────────────────────────────────────────

export type ContentAsset = {
  id: number
  content_id: number
  asset_type: 'image' | 'video' | 'url' | 'file'
  /** 'work_order' = งานคำสั่ง (brief / ตัวอย่าง / spec) | 'deliverable' = ชิ้นงานที่ผลิตออกมา */
  category: 'work_order' | 'deliverable'
  label: string | null
  url: string
  storage_path: string | null
  file_size: number | null
  mime_type: string | null
  sort_order: number
  uploaded_by: string | null
  created_at: string
}

// ─── Helpers ────────────────────────────────────────────────────────────────

const BUCKET = 'content-assets'

function getAssetType(mime: string | null): ContentAsset['asset_type'] {
  if (!mime) return 'file'
  if (mime.startsWith('image/')) return 'image'
  if (mime.startsWith('video/')) return 'video'
  return 'file'
}

function formatSize(bytes: number | null) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getDomain(url: string) {
  try { return new URL(url).hostname.replace('www.', '') } catch { return '' }
}

// ─── Main component ─────────────────────────────────────────────────────────

export default function ContentAssets({
  contentId,
  assets,
  canWrite,
  canDelete,
  onAssetsChange,
}: {
  contentId: number
  assets: ContentAsset[]
  canWrite: boolean
  canDelete: boolean
  onAssetsChange: (assets: ContentAsset[]) => void
}) {
  const me = useProfile()
  const supabase = createClient()

  // Separate refs/state per category panel
  const workOrderFileRef  = useRef<HTMLInputElement>(null)
  const deliverableFileRef = useRef<HTMLInputElement>(null)

  const [uploading, setUploading]   = useState(false)
  const [uploadProgress, setUploadProgress] = useState<Record<string, number>>({})

  // URL form state — tracks which panel it belongs to
  const [showUrlForm, setShowUrlForm]     = useState<'work_order' | 'deliverable' | null>(null)
  const [urlInput, setUrlInput]           = useState('')
  const [urlLabel, setUrlLabel]           = useState('')
  const [addingUrl, setAddingUrl]         = useState(false)

  const [draggingPanel, setDraggingPanel] = useState<'work_order' | 'deliverable' | null>(null)
  const [editingId, setEditingId]         = useState<number | null>(null)
  const [editLabel, setEditLabel]         = useState('')
  const [lightboxUrl, setLightboxUrl]     = useState<string | null>(null)

  // ── Image compression (browser-native Canvas → WebP) ───────
  // Resizes images >1800px wide and converts to WebP at 85% quality.
  // Falls back to original file if browser doesn't support WebP output.

  async function compressImage(file: File): Promise<File> {
    if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
    const MAX_WIDTH = 1800
    const QUALITY   = 0.85

    return new Promise(resolve => {
      const img = new Image()
      const url = URL.createObjectURL(file)
      img.onload = () => {
        URL.revokeObjectURL(url)
        const scale = img.width > MAX_WIDTH ? MAX_WIDTH / img.width : 1
        const w = Math.round(img.width  * scale)
        const h = Math.round(img.height * scale)

        const canvas = document.createElement('canvas')
        canvas.width  = w
        canvas.height = h
        canvas.getContext('2d')!.drawImage(img, 0, 0, w, h)

        canvas.toBlob(
          blob => {
            if (!blob) { resolve(file); return }
            const name = file.name.replace(/\.[^.]+$/, '.webp')
            resolve(new File([blob], name, { type: 'image/webp' }))
          },
          'image/webp',
          QUALITY,
        )
      }
      img.onerror = () => { URL.revokeObjectURL(url); resolve(file) }
      img.src = url
    })
  }

  // ── Upload files ────────────────────────────────────────────

  async function uploadFiles(files: FileList | File[], category: ContentAsset['category']) {
    if (!canWrite || !files.length) return
    setUploading(true)
    const newAssets: ContentAsset[] = []

    for (const rawFile of Array.from(files)) {
      const file = await compressImage(rawFile)
      const ext = file.name.split('.').pop()
      const path = `${contentId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
      setUploadProgress(p => ({ ...p, [file.name]: 0 }))

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(path, file, { cacheControl: '3600', upsert: false })

      if (uploadErr) {
        showToast(`อัปโหลด ${file.name} ล้มเหลว: ${uploadErr.message}`, 'error')
        setUploadProgress(p => { const n = { ...p }; delete n[file.name]; return n })
        continue
      }

      const { data: urlData } = supabase.storage.from(BUCKET).getPublicUrl(path)
      const publicUrl = urlData.publicUrl

      const { data: row, error: insertErr } = await supabase
        .from('content_assets')
        .insert([{
          content_id:   contentId,
          asset_type:   getAssetType(file.type),
          category,
          label:        file.name,
          url:          publicUrl,
          storage_path: path,
          file_size:    file.size,
          mime_type:    file.type,
          sort_order:   assets.filter(a => a.category === category).length + newAssets.length,
          uploaded_by:  me.id,
        }])
        .select()
        .single()

      if (insertErr) {
        showToast(`บันทึก ${file.name} ล้มเหลว`, 'error')
      } else {
        newAssets.push(row as ContentAsset)
      }
      setUploadProgress(p => { const n = { ...p }; delete n[file.name]; return n })
    }

    setUploading(false)
    if (newAssets.length) {
      onAssetsChange([...assets, ...newAssets])
      showToast(`อัปโหลด ${newAssets.length} ไฟล์สำเร็จ`)
    }
  }

  // ── Add URL ─────────────────────────────────────────────────

  async function addUrl(category: ContentAsset['category']) {
    const url = urlInput.trim()
    if (!url) return
    setAddingUrl(true)
    const { data: row, error } = await supabase
      .from('content_assets')
      .insert([{
        content_id:  contentId,
        asset_type:  'url',
        category,
        label:       urlLabel.trim() || null,
        url,
        sort_order:  assets.filter(a => a.category === category).length,
        uploaded_by: me.id,
      }])
      .select()
      .single()
    setAddingUrl(false)
    if (error) { showToast(error.message, 'error'); return }
    onAssetsChange([...assets, row as ContentAsset])
    setUrlInput('')
    setUrlLabel('')
    setShowUrlForm(null)
    showToast('เพิ่มลิงก์แล้ว')
  }

  // ── Delete ──────────────────────────────────────────────────

  async function deleteAsset(asset: ContentAsset) {
    if (asset.storage_path) {
      await supabase.storage.from(BUCKET).remove([asset.storage_path])
    }
    const { error } = await supabase.from('content_assets').delete().eq('id', asset.id)
    if (error) { showToast(error.message, 'error'); return }
    onAssetsChange(assets.filter(a => a.id !== asset.id))
    showToast('ลบแล้ว')
  }

  // ── Update label ────────────────────────────────────────────

  async function saveLabel(assetId: number) {
    const { error } = await supabase
      .from('content_assets').update({ label: editLabel || null }).eq('id', assetId)
    if (error) { showToast(error.message, 'error'); return }
    onAssetsChange(assets.map(a => a.id === assetId ? { ...a, label: editLabel } : a))
    setEditingId(null)
  }

  // ── Drag and drop ───────────────────────────────────────────

  const makeDropHandler = useCallback(
    (category: ContentAsset['category']) => (e: React.DragEvent) => {
      e.preventDefault()
      setDraggingPanel(null)
      if (e.dataTransfer.files.length) uploadFiles(e.dataTransfer.files, category)
    },
    [assets],
  )

  // ── Shared edit props builder ────────────────────────────────

  function editProps(asset: ContentAsset) {
    return {
      editingId,
      editLabel,
      onEditStart: () => { setEditingId(asset.id); setEditLabel(asset.label || '') },
      onEditChange: setEditLabel,
      onEditSave:   () => saveLabel(asset.id),
      onEditCancel: () => setEditingId(null),
    }
  }

  // ── Render a category panel ──────────────────────────────────

  function CategoryPanel({
    category,
    title,
    icon,
    color,
    fileRef,
    description,
  }: {
    category: ContentAsset['category']
    title: string
    icon: string
    color: string
    fileRef: React.RefObject<HTMLInputElement | null>
    description: string
  }) {
    const panelAssets = assets.filter(a => a.category === category)
    const imageA  = panelAssets.filter(a => a.asset_type === 'image')
    const videoA  = panelAssets.filter(a => a.asset_type === 'video')
    const urlA    = panelAssets.filter(a => a.asset_type === 'url')
    const fileA   = panelAssets.filter(a => a.asset_type === 'file')
    const isDragging = draggingPanel === category
    const isUrlOpen  = showUrlForm === category
    const uploadingFiles = Object.keys(uploadProgress)

    return (
      <div className="space-y-3">
        {/* Panel header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-semibold uppercase tracking-wide ${color}`}>
              {icon} {title}
            </span>
            {panelAssets.length > 0 && (
              <span className="text-[11px] bg-[var(--color-surface)] text-[var(--color-text-muted)] px-2 py-0.5 rounded-full font-medium">
                {panelAssets.length} ไฟล์
              </span>
            )}
            {imageA.length > 0 && <TypeBadge icon="🖼" count={imageA.length} label="ภาพ" />}
            {videoA.length > 0 && <TypeBadge icon="🎬" count={videoA.length} label="วีดีโอ" />}
            {urlA.length  > 0 && <TypeBadge icon="🔗" count={urlA.length}  label="ลิงก์" />}
            {fileA.length > 0 && <TypeBadge icon="📄" count={fileA.length} label="ไฟล์" />}
          </div>
          {canWrite && (
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  setShowUrlForm(isUrlOpen ? null : category)
                  setUrlInput('')
                  setUrlLabel('')
                }}
                className="text-xs font-medium text-[var(--color-text-muted)] bg-[var(--color-surface)] hover:bg-[var(--color-border)] px-3 py-1.5 rounded-[var(--radius-md)] transition-colors"
              >
                🔗 เพิ่มลิงก์
              </button>
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="text-xs font-medium text-white bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] px-3 py-1.5 rounded-[var(--radius-md)] transition-colors disabled:opacity-40"
              >
                📎 อัปโหลด
              </button>
              <input
                ref={fileRef}
                type="file"
                multiple
                accept="image/*,video/*,.pdf,.doc,.docx,.pptx,.xls,.xlsx,.zip,.txt,.csv"
                className="hidden"
                onChange={e => e.target.files && uploadFiles(e.target.files, category)}
              />
            </div>
          )}
        </div>

        {/* URL form */}
        {isUrlOpen && (
          <div className="bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-md)] p-3 space-y-2">
            <div className="flex gap-2">
              <input
                autoFocus
                value={urlInput}
                onChange={e => setUrlInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addUrl(category)}
                placeholder="วาง URL: https://drive.google.com/ หรือ https://..."
                className="flex-1 border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
              />
              <input
                value={urlLabel}
                onChange={e => setUrlLabel(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addUrl(category)}
                placeholder="ชื่อ (ถ้ามี)"
                className="w-32 border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-accent-ring)]"
              />
              <button
                onClick={() => addUrl(category)}
                disabled={!urlInput.trim() || addingUrl}
                className="bg-[var(--color-accent)] text-white text-xs font-semibold px-4 py-2 rounded-[var(--radius-md)] hover:bg-[var(--color-accent-hover)] disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                {addingUrl ? '...' : '+ เพิ่ม'}
              </button>
              <button onClick={() => setShowUrlForm(null)} className="text-[var(--color-text-faint)] hover:text-[var(--color-text-muted)] px-2">✕</button>
            </div>
            <p className="text-[10px] text-[var(--color-text-faint)]">รองรับทุก URL — Google Drive, Facebook, YouTube, Figma, Notion ฯลฯ</p>
          </div>
        )}

        {/* Drop zone */}
        {canWrite && (
          <div
            onDragOver={e => { e.preventDefault(); setDraggingPanel(category) }}
            onDragLeave={() => setDraggingPanel(null)}
            onDrop={makeDropHandler(category)}
            onClick={() => fileRef.current?.click()}
            className={`border-2 border-dashed rounded-[var(--radius-md)] p-3 text-center cursor-pointer transition-all ${
              isDragging
                ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)]'
                : panelAssets.length === 0
                  ? 'border-[var(--color-border)] hover:border-[var(--color-accent)] hover:bg-[var(--color-canvas)]'
                  : 'border-[var(--color-border-soft)] hover:border-[var(--color-border)] hover:bg-[var(--color-canvas)]/50'
            }`}
          >
            <p className="text-xs text-[var(--color-text-faint)]">
              {isDragging
                ? '🎯 วางไฟล์ที่นี่...'
                : panelAssets.length === 0
                  ? `${icon} ${description}`
                  : '+ ลากไฟล์เพิ่มเติม'}
            </p>
            {uploading && uploadingFiles.length > 0 && (
              <p className="text-xs text-[var(--color-accent-text)] mt-1 animate-pulse">กำลังอัปโหลด {uploadingFiles[0]}...</p>
            )}
          </div>
        )}

        {/* Empty state for read-only */}
        {panelAssets.length === 0 && !canWrite && (
          <p className="text-xs text-[var(--color-text-faint)] py-1 text-center">ยังไม่มีไฟล์</p>
        )}

        {/* Image grid */}
        {imageA.length > 0 && (
          <div>
            <SectionLabel icon="🖼" label="รูปภาพ" count={imageA.length} />
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2 mt-2">
              {imageA.map(asset => (
                <ImageCard
                  key={asset.id}
                  asset={asset}
                  canDelete={canDelete}
                  canWrite={canWrite}
                  {...editProps(asset)}
                  onLightbox={() => setLightboxUrl(asset.url)}
                  onDelete={() => deleteAsset(asset)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Video list */}
        {videoA.length > 0 && (
          <div>
            <SectionLabel icon="🎬" label="วีดีโอ" count={videoA.length} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2">
              {videoA.map(asset => (
                <VideoCard
                  key={asset.id}
                  asset={asset}
                  canDelete={canDelete}
                  canWrite={canWrite}
                  {...editProps(asset)}
                  onDelete={() => deleteAsset(asset)}
                />
              ))}
            </div>
          </div>
        )}

        {/* URL + File list */}
        {(urlA.length > 0 || fileA.length > 0) && (
          <div>
            <SectionLabel icon="🔗" label="ลิงก์ & ไฟล์" count={urlA.length + fileA.length} />
            <div className="space-y-1 mt-2">
              {[...urlA, ...fileA].map(asset => (
                <LinkRow
                  key={asset.id}
                  asset={asset}
                  canDelete={canDelete}
                  canWrite={canWrite}
                  {...editProps(asset)}
                  onDelete={() => deleteAsset(asset)}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">

      {/* ══ งานคำสั่ง ══════════════════════════════════════════════ */}
      <div className="bg-[var(--color-warning-soft)]/60 border border-[var(--color-warning-soft)] rounded-[var(--radius-lg)] p-4">
        <CategoryPanel
          category="work_order"
          title="งานคำสั่ง"
          icon="📋"
          color="text-[var(--color-warning)]"
          fileRef={workOrderFileRef}
          description="ลากไฟล์ Brief, Ref, ตัวอย่าง หรือ Spec มาวาง"
        />
      </div>

      {/* ══ ชิ้นงาน ════════════════════════════════════════════════ */}
      <div className="bg-[var(--color-accent-soft)]/40 border border-[var(--color-accent-soft)] rounded-[var(--radius-lg)] p-4">
        <CategoryPanel
          category="deliverable"
          title="ชิ้นงาน"
          icon="✅"
          color="text-[var(--color-accent-text)]"
          fileRef={deliverableFileRef}
          description="ลากไฟล์ชิ้นงานที่ผลิตเสร็จแล้วมาวาง"
        />
      </div>

      {/* ── Lightbox ── */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[200] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <div className="relative max-w-5xl max-h-[90vh] w-full">
            <button
              onClick={() => setLightboxUrl(null)}
              className="absolute -top-10 right-0 text-white text-2xl font-bold hover:opacity-70"
            >✕</button>
            <img
              src={lightboxUrl}
              alt="preview"
              className="w-full h-full object-contain rounded-[var(--radius-md)]"
              onClick={e => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Sub-components ────────────────────────────────────────────────────────

function TypeBadge({ icon, count, label }: { icon: string; count: number; label: string }) {
  return (
    <span className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-0.5">
      {icon} <span className="font-medium">{count}</span> {label}
    </span>
  )
}

function SectionLabel({ icon, label, count }: { icon: string; label: string; count: number }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-sm">{icon}</span>
      <span className="text-[11px] font-semibold text-[var(--color-text-muted)] uppercase tracking-wide">{label}</span>
      <span className="text-[11px] text-[var(--color-text-faint)]">({count})</span>
    </div>
  )
}

type EditProps = {
  editingId: number | null
  editLabel: string
  onEditStart: () => void
  onEditChange: (v: string) => void
  onEditSave: () => void
  onEditCancel: () => void
}

function ImageCard({ asset, canDelete, canWrite, onLightbox, onDelete, editingId, editLabel, onEditStart, onEditChange, onEditSave, onEditCancel }: {
  asset: ContentAsset; canDelete: boolean; canWrite: boolean; onLightbox: () => void; onDelete: () => void
} & EditProps) {
  const [imgErr, setImgErr] = useState(false)
  const isEditing = editingId === asset.id

  return (
    <div className="group relative bg-[var(--color-surface)] rounded-[var(--radius-md)] overflow-hidden border border-[var(--color-border)]">
      <button onClick={onLightbox} className="block w-full">
        {!imgErr ? (
          <img
            src={asset.url}
            alt={asset.label || ''}
            onError={() => setImgErr(true)}
            className="w-full h-28 object-cover"
          />
        ) : (
          <div className="w-full h-28 flex flex-col items-center justify-center text-[var(--color-text-faint)] gap-1">
            <span className="text-2xl">🖼</span>
            <span className="text-[10px]">คลิกเปิด</span>
          </div>
        )}
      </button>
      <div className="px-2 py-1.5 bg-[var(--color-surface-raised)]">
        {isEditing ? (
          <InlineLabelEdit label={editLabel} onChange={onEditChange} onSave={onEditSave} onCancel={onEditCancel} />
        ) : (
          <button onClick={canWrite ? onEditStart : undefined}
            className={`text-[11px] text-[var(--color-text-muted)] truncate w-full text-left ${canWrite ? 'hover:text-[var(--color-accent-text)] cursor-pointer' : 'cursor-default'}`}
            title={asset.label || 'คลิกตั้งชื่อ'}>
            {asset.label || <span className="text-[var(--color-text-faint)] italic">ตั้งชื่อ...</span>}
          </button>
        )}
        {asset.file_size && (
          <p className="text-[10px] text-[var(--color-text-faint)]">{formatSize(asset.file_size)}</p>
        )}
      </div>
      {canDelete && (
        <button
          onClick={e => { e.stopPropagation(); onDelete() }}
          className="absolute top-1.5 right-1.5 w-6 h-6 bg-[var(--color-danger)] text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
          title="ลบ"
        >✕</button>
      )}
    </div>
  )
}

function VideoCard({ asset, canDelete, canWrite, onDelete, editingId, editLabel, onEditStart, onEditChange, onEditSave, onEditCancel }: {
  asset: ContentAsset; canDelete: boolean; canWrite: boolean; onDelete: () => void
} & EditProps) {
  const isEditing = editingId === asset.id

  return (
    <div className="group bg-[var(--color-text)] rounded-[var(--radius-md)] overflow-hidden border border-[var(--color-text)] relative">
      <video
        src={asset.url}
        controls
        className="w-full max-h-48 object-contain"
        preload="metadata"
      />
      <div className="px-3 py-2 flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {isEditing ? (
            <InlineLabelEdit label={editLabel} onChange={onEditChange} onSave={onEditSave} onCancel={onEditCancel} dark />
          ) : (
            <button onClick={canWrite ? onEditStart : undefined}
              className={`text-[11px] text-[var(--color-text-faint)] truncate w-full text-left ${canWrite ? 'hover:text-white cursor-pointer' : 'cursor-default'}`}>
              {asset.label || <span className="italic opacity-50">ตั้งชื่อ...</span>}
            </button>
          )}
          {asset.file_size && <p className="text-[10px] text-[var(--color-text-muted)]">{formatSize(asset.file_size)}</p>}
        </div>
        {canDelete && (
          <button onClick={onDelete}
            className="shrink-0 w-6 h-6 bg-[var(--color-danger)]/80 text-white rounded-full text-xs flex items-center justify-center hover:bg-[var(--color-danger)] transition-colors opacity-0 group-hover:opacity-100"
          >✕</button>
        )}
      </div>
    </div>
  )
}

function LinkRow({ asset, canDelete, canWrite, onDelete, editingId, editLabel, onEditStart, onEditChange, onEditSave, onEditCancel }: {
  asset: ContentAsset; canDelete: boolean; canWrite: boolean; onDelete: () => void
} & EditProps) {
  const isEditing = editingId === asset.id
  const domain = getDomain(asset.url)
  const favicon = domain ? `https://www.google.com/s2/favicons?domain=${domain}&sz=16` : ''
  const isFile = asset.asset_type === 'file'

  return (
    <div className="group flex items-center gap-2.5 bg-[var(--color-surface-raised)] border border-[var(--color-border)] rounded-[var(--radius-md)] px-3 py-2.5 hover:border-[var(--color-border)] transition-colors">
      <div className="shrink-0 w-6 h-6 flex items-center justify-center">
        {isFile
          ? <span className="text-sm">📄</span>
          : favicon
            ? <img src={favicon} alt="" className="w-4 h-4 rounded-sm" onError={e => (e.currentTarget.style.display = 'none')} />
            : <span className="text-sm">🔗</span>
        }
      </div>
      <div className="flex-1 min-w-0">
        {isEditing ? (
          <InlineLabelEdit label={editLabel} onChange={onEditChange} onSave={onEditSave} onCancel={onEditCancel} />
        ) : (
          <div className="flex items-center gap-1.5 min-w-0">
            <a href={asset.url} target="_blank" rel="noreferrer"
              className="text-xs text-[var(--color-accent-text)] hover:underline truncate font-medium"
              title={asset.url}
            >
              {asset.label || asset.url}
            </a>
            {asset.label && <span className="text-[10px] text-[var(--color-text-faint)] hidden sm:block shrink-0">{domain}</span>}
          </div>
        )}
        {asset.file_size && <p className="text-[10px] text-[var(--color-text-faint)]">{formatSize(asset.file_size)}</p>}
      </div>
      <div className="shrink-0 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        {canWrite && !isEditing && (
          <button onClick={onEditStart}
            className="text-[10px] text-[var(--color-text-faint)] hover:text-[var(--color-accent-text)] px-1.5 py-0.5 rounded hover:bg-[var(--color-accent-soft)] transition-colors"
            title="ตั้งชื่อ">✏️</button>
        )}
        {canDelete && (
          <button onClick={onDelete}
            className="text-[10px] text-[var(--color-text-faint)] hover:text-[var(--color-danger)] px-1.5 py-0.5 rounded hover:bg-[var(--color-danger-soft)] transition-colors"
            title="ลบ">✕</button>
        )}
      </div>
    </div>
  )
}

function InlineLabelEdit({ label, onChange, onSave, onCancel, dark }: {
  label: string; onChange: (v: string) => void; onSave: () => void; onCancel: () => void; dark?: boolean
}) {
  return (
    <div className="flex gap-1 items-center">
      <input
        autoFocus
        value={label}
        onChange={e => onChange(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') onSave(); if (e.key === 'Escape') onCancel() }}
        className={`flex-1 min-w-0 border rounded px-2 py-0.5 text-[11px] focus:outline-none ${
          dark ? 'bg-[var(--color-text)] border-[var(--color-text-muted)] text-white' : 'border-[var(--color-border)]'
        }`}
        placeholder="ชื่อไฟล์..."
      />
      <button onClick={onSave} className="text-[var(--color-success)] text-xs font-bold hover:text-[var(--color-success)]">✓</button>
      <button onClick={onCancel} className="text-[var(--color-text-faint)] text-xs hover:text-[var(--color-text-muted)]">✕</button>
    </div>
  )
}
