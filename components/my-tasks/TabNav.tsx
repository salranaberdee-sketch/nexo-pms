/**
 * components/my-tasks/TabNav.tsx
 * Tab navigation between "งานของฉัน" and "ภาพรวมทีม".
 */

import React from 'react'

type TabValue = 'mine' | 'team'

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      className={`px-4 py-2 text-sm font-medium rounded-[var(--radius-md)] transition-colors ${
        active
          ? 'bg-[var(--color-accent)] text-white'
          : 'text-[var(--color-text-muted)] hover:bg-[var(--color-surface)] hover:text-[var(--color-text)]'
      }`}
    >
      {children}
    </button>
  )
}

export function TabNav({
  activeTab,
  setActiveTab,
  teamCount,
}: {
  activeTab: TabValue
  setActiveTab: (tab: TabValue) => void
  teamCount: number
}) {
  return (
    <div className="flex gap-1 bg-[var(--color-surface)] p-1 rounded-[var(--radius-md)] w-fit">
      <TabBtn active={activeTab === 'mine'} onClick={() => setActiveTab('mine')}>
        งานของฉัน
      </TabBtn>
      <TabBtn active={activeTab === 'team'} onClick={() => setActiveTab('team')}>
        <span className="flex items-center gap-1.5">
          ภาพรวมทีม
          {teamCount > 0 && (
            <span className="bg-[var(--color-accent)] text-white text-[10px] font-semibold px-1.5 py-0.5 rounded-full">
              {teamCount}
            </span>
          )}
        </span>
      </TabBtn>
    </div>
  )
}
