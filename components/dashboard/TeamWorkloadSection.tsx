'use client'

import Link from 'next/link'
import { useState } from 'react'
import { contentStatusStyle, productStatusStyle } from '@/lib/status-styles'
import { SOON_DAYS } from '@/lib/utils'

interface TeamMember {
  id: string
  name: string
  role: string
  contents: any[]
  ads: any[]
  products: any[]
  totalTasks: number
  overdueCount: number
  soonCount: number
  doneCount: number
  activeCount: number
  overdueContents: any[]
  soonContents: any[]
  activeContents: any[]
  doneContents: any[]
}

interface TeamWorkloadSectionProps {
  teamWorkload: TeamMember[]
  TODAY: string
  TODAY_MS: number
}

export function TeamWorkloadSection({ teamWorkload, TODAY, TODAY_MS }: TeamWorkloadSectionProps) {
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null)

  if (teamWorkload.length === 0) {
    return (
      <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
        <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ทีม</p>
            <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">ภาระงาน</h2>
          </div>
          <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">0 คน</span>
        </div>
        <div className="px-5 py-10 text-center space-y-1">
          <p className="text-sm font-medium text-[var(--color-text-muted)]">ยังไม่มีการมอบหมายงาน</p>
          <p className="text-xs text-[var(--color-text-faint)]">มอบหมายงานได้ที่หน้า Content และ Ads</p>
        </div>
      </div>
    )
  }

  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ทีม</p>
          <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">ภาระงาน</h2>
        </div>
        <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">{teamWorkload.length} คน</span>
      </div>
      <div className="divide-y divide-[var(--color-border-soft)]">
        {teamWorkload.map(person => {
          const isExpanded = expandedPerson === person.id
          const hasOverdue = person.overdueCount > 0
          const hasSoon    = person.soonCount > 0
          return (
            <div key={person.id}>
              {/* Row */}
              <button type="button" onClick={() => setExpandedPerson(isExpanded ? null : person.id)}
                className="w-full grid grid-cols-[auto_1fr_auto] items-center gap-3 px-4 py-3 hover:bg-[var(--color-canvas)] transition-colors text-left">
                {/* Avatar */}
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold shrink-0 ${hasOverdue ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]' : hasSoon ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]' : 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'}`}>
                  {person.name[0].toUpperCase()}
                </span>
                {/* Info */}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[13px] font-semibold text-[var(--color-text)] leading-tight">{person.name}</span>
                    <span className="text-[11px] text-[var(--color-text-faint)] bg-[var(--color-surface)] px-1.5 py-0.5 rounded">{person.role}</span>
                    {hasOverdue && <span className="text-[11px] font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-1.5 py-0.5 rounded-full">เกิน {person.overdueCount}</span>}
                    {!hasOverdue && hasSoon && <span className="text-[11px] font-semibold bg-[var(--color-warning-soft)] text-[var(--color-warning)] px-1.5 py-0.5 rounded-full">ใกล้ {person.soonCount}</span>}
                  </div>
                  {/* Badges row */}
                  <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                    {person.contents.length > 0 && (
                      <span className="text-[11px] text-[var(--color-purple)] bg-[var(--color-purple-soft)] px-1.5 py-0.5 rounded font-medium">
                        Content {person.contents.length}
                      </span>
                    )}
                    {person.ads.length > 0 && (
                      <span className="text-[11px] text-[var(--color-warning)] bg-[var(--color-warning-soft)] px-1.5 py-0.5 rounded font-medium">
                        Ads {person.ads.length}
                      </span>
                    )}
                    {person.products.length > 0 && (
                      <span className="text-[11px] text-[var(--color-info)] bg-[var(--color-info-soft)] px-1.5 py-0.5 rounded font-medium">
                        Product {person.products.length}
                      </span>
                    )}
                    {person.contents.length > 0 && (
                      <span className="text-[11px] text-[var(--color-text-faint)]">
                        เสร็จ {person.doneCount}/{person.contents.length}
                      </span>
                    )}
                  </div>
                </div>
                {/* Chevron */}
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={`text-[var(--color-text-faint)] transition-transform shrink-0 ${isExpanded ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9"/></svg>
              </button>
              {isExpanded && (
                <div className="bg-[var(--color-canvas)]/60 border-t border-[var(--color-border-soft)] px-4 py-3 space-y-3">
                  {person.contents.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[var(--color-purple)] uppercase tracking-wide mb-1.5">Content</p>
                      <div className="space-y-1.5">
                        {person.contents.slice().sort((a: any, b: any) => {
                          const aO = a.deadline && a.deadline < TODAY ? -1 : 0
                          const bO = b.deadline && b.deadline < TODAY ? -1 : 0
                          if (aO !== bO) return aO - bO
                          return (a.deadline || '').localeCompare(b.deadline || '')
                        }).map((c: any) => {
                          const done = c.status === 'โพสต์แล้ว'
                          const overdue = !done && c.deadline && c.deadline < TODAY
                          const daysUntil = !done && c.deadline ? Math.round((new Date(c.deadline).getTime() - TODAY_MS) / 86400000) : null
                          const soon = !overdue && daysUntil !== null && daysUntil >= 0 && daysUntil <= SOON_DAYS
                          const daysLate = overdue ? Math.round((TODAY_MS - new Date(c.deadline).getTime()) / 86400000) : 0
                          return (
                            <Link key={c.id} href={`/contents?product=${c.product_id}`}
                              className={`flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] border transition-colors ${overdue ? 'bg-[var(--color-danger-soft)] border-[var(--color-danger-soft)]' : soon ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-soft)]' : 'bg-[var(--color-surface-raised)] border-[var(--color-border-soft)] hover:border-[var(--color-accent-soft)]'}`}>
                              <span className={`shrink-0 text-[11px] font-semibold px-1.5 py-0.5 rounded ${contentStatusStyle[c.status] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>{c.status}</span>
                              <span className="text-[13px] text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                              <span className="shrink-0 text-[11px] font-medium whitespace-nowrap">
                                {done ? <span className="text-[var(--color-success)]">✓</span>
                                  : overdue ? <span className="text-[var(--color-danger)]">เลย {daysLate}ว</span>
                                  : c.deadline ? <span className={soon ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-faint)]'}>{soon ? `⚡${daysUntil}ว` : new Date(c.deadline).toLocaleDateString('th-TH', { day: 'numeric', month: 'short' })}</span>
                                  : <span className="text-[var(--color-text-faint)]">—</span>}
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  )}
                  {person.ads.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[var(--color-warning)] uppercase tracking-wide mb-1.5">Ads</p>
                      <div className="space-y-1.5">
                        {person.ads.map((a: any) => (
                          <Link key={a.id} href="/ads" className="flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-accent-soft)] transition-colors">
                            <span className="text-[13px] text-[var(--color-text)] flex-1 truncate">{a.campaign_name}</span>
                            <span className="text-[11px] text-[var(--color-text-faint)] shrink-0">{a.month}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {person.products.length > 0 && (
                    <div>
                      <p className="text-[11px] font-semibold text-[var(--color-info)] uppercase tracking-wide mb-1.5">Product</p>
                      <div className="space-y-1.5">
                        {person.products.map((p: any) => (
                          <Link key={p.id} href="/products" className="flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-accent-soft)] transition-colors">
                            <span className="text-[13px] text-[var(--color-text)] flex-1">{p.name}</span>
                            <span className={`text-[11px] px-1.5 py-0.5 rounded font-medium ${productStatusStyle[p.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{p.status}</span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
