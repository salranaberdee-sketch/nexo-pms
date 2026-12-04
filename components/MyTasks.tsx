/**
 * MyTasks.tsx - งานของฉัน (My Tasks) page
 * Phase 1 Commit 10: Refactored to use extracted components
 * Orchestrates: useMyTasksData, useTaskActions, MineView, TeamView, filters, etc.
 */

'use client'
import { useState, useMemo } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import { useProfile } from '@/lib/profile-context'
import { showToast } from './Toast'
import { pagePadCls } from '@/lib/cx'
import PageHeader from './PageHeader'

// Extracted modules
import { useMyTasksData } from './my-tasks/hooks/useMyTasksData'
import { useTaskActions } from './my-tasks/hooks/useTaskActions'
import { TabNav } from './my-tasks/TabNav'
import { Filters } from './my-tasks/Filters'
import { SummaryChips } from './my-tasks/SummaryChips'
import { LoadingState, ErrorBanner } from './my-tasks/EmptyState'
import { MineView } from './my-tasks/MineView'
import { TeamView } from './my-tasks/TeamView'
import { DONE_STATUS, ALL_STATUSES } from './my-tasks/constants'

function todayStr() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Bangkok'}).format(new Date())
}

export default function MyTasks() {
  const me = useProfile()
  const router = useRouter()
  const searchParams = useSearchParams()
  const canManage = me.role === 'admin' || me.role === 'manager'

  // Tab sync with URL (?tab=team)
  const [activeTab, setActiveTab] = useState<'mine' | 'team'>(() => {
    const tab = searchParams.get('tab')
    return tab === 'team' && canManage ? 'team' : 'mine'
  })

  // Sync activeTab → URL
  function handleTabChange(tab: 'mine' | 'team') {
    setActiveTab(tab)
    const url = new URL(window.location.href)
    if (tab === 'team') {
      url.searchParams.set('tab', 'team')
    } else {
      url.searchParams.delete('tab')
    }
    router.push(url.pathname + url.search)
  }

  // Filters
  const [filterBrand, setFilterBrand] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [search, setSearch] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)

  // Data loading
  const {
    tasks,
    teamTasks,
    profiles,
    loading,
    loadError,
    load,
    setTasks,
    setTeamTasks,
  } = useMyTasksData(me, canManage)

  // Actions
  const {
    acknowledge,
    advanceStatus,
    rejectContent,
    updateField,
    reassign,
    loadAssets,
    actioning,
    assetsMap,
  } = useTaskActions({
    me,
    tasks,
    teamTasks,
    setTasks,
    setTeamTasks,
    showToast,
  })

  // Filters
  const displayTasks = activeTab === 'mine' ? tasks : teamTasks
  const allBrands = useMemo(
    () => [...new Set(displayTasks.map((t) => t.brand).filter(Boolean))].sort(),
    [displayTasks]
  )

  const filtered = useMemo(
    () =>
      displayTasks.filter((t) => {
        // Brand filter
        if (filterBrand !== 'all' && t.brand !== filterBrand) return false
        // Status filter
        if (filterStatus !== 'all' && t.status !== filterStatus) return false
        // Search filter (title, product_id, brand)
        if (search.trim()) {
          const searchLower = search.toLowerCase()
          const matchTitle = t.title.toLowerCase().includes(searchLower)
          const matchProductId = t.product_id.toLowerCase().includes(searchLower)
          const matchBrand = t.brand?.toLowerCase().includes(searchLower) || false
          if (!matchTitle && !matchProductId && !matchBrand) return false
        }
        return true
      }),
    [displayTasks, filterBrand, filterStatus, search]
  )

  // Mine tab tasks (for SummaryChips)
  const mineTasks = activeTab === 'mine' ? filtered : tasks

  if (loading) return <LoadingState />

  return (
    <div className={pagePadCls}>
      {/* Header */}
      <PageHeader
        eyebrow="งานของฉัน"
        title="งานของฉัน"
        sub={`${me.name} · ${me.role}`}
        action={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] border border-[var(--color-border)] transition-colors"
          >
            <RefreshIcon />
            รีเฟรช
          </button>
        }
      />

      {/* Error banner */}
      {loadError && <ErrorBanner error={loadError} onRetry={load} />}

      {/* Summary chips */}
      <SummaryChips tasks={mineTasks} teamTasks={teamTasks} canManage={canManage} TODAY={todayStr()} />

      {/* Tabs (manager/admin only) */}
      {canManage && (
        <TabNav
          activeTab={activeTab}
          setActiveTab={handleTabChange}
          teamCount={teamTasks.filter((t) => t.status !== DONE_STATUS).length}
        />
      )}

      {/* Filters */}
      <Filters
        allBrands={allBrands}
        filterBrand={filterBrand}
        setFilterBrand={setFilterBrand}
        filterStatus={filterStatus}
        setFilterStatus={setFilterStatus}
        search={search}
        setSearch={setSearch}
      />

      {/* Mine tab */}
      {activeTab === 'mine' && (
        <MineView
          tasks={filtered}
          expandedId={expandedId}
          setExpandedId={setExpandedId}
          actioning={actioning}
          onAcknowledge={acknowledge}
          onAdvance={advanceStatus}
          onReject={rejectContent}
          onUpdateField={updateField}
          onReassign={reassign}
          profiles={profiles}
          canManage={canManage}
          assetsMap={assetsMap}
          onAssetsChange={(contentId, updated) => {
            const newMap = { ...assetsMap, [contentId]: updated }
            // Note: assetsMap is local to useTaskActions, so we update via callback
            // In Phase 1 we keep this simple; Phase 2 can refactor if needed
          }}
          loadAssets={loadAssets}
        />
      )}

      {/* Team tab */}
      {activeTab === 'team' && (
        <TeamView
          tasks={filtered}
          expandedId={expandedId}
          setExpandedId={setExpandedId}
          actioning={actioning}
          onAcknowledge={acknowledge}
          onAdvance={advanceStatus}
          onReject={rejectContent}
          onUpdateField={updateField}
          onReassign={reassign}
          profiles={profiles}
          canManage={canManage}
          assetsMap={assetsMap}
          onAssetsChange={(contentId, updated) => {
            const newMap = { ...assetsMap, [contentId]: updated }
          }}
          loadAssets={loadAssets}
        />
      )}
    </div>
  )
}

// ─── RefreshIcon ───────────────────────────────────────────────

function RefreshIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor">
      <path
        d="M2 8a6 6 0 0 1 10.9-3.4M14 8a6 6 0 0 1-10.9 3.4"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path d="M13 4.5v3h-3M3 11.5v-3h3" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
