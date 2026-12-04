'use client'

import Link from 'next/link'

interface MyTasksSectionProps {
  myTasks: {
    myContents: any[]
    myAds: any[]
    myProducts: any[]
    myDone: number
    myInProgress: number
    myWaiting: number
    totalTasks: number
  }
}

export function MyTasksSection({ myTasks }: MyTasksSectionProps) {
  return (
    <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
      <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ของฉัน</p>
          <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">งานของฉัน</h2>
        </div>
        <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">{myTasks.totalTasks} รายการ</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3 p-4">
        <Link href="/contents"
          className="p-4 rounded-[var(--radius-lg)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 block bg-[var(--color-purple-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-purple)] font-ibm mb-2">Content</p>
          <p className="text-3xl font-semibold text-[var(--color-text)] leading-none font-ibm">{myTasks.myContents.length}</p>
          <div className="flex gap-2 mt-2.5 flex-wrap">
            <span className="text-[11px] text-[var(--color-success)] font-medium">โพสต์ {myTasks.myDone}</span>
            <span className="text-[11px] text-[var(--color-info)] font-medium">ทำอยู่ {myTasks.myInProgress}</span>
            <span className="text-[11px] text-[var(--color-text-faint)]">รอ {myTasks.myWaiting}</span>
          </div>
        </Link>
        <Link href="/ads"
          className="p-4 rounded-[var(--radius-lg)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 block bg-[var(--color-warning-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-warning)] font-ibm mb-2">Ads</p>
          <p className="text-3xl font-semibold text-[var(--color-text)] leading-none font-ibm">{myTasks.myAds.length}</p>
          <p className="text-[11px] text-[var(--color-text-faint)] mt-2.5">campaigns</p>
        </Link>
        <Link href="/products"
          className="p-4 rounded-[var(--radius-lg)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 block bg-[var(--color-info-soft)]">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-info)] font-ibm mb-2">Product</p>
          <p className="text-3xl font-semibold text-[var(--color-text)] leading-none font-ibm">{myTasks.myProducts.length}</p>
          <p className="text-[11px] text-[var(--color-text-faint)] mt-2.5">products</p>
        </Link>
      </div>
    </div>
  )
}
