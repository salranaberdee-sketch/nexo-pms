'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import { useProfile } from '@/lib/profile-context'
import { EmptyState } from './TableState'
import { showToast } from './Toast'
import { productStatusStyle, contentStatusStyle, salesStatusStyle } from '@/lib/status-styles'
import { todayStr, SOON_DAYS } from '@/lib/utils'
import { useOfflineCache } from '@/lib/offline-cache'
import { buildInsights } from '@/lib/insights'
import { DashboardActionStrip } from './dashboard/DashboardActionStrip'

type PanelType = 'sales' | 'ads' | 'leads' | 'contents' | 'product' | 'roi' | 'orders' | null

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
  purple: 'var(--color-purple)',
  purpleSoft: 'var(--color-purple-soft)',
  orange: 'var(--color-orange)',
  orangeSoft: 'var(--color-orange-soft)',
  // Border radius
  radiusSm: 'var(--radius-sm)',
  radiusMd: 'var(--radius-md)',
  radiusLg: 'var(--radius-lg)',
  radiusXl: 'var(--radius-xl)',
  // Shadows
  shadowSm: 'var(--shadow-sm)',
  shadowMd: 'var(--shadow-md)',
  shadowLg: 'var(--shadow-lg)',
} as const

export default function Dashboard() {
  // IDB cache: 5 min TTL online, serve stale indefinitely offline
  const CACHE_STORE = 'dashboard'
  const CACHE_TTL   = 5 * 60 * 1000
  const idb = useOfflineCache()

  const [products, setProducts] = useState<any[]>([])
  const [sales, setSales] = useState<any[]>([])
  const [contents, setContents] = useState<any[]>([])
  const [ads, setAds] = useState<any[]>([])
  const [profiles, setProfiles] = useState<any[]>([])
  const [roiData, setRoiData] = useState<any[]>([])
  const [closedLeadsInfo, setClosedLeadsInfo] = useState<{ linkedCount: number; unlinkedCount: number; totalLeadRevenue: number; totalClosed: number }>({ linkedCount: 0, unlinkedCount: 0, totalLeadRevenue: 0, totalClosed: 0 })
  const [ordersInfo, setOrdersInfo] = useState<{ todayRevenue: number; pendingRevenue: number; todayCount: number; pendingCount: number }>({ todayRevenue: 0, pendingRevenue: 0, todayCount: 0, pendingCount: 0 })
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [expandedPerson, setExpandedPerson] = useState<string | null>(null)
  // Detail panel state
  const [activePanel, setActivePanel] = useState<PanelType>(null)
  const [activePanelProduct, setActivePanelProduct] = useState<string | null>(null)
  const profile = useProfile()
  const supabase = createClient()

  // Use local timezone (UTC+7) — not toISOString() which gives UTC
  const TODAY = todayStr()
  const TODAY_MS = new Date(TODAY).getTime()

  function openPanel(type: PanelType, productId?: string) {
    setActivePanel(type)
    setActivePanelProduct(productId || null)
  }
  function closePanel() { setActivePanel(null); setActivePanelProduct(null) }

  // Close on Escape key
  useEffect(() => {
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') closePanel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  async function load(silent = false) {
    if (!silent) setRefreshing(true)
    setLoadError('')
    const [p, s, c, a, pr, roi, ld, ord] = await Promise.all([
      supabase.from('products').select('id, product_id, name, brand, status, owner_id, extra_owner_ids'),
      supabase.from('sales').select('product_id, sales_target_amount, actual_sales, actual_received, status, period_start, period_end, closed_leads_count, closed_leads_amount, lead_source'),
      supabase.from('contents').select('id, product_id, seq, title, status, assigned_to_id, assigned_to, producer_id, approver_id, poster_id, extra_approver_ids, deadline, scheduled_post_date'),
      supabase.from('ads').select('id, campaign_name, product_id, month, budget_total, budget_allocated, budget_spent, budget_remaining, leads, clicks, reach, cpl, roas, managed_by_id, managed_by, end_date'),
      supabase.from('profiles').select('id, name, role').eq('approval_status', 'approved').order('name'),
      supabase.from('v_content_roi').select('content_id, product_id, seq, title, type, production_cost, ad_cost_share, total_cost, total_leads, closed_leads, deal_revenue, roi, roi_pct, conversion_rate').order('deal_revenue', { ascending: false }).limit(20),
      supabase.from('leads').select('id, status, deal_amount, sales_id').eq('status', 'ปิดการขาย'),
      supabase.from('orders').select('id, total_amount, amount_paid, payment_status, order_date, sale_period_id').order('order_date', { ascending: false }).limit(100),
    ])
    const err = p.error || s.error || c.error || a.error || pr.error
    if (err) { setLoadError(err.message); setRefreshing(false); setLoading(false); return }
    
    const productsData = p.data || []
    const salesData = s.data || []
    const contentsData = c.data || []
    const adsData = a.data || []
    const profilesData = pr.data || []
    const roiDataRaw = roi.data || []
    const closedLeads = ld.data || []
    const orders = ord.data || []
    
    setProducts(productsData)
    setSales(salesData)
    setContents(contentsData)
    setAds(adsData)
    setProfiles(profilesData)
    if (!roi.error) setRoiData(roiDataRaw)
    
    const linkedCount = closedLeads.filter((l: any) => l.sales_id !== null).length
    const unlinkedCount = closedLeads.length - linkedCount
    const totalLeadRevenue = closedLeads.filter((l: any) => l.sales_id).reduce((s: number, l: any) => s + Number(l.deal_amount || 0), 0)
    setClosedLeadsInfo({ linkedCount, unlinkedCount, totalLeadRevenue, totalClosed: closedLeads.length })
    
    const todayOrders = orders.filter((o: any) => o.order_date === TODAY)
    const pendingOrders = orders.filter((o: any) => o.payment_status === 'pending' || o.payment_status === 'partial')
    const todayRevenue = todayOrders.reduce((s: number, o: any) => s + Number(o.total_amount ?? 0), 0)
    const pendingRevenue = pendingOrders.reduce((s: number, o: any) => s + (Number(o.total_amount ?? 0) - Number(o.amount_paid ?? 0)), 0)
    setOrdersInfo({ todayRevenue, pendingRevenue, todayCount: todayOrders.length, pendingCount: pendingOrders.length })
    
    setLastUpdated(new Date())
    setLoading(false)
    setRefreshing(false)

    // Persist to IDB — keyed by userId so users never see each other's data
    const payload = {
      products: productsData, sales: salesData, contents: contentsData,
      ads: adsData, profiles: profilesData, roiData: roiDataRaw,
      closedLeadsInfo: { linkedCount, unlinkedCount, totalLeadRevenue, totalClosed: closedLeads.length },
      ordersInfo: { todayRevenue, pendingRevenue, todayCount: todayOrders.length, pendingCount: pendingOrders.length },
    }
    idb?.set(CACHE_STORE, profile.id, payload).catch(() => {})

    if (!silent) showToast('อัปเดตข้อมูลแล้ว', 'info')
  }

  // Stale-while-revalidate: show IDB cache immediately, fetch fresh in background.
  // Online: serve cache only if < TTL, then background-refresh.
  // Offline: serve cache regardless of age (stale=true from IDB is fine).
  useEffect(() => {
    async function bootstrap() {
      const hit = await idb?.get<{
        products: any[]; sales: any[]; contents: any[]; ads: any[]; profiles: any[]
        roiData: any[]; closedLeadsInfo: any; ordersInfo: any
      }>(CACHE_STORE, profile.id, CACHE_TTL)

      if (hit) {
        setProducts(hit.data.products || [])
        setSales(hit.data.sales || [])
        setContents(hit.data.contents || [])
        setAds(hit.data.ads || [])
        setProfiles(hit.data.profiles || [])
        setRoiData(hit.data.roiData || [])
        setClosedLeadsInfo(hit.data.closedLeadsInfo || { linkedCount: 0, unlinkedCount: 0, totalLeadRevenue: 0, totalClosed: 0 })
        setOrdersInfo(hit.data.ordersInfo || { todayRevenue: 0, pendingRevenue: 0, todayCount: 0, pendingCount: 0 })
        setLoading(false) // show cached data immediately

        // If fresh enough and offline, skip the network call
        if (hit.stale === false && !navigator.onLine) return
      }

      // Always attempt network refresh (silent if we already have cached data)
      load(!!hit)
    }
    bootstrap()
  }, [idb]) // re-run once idb is ready (goes from null → instance)

  const salesByProduct = useMemo(() => new Map(sales.map(s => [s.product_id, s])), [sales])
  const contentsByProduct = useMemo(() => contents.reduce((m, c) => {
    const arr = m.get(c.product_id) || []; arr.push(c); m.set(c.product_id, arr); return m
  }, new Map<string, any[]>()), [contents])
  const adsByProduct = useMemo(() => ads.reduce((m, a) => {
    const arr = m.get(a.product_id) || []; arr.push(a); m.set(a.product_id, arr); return m
  }, new Map<string, any[]>()), [ads])

  const totalBudget = useMemo(() => ads.reduce((s, r) => s + Number(r.budget_total ?? 0), 0), [ads])
  const totalSpent  = useMemo(() => ads.reduce((s, r) => s + Number(r.budget_spent), 0), [ads])
  const totalTarget = useMemo(() => sales.reduce((s, r) => s + Number(r.sales_target_amount), 0), [sales])
  const totalActual = useMemo(() => sales.reduce((s, r) => s + Number(r.actual_sales), 0), [sales])
  const totalLeads  = useMemo(() => ads.reduce((s, r) => s + Number(r.leads), 0), [ads])
  const contentDone = useMemo(() => contents.filter(c => c.status === 'โพสต์แล้ว').length, [contents])
  const contentWait = useMemo(() => contents.filter(c => c.status === 'รอผลิต').length, [contents])
  const pct = totalTarget > 0 ? Math.round((totalActual / totalTarget) * 100) : 0

  // ROI aggregates from v_content_roi
  const totalDealRevenue   = useMemo(() => roiData.reduce((s, r) => s + Number(r.deal_revenue || 0), 0), [roiData])
  const totalProductionCost = useMemo(() => roiData.reduce((s, r) => s + Number(r.production_cost || 0), 0), [roiData])
  const totalAdCostShare   = useMemo(() => roiData.reduce((s, r) => s + Number(r.ad_cost_share || 0), 0), [roiData])
  const totalROI           = useMemo(() => totalDealRevenue - totalProductionCost - totalAdCostShare, [totalDealRevenue, totalProductionCost, totalAdCostShare])
  const topROIContent      = useMemo(() => roiData.filter(r => Number(r.deal_revenue) > 0).slice(0, 5), [roiData])

  const teamWorkload = useMemo(() => {
    const map = new Map<string, { id: string; name: string; role: string; contents: any[]; ads: any[]; products: any[] }>()
    function ensure(id: string, name: string, role: string) {
      if (!map.has(id)) map.set(id, { id, name, role, contents: [], ads: [], products: [] })
      return map.get(id)!
    }
    contents.forEach(c => { if (!c.assigned_to_id) return; const prof = profiles.find(p => p.id === c.assigned_to_id); ensure(c.assigned_to_id, c.assigned_to || prof?.name || '?', prof?.role || '').contents.push(c) })
    ads.forEach(a => { if (!a.managed_by_id) return; const prof = profiles.find(p => p.id === a.managed_by_id); ensure(a.managed_by_id, a.managed_by || prof?.name || '?', prof?.role || '').ads.push(a) })
    products.forEach(p => {
      // Primary owner
      if (p.owner_id) {
        const prof = profiles.find(pr => pr.id === p.owner_id)
        ensure(p.owner_id, prof?.name || '?', prof?.role || '').products.push(p)
      }
      // Extra owners
      ;((p as any).extra_owner_ids || []).forEach((eid: string) => {
        const prof = profiles.find(pr => pr.id === eid)
        if (prof) ensure(eid, prof.name, prof.role).products.push(p)
      })
    })
    return Array.from(map.values()).map(person => {
      const activeContents  = person.contents.filter(c => c.status !== 'โพสต์แล้ว')
      const overdueContents = activeContents.filter(c => c.deadline && c.deadline < TODAY)
      const soonContents    = activeContents.filter(c => { if (!c.deadline || c.deadline < TODAY) return false; return Math.round((new Date(c.deadline).getTime() - TODAY_MS) / 86400000) <= SOON_DAYS })
      const doneContents    = person.contents.filter(c => c.status === 'โพสต์แล้ว')
      return { ...person, totalTasks: person.contents.length + person.ads.length + person.products.length, overdueCount: overdueContents.length, soonCount: soonContents.length, doneCount: doneContents.length, activeCount: activeContents.length, overdueContents, soonContents, activeContents, doneContents }
    }).sort((a, b) => b.overdueCount - a.overdueCount || b.totalTasks - a.totalTasks)
  }, [contents, ads, products, profiles])

  const myTasks = useMemo(() => {
    // Count contents where user has ANY role (producer/approver/assigned_to/poster)
    // This matches the same filter used in MyTasks component so the numbers are consistent
    const myContents = contents.filter(c =>
      c.assigned_to_id === profile.id ||
      c.producer_id    === profile.id ||
      c.approver_id    === profile.id ||
      c.poster_id      === profile.id
    )
    const myAds      = ads.filter(a => a.managed_by_id === profile.id)
    const myProducts = products.filter(p =>
      p.owner_id === profile.id ||
      ((p as any).extra_owner_ids || []).includes(profile.id),
    )
    return {
      myContents, myAds, myProducts,
      myDone:       myContents.filter(c => c.status === 'โพสต์แล้ว').length,
      myInProgress: myContents.filter(c => c.status !== 'โพสต์แล้ว' && c.status !== 'รอผลิต').length,
      myWaiting:    myContents.filter(c => c.status === 'รอผลิต').length,
      totalTasks:   myContents.length + myAds.length + myProducts.length,
    }
  }, [contents, ads, products, profile.id])

  const insights = useMemo(() => buildInsights({
    me: { id: profile.id, role: profile.role },
    today: TODAY,
    contents, ads, sales, products,
    unlinkedClosedLeads: closedLeadsInfo.unlinkedCount,
    pendingPayments: { count: ordersInfo.pendingCount, amount: ordersInfo.pendingRevenue },
  }), [profile.id, profile.role, TODAY, contents, ads, sales, products, closedLeadsInfo.unlinkedCount, ordersInfo.pendingCount, ordersInfo.pendingRevenue])

  const updatedLabel = lastUpdated ? lastUpdated.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''

  if (loading) return <Loading />

  // ── Detail panel content ───────────────────────────────────────
  const panelProduct = activePanelProduct ? products.find(p => p.product_id === activePanelProduct) : null

  function PanelContent() {
    if (!activePanel) return null

    if (activePanel === 'sales') {
      const sorted = [...sales].sort((a, b) => {
        const pa = Number(a.sales_target_amount) || 0
        const pb = Number(b.sales_target_amount) || 0
        return pb - pa
      })
      const SALES_STATUS_GROUPS = ['กำลังขาย', 'ยังไม่เริ่ม', 'ปิดเป้า', 'ยังไม่เปิดขาย']
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--color-success-soft)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">ยอดขายรวม</p>
              <p className="text-xl font-bold text-[var(--color-success)]">฿{totalActual.toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{pct}% ของเป้า ฿{totalTarget.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">ยังขาดอยู่</p>
              <p className="text-xl font-bold text-[var(--color-danger)]">฿{Math.max(0, totalTarget - totalActual).toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{sales.length} product</p>
            </div>
          </div>
          {/* Lead-linked revenue summary */}
          {closedLeadsInfo.totalLeadRevenue > 0 && (
            <div className="bg-[var(--color-accent-soft)] rounded-[var(--radius-md)] p-3.5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-[var(--color-accent-text)]">มาจาก Leads</p>
                <p className="text-xs text-[var(--color-accent-text)] mt-0.5">{closedLeadsInfo.linkedCount} leads ปิดการขาย</p>
              </div>
              <p className="text-lg font-bold text-[var(--color-accent-text)]">฿{closedLeadsInfo.totalLeadRevenue.toLocaleString()}</p>
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">รายละเอียดแต่ละ Product</p>
            <div className="space-y-2">
              {sorted.map(s => {
                const prod = products.find(p => p.product_id === s.product_id)
                const target = Number(s.sales_target_amount) || 0
                const actual = Number(s.actual_sales) || 0
                const rowPct = target > 0 ? Math.round((actual / target) * 100) : 0
                const barColor = rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'
                return (
                  <div key={s.product_id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <span className="font-semibold text-[var(--color-text)] text-sm">{prod?.name || s.product_id}</span>
                        <span className={`ml-2 text-xs px-1.5 py-0.5 rounded-md font-medium ${salesStatusStyle[s.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{s.status}</span>
                      </div>
                      <span className="text-xs text-[var(--color-text-faint)] tabular-nums">{rowPct}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--color-surface)] mb-1.5">
                      <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(rowPct, 100)}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-[var(--color-text-faint)]">
                      <span>จริง ฿{actual.toLocaleString()}</span>
                      <span>เป้า ฿{target.toLocaleString()}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )
    }

    if (activePanel === 'ads') {
      const sorted = [...ads].sort((a, b) => Number(b.budget_spent) - Number(a.budget_spent))
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--color-warning-soft)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">งบทั้งหมด</p>
              <p className="text-xl font-bold text-[var(--color-warning)]">฿{totalBudget.toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">ใช้ไป ฿{totalSpent.toLocaleString()}</p>
            </div>
            <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">คงเหลือ</p>
              <p className="text-xl font-bold text-[var(--color-text)]">฿{(totalBudget - totalSpent).toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{totalBudget > 0 ? Math.round((totalBudget - totalSpent) / totalBudget * 100) : 0}%</p>
            </div>
          </div>
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">แต่ละแคมเปญ</p>
            <div className="space-y-2">
              {sorted.map(a => {
                const allocated = Number(a.budget_allocated) || 0
                const spent     = Number(a.budget_spent) || 0
                const spentPct  = allocated > 0 ? Math.round(spent / allocated * 100) : 0
                const over      = spent > allocated
                return (
                  <div key={a.id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                    <div className="flex items-center justify-between mb-1.5">
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--color-text)] text-sm truncate block">{a.campaign_name}</span>
                        <span className="text-xs text-[var(--color-text-faint)]">{a.product_id} · {a.month}</span>
                      </div>
                      {over && <span className="shrink-0 text-xs bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-[var(--radius-md)] font-semibold ml-2">เกินงบ</span>}
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)] mb-1.5">
                      <div className={`h-full rounded-full ${over ? 'bg-[var(--color-danger)]' : spentPct >= 80 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-accent-soft)]'}`}
                        style={{ width: `${Math.min(spentPct, 100)}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-[var(--color-text-faint)]">
                      <span>ใช้ ฿{spent.toLocaleString()}</span>
                      <span>จัดสรร ฿{allocated.toLocaleString()}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )
    }

    if (activePanel === 'leads') {
      const sorted = [...ads].filter(a => Number(a.leads) > 0).sort((a, b) => Number(b.leads) - Number(a.leads))
      const maxLeads = sorted.length ? Number(sorted[0].leads) : 1
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--color-info-soft)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">Leads รวม (Ads)</p>
              <p className="text-xl font-bold text-[var(--color-info)]">{totalLeads.toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{ads.length} campaigns</p>
            </div>
            <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">CPL เฉลี่ย</p>
              <p className="text-xl font-bold text-[var(--color-text)]">
                ฿{totalLeads > 0 ? Math.round(totalSpent / totalLeads).toLocaleString() : '—'}
              </p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">บาท/lead</p>
            </div>
          </div>
          {/* Leads CRM summary */}
          {closedLeadsInfo.totalClosed > 0 && (
            <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-4 space-y-3">
              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide">ปิดการขาย (CRM Leads)</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-2xl font-bold text-[var(--color-success)]">{closedLeadsInfo.totalClosed}</p>
                  <p className="text-xs text-[var(--color-text-faint)] mt-0.5">Lead ปิดแล้วทั้งหมด</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-[var(--color-accent-text)]">฿{closedLeadsInfo.totalLeadRevenue.toLocaleString()}</p>
                  <p className="text-xs text-[var(--color-text-faint)] mt-0.5">บันทึกใน Sales แล้ว</p>
                </div>
              </div>
              {closedLeadsInfo.unlinkedCount > 0 && (
                <div className="flex items-center gap-2.5 bg-[var(--color-warning-soft)] border border-[var(--color-warning-soft)] rounded-[var(--radius-md)] px-3.5 py-2.5">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[var(--color-warning)] shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
                  <p className="text-xs text-[var(--color-warning)]">
                    <span className="font-semibold">{closedLeadsInfo.unlinkedCount} Lead</span> ยังไม่เชื่อมกับ Sales — ไปกดปุ่ม "บันทึกยอดขาย" ที่หน้า Leads
                  </p>
                </div>
              )}
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Leads แต่ละแคมเปญ (Ads)</p>
            {sorted.length === 0 ? (
              <p className="text-sm text-[var(--color-text-faint)] text-center py-6">ยังไม่มีข้อมูล Leads</p>
            ) : (
              <div className="space-y-2">
                {sorted.map(a => (
                  <div key={a.id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                    <div className="flex items-center justify-between mb-2">
                      <div className="min-w-0">
                        <span className="font-semibold text-[var(--color-text)] text-sm truncate block">{a.campaign_name}</span>
                        <span className="text-xs text-[var(--color-text-faint)]">{a.product_id} · {a.month} · {a.managed_by || '—'}</span>
                      </div>
                      <span className="shrink-0 text-sm font-bold text-[var(--color-info)] ml-3">{Number(a.leads).toLocaleString()}</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)]">
                      <div className="h-full rounded-full bg-[var(--color-info)]" style={{ width: `${Math.min(Number(a.leads) / maxLeads * 100, 100)}%` }} />
                    </div>
                    <div className="flex justify-between text-xs text-[var(--color-text-faint)] mt-1.5">
                      <span>CPL ฿{Number(a.cpl) > 0 ? Math.round(Number(a.cpl)).toLocaleString() : '—'}</span>
                      <span>ROAS {Number(a.roas) > 0 ? `${Number(a.roas).toFixed(2)}×` : '—'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )
    }

    if (activePanel === 'contents') {
      const STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์', 'โพสต์แล้ว']
      const countByStatus = STATUSES.reduce((acc, s) => ({ ...acc, [s]: contents.filter(c => c.status === s).length }), {} as Record<string, number>)
      const overdue = contents.filter(c => c.deadline && c.deadline < TODAY && c.status !== 'โพสต์แล้ว')
      return (
        <div className="space-y-4">
          {/* Status breakdown */}
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">แยกตามสถานะ</p>
            <div className="grid grid-cols-2 gap-2">
              {STATUSES.map(s => (
                <div key={s} className={`rounded-[var(--radius-md)] px-3.5 py-3 flex items-center justify-between ${contentStatusStyle[s] || 'bg-[var(--color-surface)]'}`}>
                  <span className="text-xs font-medium">{s}</span>
                  <span className="text-sm font-bold tabular-nums">{countByStatus[s] || 0}</span>
                </div>
              ))}
            </div>
          </div>
          {/* Overdue */}
          {overdue.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[var(--color-danger)] uppercase tracking-wide mb-2">เกิน Deadline ({overdue.length})</p>
              <div className="space-y-1.5">
                {overdue.sort((a, b) => (a.deadline || '').localeCompare(b.deadline || '')).map(c => {
                  const daysLate = Math.round((TODAY_MS - new Date(c.deadline).getTime()) / 86400000)
                  return (
                    <Link key={c.id} href={`/contents?product=${c.product_id}`}
                      className="flex items-center gap-2 px-3 py-2 bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-md)] hover:bg-[var(--color-danger-soft)] transition-colors">
                      <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{c.product_id}</span>
                      <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                      <span className="text-xs text-[var(--color-danger)] font-medium shrink-0">เลย {daysLate} วัน</span>
                    </Link>
                  )
                })}
              </div>
            </div>
          )}
          {/* Unassigned */}
          {(() => {
            const unassigned = contents.filter(c => !c.assigned_to_id && c.status !== 'โพสต์แล้ว')
            return unassigned.length > 0 ? (
              <div>
                <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">ยังไม่มอบหมาย ({unassigned.length})</p>
                <div className="space-y-1.5">
                  {unassigned.slice(0, 5).map(c => (
                    <Link key={c.id} href={`/contents?product=${c.product_id}`}
                      className="flex items-center gap-2 px-3 py-2 bg-[var(--color-canvas)] border border-[var(--color-border-soft)] rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">
                      <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{c.product_id}</span>
                      <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded-md shrink-0 ${contentStatusStyle[c.status] || ''}`}>{c.status}</span>
                    </Link>
                  ))}
                  {unassigned.length > 5 && <p className="text-xs text-[var(--color-text-faint)] text-center py-1">+{unassigned.length - 5} อื่นๆ</p>}
                </div>
              </div>
            ) : null
          })()}
        </div>
      )
    }

    if (activePanel === 'product' && activePanelProduct) {
      const prod = products.find(p => p.product_id === activePanelProduct)
      const productContents = contentsByProduct.get(activePanelProduct) || []
      const productAds      = adsByProduct.get(activePanelProduct) || []
      const productSales    = salesByProduct.get(activePanelProduct)
      const target = Number(productSales?.sales_target_amount || 0)
      const actual = Number(productSales?.actual_sales || 0)
      const rowPct = target > 0 ? Math.round((actual / target) * 100) : 0
      const STATUSES = ['รอผลิต', 'ผลิตอยู่', 'รออนุมัติ', 'อนุมัติแล้ว', 'กำหนดโพสต์', 'โพสต์แล้ว']
      return (
        <div className="space-y-5">
          {/* Product header */}
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-[var(--color-text)]">{prod?.name}</span>
                <span className="font-mono text-xs text-[var(--color-text-faint)]">{activePanelProduct}</span>
                {prod?.brand && <span className="text-xs bg-[var(--color-surface)] text-[var(--color-text-muted)] px-2 py-0.5 rounded-md">{prod.brand}</span>}
              </div>
              {prod?.status && (
                <span className={`inline-block mt-1.5 text-xs px-2 py-0.5 rounded-md font-medium ${productStatusStyle[prod.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{prod.status}</span>
              )}
            </div>
          </div>

          {/* Sales */}
          {productSales && (
            <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-4">
              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-3">ยอดขาย</p>
              <div className="flex items-center justify-between mb-2">
                <span className="text-2xl font-bold text-[var(--color-text)]">฿{actual.toLocaleString()}</span>
                <span className={`text-xs px-2 py-1 rounded-[var(--radius-md)] font-medium ${salesStatusStyle[productSales.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{productSales.status}</span>
              </div>
              <div className="w-full h-2 rounded-full overflow-hidden bg-[var(--color-surface)] mb-1.5">
                <div className={`h-full rounded-full ${rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'}`}
                  style={{ width: `${Math.min(rowPct, 100)}%` }} />
              </div>
              <p className="text-xs text-[var(--color-text-faint)]">{rowPct}% ของเป้า ฿{target.toLocaleString()}</p>
            </div>
          )}

          {/* Content pipeline */}
          {productContents.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Content ({productContents.length} ชิ้น)</p>
              <div className="grid grid-cols-2 gap-2 mb-3">
                {STATUSES.filter(s => productContents.some((c: any) => c.status === s)).map(s => (
                  <div key={s} className={`rounded-[var(--radius-md)] px-3 py-2 flex items-center justify-between ${contentStatusStyle[s] || 'bg-[var(--color-surface)]'}`}>
                    <span className="text-xs font-medium">{s}</span>
                    <span className="text-sm font-bold">{productContents.filter((c: any) => c.status === s).length}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                {productContents.slice().sort((a: any, b: any) => a.seq - b.seq).map((c: any) => {
                  const overdue = c.deadline && c.deadline < TODAY && c.status !== 'โพสต์แล้ว'
                  const daysLate = overdue ? Math.round((TODAY_MS - new Date(c.deadline).getTime()) / 86400000) : 0
                  return (
                    <div key={c.id} className={`flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] border ${overdue ? 'bg-[var(--color-danger-soft)] border-[var(--color-danger-soft)]' : 'bg-[var(--color-surface-raised)] border-[var(--color-border-soft)]'}`}>
                      <span className="text-xs text-[var(--color-text-faint)] tabular-nums shrink-0 w-5">#{c.seq}</span>
                      <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                      <span className={`text-xs px-1.5 py-0.5 rounded-md shrink-0 ${contentStatusStyle[c.status] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>{c.status}</span>
                      {overdue && <span className="text-xs text-[var(--color-danger)] shrink-0">{daysLate}d</span>}
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Ads */}
          {productAds.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Ads ({productAds.length} campaigns)</p>
              <div className="space-y-1.5">
                {productAds.map((a: any) => (
                  <div key={a.id} className="flex items-center gap-2 px-3 py-2 bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)]">
                    <span className="text-sm text-[var(--color-text)] flex-1 truncate">{a.campaign_name}</span>
                    <span className="text-xs text-[var(--color-text-faint)] shrink-0">{a.month}</span>
                    <span className="text-xs font-medium text-[var(--color-info)] shrink-0">{Number(a.leads).toLocaleString()} leads</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )
    }
    if (activePanel === 'orders') {
      return (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[var(--color-accent-soft)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">รายได้วันนี้</p>
              <p className="text-xl font-bold text-[var(--color-accent-text)]">฿{ordersInfo.todayRevenue.toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{ordersInfo.todayCount} orders</p>
            </div>
            <div className="bg-[var(--color-warning-soft)] rounded-[var(--radius-md)] p-4">
              <p className="text-xs text-[var(--color-text-muted)] mb-1">รอรับเงิน</p>
              <p className="text-xl font-bold text-[var(--color-warning)]">฿{ordersInfo.pendingRevenue.toLocaleString()}</p>
              <p className="text-xs text-[var(--color-text-faint)] mt-0.5">{ordersInfo.pendingCount} orders</p>
            </div>
          </div>
          <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-4 text-center">
            <p className="text-sm text-[var(--color-text-muted)] mb-3">ดูรายการขายทั้งหมดได้ที่หน้า Orders</p>
            <Link href="/orders" className="inline-flex items-center gap-2 text-sm font-medium text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-soft)] px-4 py-2 rounded-[var(--radius-md)] transition-colors">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
              </svg>
              ไปหน้า Orders →
            </Link>
          </div>
        </div>
      )
    }
    if (activePanel === 'roi') {
      const hasData = roiData.some(r => Number(r.deal_revenue) > 0 || Number(r.total_leads) > 0)
      return (
        <div className="space-y-4">
          {/* Formula note */}
          <div className="bg-[var(--color-canvas)] rounded-[var(--radius-md)] p-3.5 text-xs text-[var(--color-text-muted)] space-y-1">
            <p className="font-semibold text-[var(--color-text)] mb-1.5">สูตร (First-touch Attribution)</p>
            <p>💰 ROI = Revenue – ต้นทุนผลิต – ส่วนแบ่งงบ Ads</p>
            <p>📊 Revenue = leads ที่ปิดการขายที่ link มาจาก content นี้</p>
            <p>🎯 ส่วนแบ่งงบ Ads = budget_spent × attribution_pct จาก ad_contents</p>
          </div>

          {/* Summary */}
          {totalDealRevenue > 0 && (
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-[var(--color-success-soft)] rounded-[var(--radius-md)] p-3.5">
                <p className="text-xs text-[var(--color-text-muted)] mb-1">Revenue รวม</p>
                <p className="text-xl font-bold text-[var(--color-success)]">฿{totalDealRevenue.toLocaleString()}</p>
              </div>
              <div className={`rounded-[var(--radius-md)] p-3.5 ${totalROI >= 0 ? 'bg-[var(--color-success-soft)]' : 'bg-[var(--color-danger-soft)]'}`}>
                <p className="text-xs text-[var(--color-text-muted)] mb-1">ROI รวม</p>
                <p className={`text-xl font-bold ${totalROI >= 0 ? 'text-[var(--color-success)]' : 'text-[var(--color-danger)]'}`}>
                  {totalROI >= 0 ? '+' : ''}฿{totalROI.toLocaleString()}
                </p>
              </div>
            </div>
          )}

          {/* Leaderboard */}
          <div>
            <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">
              {hasData ? 'Content ที่ทำเงินสูงสุด' : 'Content ทั้งหมด (ยังไม่มี lead data)'}
            </p>
            {roiData.length === 0 ? (
              <p className="text-sm text-[var(--color-text-faint)] text-center py-8">
                รัน migration แล้วเพิ่ม Lead เพื่อดูข้อมูล ROI
              </p>
            ) : (
              <div className="space-y-2">
                {(hasData ? topROIContent : roiData.slice(0, 8)).map((r, i) => {
                  const roi = Number(r.roi || 0)
                  const isPositive = roi > 0
                  const roiPct = r.roi_pct !== null ? Number(r.roi_pct) : null
                  return (
                    <div key={r.content_id} className="bg-[var(--color-surface-raised)] rounded-[var(--radius-md)] border border-[var(--color-border-soft)] p-3.5">
                      <div className="flex items-start gap-2.5">
                        {/* Rank */}
                        <span className={`shrink-0 w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold
                          ${i === 0 ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]' : i === 1 ? 'bg-[var(--color-surface)] text-[var(--color-text-muted)]' : i === 2 ? 'bg-[var(--color-orange-soft)] text-[var(--color-orange)]' : 'bg-[var(--color-canvas)] text-[var(--color-text-faint)]'}`}>
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs text-[var(--color-text-faint)]">{r.product_id}</span>
                            <span className="text-sm font-semibold text-[var(--color-text)] truncate">{r.title}</span>
                          </div>
                          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                            {Number(r.deal_revenue) > 0 && (
                              <span className="text-xs text-[var(--color-success)] font-medium">
                                ฿{Number(r.deal_revenue).toLocaleString()} revenue
                              </span>
                            )}
                            {Number(r.total_leads) > 0 && (
                              <span className="text-xs text-[var(--color-info)]">
                                {r.total_leads} leads ({r.closed_leads} ปิด)
                              </span>
                            )}
                            {Number(r.production_cost) > 0 && (
                              <span className="text-xs text-[var(--color-text-faint)]">
                                ต้นทุน ฿{Number(r.production_cost).toLocaleString()}
                              </span>
                            )}
                          </div>
                        </div>
                        {/* ROI badge */}
                        {Number(r.total_cost) > 0 && (
                          <div className="shrink-0 text-right">
                            <span className={`text-sm font-bold ${isPositive ? 'text-[var(--color-success)]' : roi < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'}`}>
                              {roi > 0 ? '+' : ''}฿{roi.toLocaleString()}
                            </span>
                            {roiPct !== null && (
                              <p className={`text-xs font-medium ${isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}`}>
                                {roiPct > 0 ? '+' : ''}{roiPct}%
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )
    }

    return null
  }

  const panelTitles: Record<string, string> = {
    sales:    'ภาพรวมยอดขาย',
    ads:      'งบโฆษณา',
    leads:    'Leads & ROI',
    contents: 'Content Pipeline',
    orders:   'Orders วันนี้',
    roi:      'Leaderboard ROI ต่อ Content',
    product:  panelProduct?.name || activePanelProduct || '',
  }

  return (
    <div className="flex h-full">
      {/* ── Main content ─────────────────────────────────────── */}
      <div className={`flex-1 overflow-y-auto transition-all duration-300 ${activePanel ? 'md:mr-[380px]' : ''}`}>
        <div className="p-4 md:p-6 space-y-4 md:space-y-6">

          {/* Page header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ภาพรวม</p>
              <h1 className="text-xl font-semibold text-[var(--color-text)] font-ibm leading-tight">Dashboard</h1>
              {updatedLabel && (
                <p className="text-xs text-[var(--color-text-faint)] mt-1">อัปเดต {updatedLabel}</p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0 mt-1">
              {activePanel && (
                <button onClick={closePanel}
                  className="text-xs text-[var(--color-text-faint)] hover:text-[var(--color-text)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors">
                  ปิด panel ✕
                </button>
              )}
              <button onClick={() => load(false)} disabled={refreshing}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-3 py-1.5 rounded-[var(--radius-md)] hover:bg-[var(--color-surface)] transition-colors disabled:opacity-40 border border-[var(--color-border)]">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={refreshing ? 'animate-spin' : ''}>
                  <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
                {refreshing ? 'กำลังโหลด...' : 'รีเฟรช'}
              </button>
            </div>
          </div>

          {loadError && (
            <div className="bg-[var(--color-danger-soft)] border border-[var(--color-danger-soft)] rounded-[var(--radius-lg)] px-4 py-3 text-sm text-[var(--color-danger)] flex items-center gap-3">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              <span className="flex-1">โหลดข้อมูลไม่สำเร็จ: {loadError}</span>
              <button onClick={() => load(false)} className="underline font-medium hover:opacity-80">ลองใหม่</button>
            </div>
          )}

          {/* What needs attention — role-aware, most urgent first */}
          <DashboardActionStrip insights={insights} />

          {/* KPI cards — row 1: revenue & marketing */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
            <KPICard label="ยอดขายจริง" value={`฿${totalActual.toLocaleString()}`} sub={`เป้า ฿${totalTarget.toLocaleString()}`} pct={pct} accent="emerald" icon="baht" active={activePanel === 'sales'} onClick={() => openPanel(activePanel === 'sales' ? null : 'sales')} />
            <KPICard label="Orders วันนี้" value={`฿${ordersInfo.todayRevenue.toLocaleString()}`} sub={`${ordersInfo.todayCount} orders · รอรับ ฿${ordersInfo.pendingRevenue.toLocaleString()}`} accent="indigo" icon="cart" active={activePanel === 'orders'} onClick={() => openPanel(activePanel === 'orders' ? null : 'orders')} />
            <KPICard label="Leads รวม" value={totalLeads.toLocaleString()} sub={`${ads.length} campaigns${closedLeadsInfo.unlinkedCount > 0 ? ` · ${closedLeadsInfo.unlinkedCount} ยังไม่มี Order` : ''}`} accent="blue" icon="trending" active={activePanel === 'leads'} onClick={() => openPanel(activePanel === 'leads' ? null : 'leads')} />
            <KPICard label="Content โพสต์แล้ว" value={`${contentDone} / ${contents.length}`} sub={`รอผลิตอีก ${contentWait} ชิ้น`} accent="violet" icon="edit" active={activePanel === 'contents'} onClick={() => openPanel(activePanel === 'contents' ? null : 'contents')} />
          </div>

          {/* ROI Leaderboard */}
          <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ประสิทธิภาพ</p>
                <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">ROI ต่อ Content</h2>
              </div>
              <button onClick={() => openPanel(activePanel === 'roi' ? null : 'roi')}
                className={`text-xs px-3 py-1.5 rounded-[var(--radius-md)] font-medium transition-[background-color,color] duration-150
                  ${activePanel === 'roi' ? 'bg-[var(--color-accent)] text-white' : 'text-[var(--color-accent-text)] bg-[var(--color-accent-soft)] hover:bg-[var(--color-accent-hover)]'}`}>
                {activePanel === 'roi' ? 'ปิด ✕' : 'ดูทั้งหมด →'}
              </button>
            </div>
            {roiData.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-[var(--color-text-faint)]">
                รัน migration แล้วเพิ่ม Lead พร้อมระบุ content เพื่อดูข้อมูล ROI
              </div>
            ) : (
              <>
                {/* Desktop table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-border-soft)] bg-[var(--color-canvas)]">
                        <th className="text-left px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">#</th>
                        <th className="text-left px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">Content</th>
                        <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">Leads</th>
                        <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">Revenue</th>
                        <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">ต้นทุน</th>
                        <th className="text-right px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] font-ibm">ROI</th>
                      </tr>
                    </thead>
                    <tbody>
                      {roiData.slice(0, 5).map((r, i) => {
                        const roi = Number(r.roi || 0)
                        const roiPct = r.roi_pct !== null ? Number(r.roi_pct) : null
                        const isPositive = roi > 0
                        return (
                          <tr key={r.content_id} className="hover:bg-[var(--color-canvas)]/60 transition-colors last:border-0 border-b border-[var(--color-border-soft)]/60">
                            <td className="px-5 py-3 text-xs text-[var(--color-text-faint)] tabular-nums">{i + 1}</td>
                            <td className="px-4 py-3 max-w-[200px]">
                              <div className="truncate font-medium text-[var(--color-text)]" title={r.title}>{r.title}</div>
                              <div className="text-xs text-[var(--color-text-faint)]">{r.product_id} · {r.type}</div>
                            </td>
                            <td className="px-4 py-3 text-right text-sm tabular-nums text-[var(--color-text-muted)]">
                              {Number(r.total_leads) > 0 ? (
                                <span>{r.closed_leads}<span className="text-[var(--color-text-faint)]">/{r.total_leads}</span></span>
                              ) : <span className="text-[var(--color-text-faint)]">—</span>}
                            </td>
                            <td className="px-4 py-3 text-right text-sm tabular-nums font-medium text-[var(--color-success)]">
                              {Number(r.deal_revenue) > 0 ? `฿${Number(r.deal_revenue).toLocaleString()}` : <span className="text-[var(--color-text-faint)]">—</span>}
                            </td>
                            <td className="px-4 py-3 text-right text-sm tabular-nums text-[var(--color-text-muted)]">
                              {Number(r.total_cost) > 0 ? `฿${Number(r.total_cost).toLocaleString()}` : <span className="text-[var(--color-text-faint)]">—</span>}
                            </td>
                            <td className="px-5 py-3 text-right tabular-nums">
                              {Number(r.total_cost) > 0 ? (
                                <div>
                                  <span className={`text-sm font-bold ${isPositive ? 'text-[var(--color-success)]' : roi < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'}`}>
                                    {roi > 0 ? '+' : ''}฿{roi.toLocaleString()}
                                  </span>
                                  {roiPct !== null && (
                                    <p className={`text-xs ${isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}`}>
                                      {roiPct > 0 ? '+' : ''}{roiPct}%
                                    </p>
                                  )}
                                </div>
                              ) : <span className="text-[var(--color-text-faint)] text-sm">—</span>}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {/* Mobile card list */}
                <div className="md:hidden divide-y divide-[var(--color-border-soft)]">
                  {roiData.slice(0, 5).map((r, i) => {
                    const roi = Number(r.roi || 0)
                    const roiPct = r.roi_pct !== null ? Number(r.roi_pct) : null
                    const isPositive = roi > 0
                    return (
                      <div key={r.content_id} className="px-4 py-3 flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-[var(--color-surface)] text-[var(--color-text-faint)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[var(--color-text)] truncate">{r.title}</p>
                          <p className="text-xs text-[var(--color-text-faint)]">{r.product_id} · {r.type}</p>
                          <div className="flex items-center gap-3 mt-1.5">
                            {Number(r.total_leads) > 0 && (
                              <span className="text-xs text-[var(--color-text-muted)]">{r.closed_leads}/{r.total_leads} leads</span>
                            )}
                            {Number(r.deal_revenue) > 0 && (
                              <span className="text-xs text-[var(--color-success)] font-medium">฿{Number(r.deal_revenue).toLocaleString()}</span>
                            )}
                          </div>
                        </div>
                        {Number(r.total_cost) > 0 && (
                          <div className="shrink-0 text-right">
                            <span className={`text-sm font-bold ${isPositive ? 'text-[var(--color-success)]' : roi < 0 ? 'text-[var(--color-danger)]' : 'text-[var(--color-text-faint)]'}`}>
                              {roi > 0 ? '+' : ''}฿{roi.toLocaleString()}
                            </span>
                            {roiPct !== null && (
                              <p className={`text-xs ${isPositive ? 'text-[var(--color-success)]' : 'text-[var(--color-text-faint)]'}`}>
                                {roiPct > 0 ? '+' : ''}{roiPct}%
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>

          {/* Team Workload */}
          <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ทีม</p>
                <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">ภาระงาน</h2>
              </div>
              <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">{teamWorkload.length} คน</span>
            </div>
            {teamWorkload.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-[var(--color-text-faint)]">ยังไม่มีการมอบหมายงาน</div>
            ) : (
              <div className="divide-y divide-[var(--color-border-soft)]">
                {teamWorkload.map(person => {
                  const isExpanded = expandedPerson === person.id
                  const hasOverdue = person.overdueCount > 0
                  const hasSoon    = person.soonCount > 0
                  return (
                    <div key={person.id}>
                      <button type="button" onClick={() => setExpandedPerson(isExpanded ? null : person.id)}
                        className="w-full flex items-center gap-4 px-5 py-4 hover:bg-[var(--color-canvas)] transition-colors text-left">
                        <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${hasOverdue ? 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]' : hasSoon ? 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]' : 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]'}`}>
                          {person.name[0].toUpperCase()}
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--color-text)]">{person.name}</span>
                            <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-surface)] px-1.5 py-0.5 rounded-md">{person.role}</span>
                            {hasOverdue && <span className="text-xs font-semibold bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 rounded-full">เกิน deadline {person.overdueCount} ชิ้น</span>}
                            {!hasOverdue && hasSoon && <span className="text-xs font-semibold bg-[var(--color-warning-soft)] text-[var(--color-warning)] px-2 py-0.5 rounded-full">ใกล้ deadline {person.soonCount} ชิ้น</span>}
                          </div>
                          {person.contents.length > 0 && (
                            <div className="flex items-center gap-2 mt-1.5">
                              <div className="w-24 h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)]">
                                <div className="h-full rounded-full bg-[var(--color-success)]" style={{ width: `${Math.min(person.doneCount / person.contents.length * 100, 100)}%` }} />
                              </div>
                              <span className="text-xs text-[var(--color-text-faint)]">Content {person.doneCount}/{person.contents.length} เสร็จ</span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end max-w-[120px] sm:max-w-none">
                          {person.contents.length > 0 && <span className="text-xs text-[var(--color-purple)] bg-[var(--color-purple-soft)] px-2 py-1 rounded-[var(--radius-md)] font-medium">{person.contents.length} content</span>}
                          {person.ads.length > 0      && <span className="text-xs text-[var(--color-warning)] bg-[var(--color-warning-soft)] px-2 py-1 rounded-[var(--radius-md)] font-medium">{person.ads.length} ads</span>}
                          {person.products.length > 0 && <span className="text-xs text-[var(--color-info)] bg-[var(--color-info-soft)] px-2 py-1 rounded-[var(--radius-md)] font-medium">{person.products.length} product</span>}
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className={`text-[var(--color-text-faint)] transition-transform shrink-0 ${isExpanded ? 'rotate-180' : ''}`}><polyline points="6 9 12 15 18 9" /></svg>
                        </div>
                      </button>
                      {isExpanded && (
                        <div className="bg-[var(--color-canvas)]/60 border-t border-[var(--color-border-soft)] px-5 py-4 space-y-4">
                          {person.contents.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Content</p>
                              <div className="space-y-2">
                                {person.contents.slice().sort((a: any, b: any) => {
                                  const aO = a.deadline && a.deadline < TODAY ? -1 : 0; const bO = b.deadline && b.deadline < TODAY ? -1 : 0
                                  if (aO !== bO) return aO - bO; if (!a.deadline && b.deadline) return 1; if (a.deadline && !b.deadline) return -1
                                  return (a.deadline || '').localeCompare(b.deadline || '')
                                }).map((c: any) => {
                                  const done = c.status === 'โพสต์แล้ว'; const overdue = !done && c.deadline && c.deadline < TODAY
                                  const daysUntil = !done && c.deadline ? Math.round((new Date(c.deadline).getTime() - TODAY_MS) / 86400000) : null
                                  const soon = !overdue && daysUntil !== null && daysUntil >= 0 && daysUntil <= SOON_DAYS
                                  const daysLate = overdue ? Math.round((TODAY_MS - new Date(c.deadline).getTime()) / 86400000) : 0
                                  return (
                                    <Link key={c.id} href={`/contents?product=${c.product_id}`}
                                      className={`flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-md)] border transition-colors hover:border-[var(--color-accent-soft)] hover:bg-[var(--color-surface-raised)] ${overdue ? 'bg-[var(--color-danger-soft)] border-[var(--color-danger-soft)]' : soon ? 'bg-[var(--color-warning-soft)] border-[var(--color-warning-soft)]' : 'bg-[var(--color-surface-raised)] border-[var(--color-border-soft)]'}`}>
                                      <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-md ${contentStatusStyle[c.status] || 'bg-[var(--color-surface)] text-[var(--color-text-muted)]'}`}>{c.status}</span>
                                      <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{c.product_id}</span>
                                      <span className="text-sm text-[var(--color-text)] flex-1 truncate">{c.title}</span>
                                      <span className="shrink-0 text-xs font-medium ml-auto pl-3 whitespace-nowrap">
                                        {done ? <span className="text-[var(--color-success)]">✓ เสร็จ</span> : overdue ? <span className="text-[var(--color-danger)]">เลย {daysLate} วัน</span> : c.deadline ? <span className={soon ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-faint)]'}>{soon ? `⚡ อีก ${daysUntil} วัน` : new Date(c.deadline).toLocaleDateString('th-TH', { day: '2-digit', month: 'short' })}</span> : <span className="text-[var(--color-text-faint)]">ไม่มี deadline</span>}
                                      </span>
                                    </Link>
                                  )
                                })}
                              </div>
                            </div>
                          )}
                          {person.ads.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Ads</p>
                              <div className="space-y-2">
                                {person.ads.map((a: any) => (
                                  <Link key={a.id} href="/ads" className="flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-accent-soft)] transition-colors">
                                    <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{a.product_id}</span>
                                    <span className="text-sm text-[var(--color-text)] flex-1 truncate">{a.campaign_name}</span>
                                    <span className="text-xs text-[var(--color-text-faint)] shrink-0">{a.month}</span>
                                  </Link>
                                ))}
                              </div>
                            </div>
                          )}
                          {person.products.length > 0 && (
                            <div>
                              <p className="text-xs font-semibold text-[var(--color-text-faint)] uppercase tracking-wide mb-2">Product</p>
                              <div className="space-y-2">
                                {person.products.map((p: any) => (
                                  <Link key={p.id} href="/products" className="flex items-center gap-3 px-3.5 py-2.5 rounded-[var(--radius-md)] border border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-accent-soft)] transition-colors">
                                    <span className="font-mono text-xs text-[var(--color-text-faint)] shrink-0">{p.product_id}</span>
                                    <span className="text-sm text-[var(--color-text)] flex-1">{p.name}</span>
                                    <span className={`text-xs px-2 py-0.5 rounded-md font-medium ${productStatusStyle[p.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{p.status}</span>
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
            )}
          </div>

          {/* Products table */}
          <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">สินค้า</p>
                <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">สถานะทุก Product</h2>
              </div>
              <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">{products.length} รายการ</span>
            </div>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--color-border-soft)] bg-[var(--color-canvas)]">
                    <th className="text-left px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">Product ID</th>
                    <th className="text-left px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">ชื่อสินค้า</th>
                    <th className="text-left px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">แบรนด์</th>
                    <th className="text-left px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">สถานะ</th>
                    <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">เป้า</th>
                    <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">ยอดจริง</th>
                    <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">% สำเร็จ</th>
                    <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">ADS ใช้จริง</th>
                    <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">เหลือวัน</th>
                    <th className="text-right px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-text-faint)] whitespace-nowrap font-ibm">Content</th>
                    <th className="text-right px-5 py-2.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--color-danger)] whitespace-nowrap font-ibm">เกินกำหนด</th>
                  </tr>
                </thead>
                <tbody>
                  {products.length === 0 ? (
                    <EmptyState message="ยังไม่มี Product ในระบบ" />
                  ) : products.map(p => {
                    const s = salesByProduct.get(p.product_id)
                    const c = contentsByProduct.get(p.product_id) || []
                    const adsForProduct = adsByProduct.get(p.product_id) || []
                    const target = Number(s?.sales_target_amount || 0)
                    const actual = Number(s?.actual_sales || 0)
                    const rowPct = target > 0 ? Math.round((actual / target) * 100) : 0
                    const barColor = rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'
                    const adsSpent = adsForProduct.reduce((sum: number, a: any) => sum + Number(a.budget_spent || 0), 0)
                    const overdueContents = c.filter((x: any) => x.status !== 'โพสต์แล้ว' && x.deadline && x.deadline < TODAY)
                    const daysLeft = s?.period_end ? Math.max(0, Math.round((new Date(s.period_end).getTime() - TODAY_MS) / 86400000)) : null
                    const isActive = activePanel === 'product' && activePanelProduct === p.product_id
                    return (
                      <tr key={p.id}
                        onClick={() => openPanel(isActive ? null : 'product', p.product_id)}
                        className={`border-b border-[var(--color-border-soft)]/60 transition-colors cursor-pointer last:border-0
                          ${isActive ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-canvas)]'}`}>
                        <td className="px-5 py-3 font-mono text-xs text-[var(--color-text-faint)]">{p.product_id}</td>
                        <td className="px-4 py-3 font-medium text-[var(--color-text)] max-w-[200px] truncate" title={p.name}>
                          <div className="flex items-center gap-1.5">
                            {p.name}
                            {isActive && <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-[var(--color-accent-text)] shrink-0"><polyline points="9 18 15 12 9 6"/></svg>}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-[var(--color-text-muted)]">{p.brand}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${productStatusStyle[p.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{p.status}</span>
                        </td>
                        <td className="px-4 py-3 text-right text-sm text-[var(--color-text-faint)]">฿{target.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right text-sm font-medium text-[var(--color-text)]">฿{actual.toLocaleString()}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="w-14 h-1.5 rounded-full overflow-hidden bg-[var(--color-surface)]">
                              <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(rowPct, 100)}%` }} />
                            </div>
                            <span className="text-xs text-[var(--color-text-muted)] w-10 text-right tabular-nums">{rowPct}%</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right text-sm tabular-nums text-[var(--color-text-muted)]">
                          {adsSpent > 0 ? `฿${adsSpent.toLocaleString()}` : <span className="text-[var(--color-text-faint)]">—</span>}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {daysLeft !== null
                            ? <span className={`text-xs tabular-nums font-medium ${daysLeft <= 3 ? 'text-[var(--color-danger)]' : daysLeft <= 7 ? 'text-[var(--color-warning)]' : 'text-[var(--color-text-muted)]'}`}>{daysLeft} วัน</span>
                            : <span className="text-[var(--color-text-faint)] text-xs">—</span>}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <span className="text-xs text-[var(--color-text-faint)]">
                            {c.filter((x: any) => x.status === 'โพสต์แล้ว').length}/{c.length}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {overdueContents.length > 0
                            ? <span className="text-xs font-semibold text-[var(--color-danger)] bg-[var(--color-danger-soft)] px-2 py-0.5 rounded-md">{overdueContents.length} ชิ้น</span>
                            : <span className="text-xs text-[var(--color-success)]">✓</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {/* Mobile card list */}
            <div className="md:hidden divide-y divide-[var(--color-border-soft)]">
              {products.length === 0 ? (
                <p className="px-5 py-8 text-center text-sm text-[var(--color-text-faint)]">ยังไม่มี Product ในระบบ</p>
              ) : products.map(p => {
                const s = salesByProduct.get(p.product_id)
                const c = contentsByProduct.get(p.product_id) || []
                const adsForProduct = adsByProduct.get(p.product_id) || []
                const target = Number(s?.sales_target_amount || 0)
                const actual = Number(s?.actual_sales || 0)
                const rowPct = target > 0 ? Math.round((actual / target) * 100) : 0
                const barColor = rowPct >= 80 ? 'bg-[var(--color-success)]' : rowPct >= 40 ? 'bg-[var(--color-warning)]' : 'bg-[var(--color-info)]'
                const adsSpent = adsForProduct.reduce((sum: number, a: any) => sum + Number(a.budget_spent || 0), 0)
                const TODAY_STR = todayStr()
                const overdueContents = c.filter((x: any) => x.status !== 'โพสต์แล้ว' && x.deadline && x.deadline < TODAY_STR)
                const daysLeft = s?.period_end ? Math.max(0, Math.round((new Date(s.period_end).getTime() - TODAY_MS) / 86400000)) : null
                const isActive = activePanel === 'product' && activePanelProduct === p.product_id
                return (
                  <button key={p.id} type="button"
                    onClick={() => openPanel(isActive ? null : 'product', p.product_id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors ${isActive ? 'bg-[var(--color-accent-soft)]' : 'hover:bg-[var(--color-canvas)]'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs text-[var(--color-text-faint)]">{p.product_id}</span>
                          <span className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium ${productStatusStyle[p.status] || 'bg-[var(--color-surface)] text-[var(--color-text-faint)]'}`}>{p.status}</span>
                          {overdueContents.length > 0 && (
                            <span className="text-xs font-semibold text-[var(--color-danger)] bg-[var(--color-danger-soft)] px-2 py-0.5 rounded-md">เกิน {overdueContents.length}</span>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-[var(--color-text)] mt-1 truncate">{p.name}</p>
                        {p.brand && <p className="text-xs text-[var(--color-text-faint)]">{p.brand}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-semibold text-[var(--color-text)]">฿{actual.toLocaleString()}</p>
                        <p className="text-xs text-[var(--color-text-faint)]">{rowPct}% ของเป้า</p>
                      </div>
                    </div>
                    <div className="mt-2.5">
                      <div className="w-full h-1 rounded-full overflow-hidden bg-[var(--color-surface)]">
                        <div className={`h-full rounded-full ${barColor}`} style={{ width: `${Math.min(rowPct, 100)}%` }} />
                      </div>
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-xs text-[var(--color-text-faint)]">
                      <span>Content {c.filter((x: any) => x.status === 'โพสต์แล้ว').length}/{c.length}</span>
                      {adsSpent > 0 && <span>ADS ฿{adsSpent.toLocaleString()}</span>}
                      {daysLeft !== null && <span className={daysLeft <= 3 ? 'text-[var(--color-danger)] font-medium' : daysLeft <= 7 ? 'text-[var(--color-warning)] font-medium' : ''}>เหลือ {daysLeft} วัน</span>}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* My Tasks */}
          <div className="bg-[var(--color-surface-raised)] rounded-[var(--radius-lg)] border border-[var(--color-border-soft)] overflow-hidden shadow-[var(--shadow-sm)]">
            <div className="px-5 py-4 border-b border-[var(--color-border-soft)] flex items-center justify-between">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-widest text-[var(--color-text-faint)] font-ibm mb-1">ของฉัน</p>
                <h2 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">งานของฉัน</h2>
              </div>
              <span className="text-xs text-[var(--color-text-faint)] bg-[var(--color-canvas)] px-2.5 py-1 rounded-[var(--radius-sm)] border border-[var(--color-border-soft)]">{myTasks.totalTasks} รายการ</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4">
              <Link href="/contents"
                className="p-5 rounded-[var(--radius-lg)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 block bg-[var(--color-purple-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-purple)] font-ibm mb-3">Content ที่รับผิดชอบ</p>
                <p className="text-3xl font-semibold text-[var(--color-text)] leading-none font-ibm">{myTasks.myContents.length}</p>
                <div className="flex gap-3 mt-3 flex-wrap">
                  <span className="text-xs text-[var(--color-success)] font-medium">โพสต์แล้ว {myTasks.myDone}</span>
                  <span className="text-xs text-[var(--color-info)] font-medium">กำลังทำ {myTasks.myInProgress}</span>
                  <span className="text-xs text-[var(--color-text-faint)]">รอผลิต {myTasks.myWaiting}</span>
                </div>
              </Link>
              <Link href="/ads"
                className="p-5 rounded-[var(--radius-lg)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 block bg-[var(--color-warning-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-warning)] font-ibm mb-3">Ads ที่ดูแล</p>
                <p className="text-3xl font-semibold text-[var(--color-text)] leading-none font-ibm">{myTasks.myAds.length}</p>
                <p className="text-xs text-[var(--color-text-faint)] mt-3">campaigns</p>
              </Link>
              <Link href="/products"
                className="p-5 rounded-[var(--radius-lg)] hover:shadow-[var(--shadow-md)] hover:-translate-y-0.5 transition-[transform,box-shadow] duration-200 block bg-[var(--color-success-soft)]">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--color-success)] font-ibm mb-3">Product ที่ดูแล</p>
                <p className="text-3xl font-semibold text-[var(--color-text)] leading-none font-ibm">{myTasks.myProducts.length}</p>
                <p className="text-xs text-[var(--color-text-faint)] mt-3">products</p>
              </Link>
            </div>
          </div>

        </div>
      </div>

      {/* ── Detail Panel ── */}
      {activePanel && (
        <div
          className="fixed inset-0 md:inset-auto md:top-0 md:right-0 md:h-dvh md:w-[380px] bg-[var(--color-surface-raised)] border-l border-[var(--color-border)] shadow-[var(--shadow-lg)] z-40 flex flex-col overflow-hidden"
          style={{ top: 'var(--mobile-header-height, 56px)' }}
        >
          {/* Panel header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border-soft)] shrink-0">
            <h3 className="text-[13px] font-semibold text-[var(--color-text)] font-ibm">{panelTitles[activePanel]}</h3>
            <div className="flex items-center gap-2">
              {activePanel === 'product' && activePanelProduct && (
                <Link href={`/contents?product=${activePanelProduct}`}
                  className="text-xs text-[var(--color-accent-text)] hover:underline">ดู Content →</Link>
              )}
              {activePanel === 'sales'    && <Link href="/sales"    className="text-xs text-[var(--color-accent-text)] hover:underline">ดูทั้งหมด →</Link>}
              {activePanel === 'ads'      && <Link href="/ads"      className="text-xs text-[var(--color-accent-text)] hover:underline">ดูทั้งหมด →</Link>}
              {activePanel === 'leads'    && <Link href="/leads"    className="text-xs text-[var(--color-accent-text)] hover:underline">ดูทั้งหมด →</Link>}
              {activePanel === 'contents' && <Link href="/contents" className="text-xs text-[var(--color-accent-text)] hover:underline">ดูทั้งหมด →</Link>}
              {activePanel === 'roi'      && <Link href="/leads"    className="text-xs text-[var(--color-accent-text)] hover:underline">ดู Leads →</Link>}
              <button onClick={closePanel}
                className="size-7 flex items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-text-faint)] hover:text-[var(--color-text)] hover:bg-[var(--color-canvas)] active:scale-[0.88] transition-[transform,background-color,color] duration-150 ml-1">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          </div>
          {/* Panel body */}
          <div className="flex-1 overflow-y-auto px-5 py-5">
            {PanelContent()}
          </div>
        </div>
      )}
    </div>
  )
}

function KPICard({ label, value, sub, pct, accent, icon, active, onClick }: {
  label: string; value: string; sub: string; pct?: number
  accent: 'emerald' | 'amber' | 'blue' | 'violet' | 'indigo'; icon: 'baht' | 'ads' | 'trending' | 'edit' | 'cart'
  active: boolean; onClick: () => void
}) {
  const accentMap: Record<string, { bar: string; bg: string; fg: string }> = {
    emerald: { bar: V.success,     bg: V.successSoft, fg: V.success },
    amber:   { bar: V.warning,     bg: V.warningSoft, fg: V.warning },
    blue:    { bar: V.info,        bg: V.infoSoft,    fg: V.info },
    violet:  { bar: V.purple,      bg: V.purpleSoft,  fg: V.purple },
    indigo:  { bar: V.accent,      bg: V.accentSoft,  fg: V.accentText },
  }
  const a = accentMap[accent]
  const barColor = pct !== undefined
    ? (pct >= 80 ? V.success : pct >= 40 ? V.warning : V.info)
    : a.bar

  return (
    <button
      type="button"
      onClick={onClick}
      className={`
        text-left rounded-[var(--radius-lg)] border p-5 w-full relative overflow-hidden
        hover:-translate-y-0.5 hover:shadow-[var(--shadow-md)] active:scale-[0.98]
        transition-[transform,box-shadow,border-color,background-color] duration-150 cursor-pointer
        ${active
          ? 'border-[var(--color-accent)] shadow-[var(--shadow-sm)] bg-[var(--color-surface-raised)]'
          : 'border-[var(--color-border-soft)] bg-[var(--color-surface-raised)] hover:border-[var(--color-border)] hover:bg-[var(--color-surface)]'
        }
      `}
    >
      {/* Top accent stripe — 2px taller on active */}
      <div
        className={`absolute top-0 left-0 right-0 rounded-t-[var(--radius-lg)] transition-all duration-200 ${active ? 'h-[4px]' : 'h-[3px]'}`}
        style={{ backgroundColor: a.bar }}
      />

      {/* Label + icon */}
      <div className="flex items-start justify-between mb-4 mt-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide font-ibm" style={{ color: V.textFaint }}>{label}</p>
        <div
          className="size-7 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0"
          style={{ backgroundColor: a.bg }}
        >
          {icon === 'baht'     && <span className="text-xs font-bold font-ibm" style={{ color: a.fg }}>฿</span>}
          {icon === 'ads'      && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/></svg>}
          {icon === 'trending' && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>}
          {icon === 'edit'     && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>}
          {icon === 'cart'     && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>}
        </div>
      </div>

      {/* Value */}
      <p className="text-[22px] font-semibold leading-none font-ibm tabular-nums" style={{ color: V.text }}>{value}</p>
      <p className="text-xs mt-2 leading-relaxed" style={{ color: V.textFaint }}>{sub}</p>

      {/* Progress bar */}
      {pct !== undefined && (
        <div className="mt-3.5">
          <div className="w-full h-1 rounded-full overflow-hidden" style={{ backgroundColor: V.borderSoft }}>
            <div
              className="h-full rounded-full transition-[width] duration-700 ease-out"
              style={{ width: `${Math.min(pct, 100)}%`, backgroundColor: barColor }}
            />
          </div>
          <p className="text-[10px] font-semibold mt-1.5 font-ibm tabular-nums" style={{ color: V.textFaint }}>{pct}% ของเป้า</p>
        </div>
      )}

      {/* Active indicator chevron */}
      {active && (
        <div className="absolute bottom-3 right-3 opacity-50">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={a.fg} strokeWidth="2.5" strokeLinecap="round">
            <polyline points="9 18 15 12 9 6"/>
          </svg>
        </div>
      )}
    </button>
  )
}

function Loading() {
  return (
    <div className="p-4 md:p-6 space-y-4 md:space-y-6">
      {/* Header skeleton */}
      <div className="space-y-1.5">
        <div className="h-2.5 skeleton rounded w-16" />
        <div className="h-6 skeleton rounded w-28" />
      </div>
      {/* KPI cards skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="rounded-[var(--radius-lg)] h-32 border overflow-hidden"
            style={{ backgroundColor: V.surfaceRaised, borderColor: V.borderSoft }}
          >
            <div className="h-[3px] skeleton w-full" />
            <div className="p-5 space-y-3">
              <div className="h-2.5 skeleton rounded w-20" />
              <div className="h-6 skeleton rounded w-24" />
              <div className="h-2 skeleton rounded w-full" />
            </div>
          </div>
        ))}
      </div>
      {/* Table skeleton */}
      <div
        className="rounded-[var(--radius-lg)] h-56 skeleton border"
        style={{ borderColor: V.borderSoft }}
      />
      <div
        className="rounded-[var(--radius-lg)] h-64 skeleton border"
        style={{ borderColor: V.borderSoft }}
      />
    </div>
  )
}
