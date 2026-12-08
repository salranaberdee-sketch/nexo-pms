/**
 * lib/insights.ts — "what needs attention right now", computed from data the
 * dashboard already loads. Pure functions, no I/O: easy to test and reuse.
 *
 * Each rule produces at most one Insight. Rules are role-aware:
 *   - everyone sees their own work (overdue, due soon, waiting for their approval)
 *   - admin/manager also see team-wide problems (stuck approvals, unassigned work,
 *     budgets, sales pace)
 * Insights are sorted by severity, then by how many items they cover.
 */

export type InsightSeverity = 'critical' | 'warning' | 'info'

export interface Insight {
  key:      string
  severity: InsightSeverity
  title:    string
  detail:   string
  href:     string
  count:    number
  /** Short label for the action button */
  action:   string
}

export interface InsightContent {
  id: number
  title: string
  status: string
  deadline: string | null
  scheduled_post_date?: string | null
  assigned_to_id: string | null
  producer_id: string | null
  approver_id: string | null
  poster_id: string | null
  extra_approver_ids?: string[] | null
}

export interface InsightAd {
  id: number
  campaign_name: string
  budget_allocated: number | string | null
  budget_spent: number | string | null
  end_date?: string | null
  managed_by_id: string | null
}

export interface InsightSale {
  product_id: string
  period_start: string
  period_end: string
  sales_target_amount: number | string | null
  actual_sales: number | string | null
}

export interface InsightProduct {
  product_id: string
  name: string
  owner_id: string | null
  extra_owner_ids?: string[] | null
}

export interface InsightInput {
  me: { id: string; role: string }
  today: string // YYYY-MM-DD, local (Asia/Bangkok)
  contents: InsightContent[]
  ads: InsightAd[]
  sales: InsightSale[]
  products: InsightProduct[]
  unlinkedClosedLeads: number
  pendingPayments: { count: number; amount: number }
}

const DONE = 'โพสต์แล้ว'
const WAITING_APPROVAL = 'รออนุมัติ'
const SCHEDULED = 'กำหนดโพสต์'
const BUDGET_WARN_RATIO = 0.9
const ENDING_SOON_DAYS = 3
const SALES_PACE_WARN = 0.8 // actual below 80% of the expected-to-date pace

const SEVERITY_ORDER: Record<InsightSeverity, number> = { critical: 0, warning: 1, info: 2 }

function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function daysBetween(from: string, to: string): number {
  return Math.round((new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime()) / 86_400_000)
}

function num(v: number | string | null | undefined): number {
  const n = Number(v ?? 0)
  return Number.isFinite(n) ? n : 0
}

function sample(titles: string[], max = 2): string {
  const head = titles.slice(0, max).join(', ')
  return titles.length > max ? `${head} +${titles.length - max}` : head
}

function baht(n: number): string {
  return `฿${Math.round(n).toLocaleString('th-TH')}`
}

function holdsRole(c: InsightContent, id: string): boolean {
  return c.assigned_to_id === id || c.producer_id === id || c.approver_id === id || c.poster_id === id
}

function isApprover(c: InsightContent, id: string): boolean {
  return c.approver_id === id || (c.extra_approver_ids ?? []).includes(id)
}

export function buildInsights(input: InsightInput): Insight[] {
  const { me, today, contents, ads, sales, products } = input
  const canManage = me.role === 'admin' || me.role === 'manager'
  const tomorrow = addDays(today, 1)
  const out: Insight[] = []

  const open = contents.filter(c => c.status !== DONE)
  const mine = open.filter(c => holdsRole(c, me.id))

  // ── My work ────────────────────────────────────────────────────────────────
  const myOverdue = mine.filter(c => c.deadline && c.deadline < today && c.status !== WAITING_APPROVAL)
  if (myOverdue.length) {
    out.push({
      key: 'my-overdue', severity: 'critical', count: myOverdue.length,
      title: `งานของฉันเลยกำหนด ${myOverdue.length} ชิ้น`,
      detail: sample(myOverdue.map(c => c.title)),
      href: '/my-tasks', action: 'เปิดงาน',
    })
  }

  const myApprovals = open.filter(c => c.status === WAITING_APPROVAL && isApprover(c, me.id))
  if (myApprovals.length) {
    out.push({
      key: 'my-approvals', severity: 'critical', count: myApprovals.length,
      title: `รอคุณอนุมัติ ${myApprovals.length} ชิ้น`,
      detail: sample(myApprovals.map(c => c.title)),
      href: '/my-tasks', action: 'ตรวจงาน',
    })
  }

  const myPostToday = open.filter(c =>
    c.status === SCHEDULED && c.scheduled_post_date && c.scheduled_post_date <= today &&
    (c.poster_id === me.id || (!c.poster_id && c.producer_id === me.id)),
  )
  if (myPostToday.length) {
    out.push({
      key: 'my-post-today', severity: 'warning', count: myPostToday.length,
      title: `ต้องโพสต์วันนี้ ${myPostToday.length} ชิ้น`,
      detail: sample(myPostToday.map(c => c.title)),
      href: '/my-tasks', action: 'โพสต์',
    })
  }

  const myDueSoon = mine.filter(c => c.deadline && c.deadline >= today && c.deadline <= tomorrow)
  if (myDueSoon.length) {
    const dueToday = myDueSoon.filter(c => c.deadline === today).length
    out.push({
      key: 'my-due-soon', severity: 'warning', count: myDueSoon.length,
      title: dueToday
        ? `ครบกำหนดวันนี้ ${dueToday} ชิ้น${myDueSoon.length > dueToday ? ` · พรุ่งนี้ ${myDueSoon.length - dueToday}` : ''}`
        : `ครบกำหนดพรุ่งนี้ ${myDueSoon.length} ชิ้น`,
      detail: sample(myDueSoon.map(c => c.title)),
      href: '/my-tasks', action: 'ดูงาน',
    })
  }

  // ── Team-wide (admin / manager) ───────────────────────────────────────────
  if (canManage) {
    const stuck = open.filter(c => c.status === WAITING_APPROVAL && !c.approver_id && !(c.extra_approver_ids ?? []).length)
    if (stuck.length) {
      out.push({
        key: 'no-approver', severity: 'critical', count: stuck.length,
        title: `${stuck.length} ชิ้นรออนุมัติแต่ไม่มีผู้อนุมัติ`,
        detail: `งานจะค้างจนกว่าจะกำหนดผู้อนุมัติ — ${sample(stuck.map(c => c.title))}`,
        href: '/contents', action: 'กำหนดคน',
      })
    }

    const teamOverdue = open.filter(c => c.deadline && c.deadline < today && !holdsRole(c, me.id))
    if (teamOverdue.length) {
      out.push({
        key: 'team-overdue', severity: 'warning', count: teamOverdue.length,
        title: `Content ทีมเลยกำหนด ${teamOverdue.length} ชิ้น`,
        detail: sample(teamOverdue.map(c => c.title)),
        href: '/my-tasks?tab=team', action: 'ดูทีม',
      })
    }

    const unassigned = open.filter(c => !c.producer_id && !c.assigned_to_id)
    if (unassigned.length) {
      out.push({
        key: 'unassigned', severity: 'info', count: unassigned.length,
        title: `Content ยังไม่มีผู้รับผิดชอบ ${unassigned.length} ชิ้น`,
        detail: sample(unassigned.map(c => c.title)),
        href: '/contents', action: 'มอบหมาย',
      })
    }
  }

  // ── Ads ────────────────────────────────────────────────────────────────────
  const relevantAds = canManage ? ads : ads.filter(a => a.managed_by_id === me.id)
  const nearlySpent = relevantAds.filter(a => {
    const alloc = num(a.budget_allocated)
    return alloc > 0 && num(a.budget_spent) / alloc >= BUDGET_WARN_RATIO
  })
  if (nearlySpent.length) {
    const over = nearlySpent.filter(a => num(a.budget_spent) > num(a.budget_allocated)).length
    out.push({
      key: 'ads-budget', severity: over ? 'critical' : 'warning', count: nearlySpent.length,
      title: over
        ? `แคมเปญใช้งบเกิน ${over} รายการ`
        : `แคมเปญใช้งบเกิน 90% แล้ว ${nearlySpent.length} รายการ`,
      detail: sample(nearlySpent.map(a => a.campaign_name)),
      href: '/ads', action: 'ดูแคมเปญ',
    })
  }

  const endingSoon = relevantAds.filter(a =>
    a.end_date && a.end_date >= today && daysBetween(today, a.end_date) <= ENDING_SOON_DAYS,
  )
  if (endingSoon.length) {
    out.push({
      key: 'ads-ending', severity: 'info', count: endingSoon.length,
      title: `แคมเปญจะจบภายใน ${ENDING_SOON_DAYS} วัน ${endingSoon.length} รายการ`,
      detail: sample(endingSoon.map(a => a.campaign_name)),
      href: '/ads', action: 'วางแผนต่อ',
    })
  }

  // ── Sales pace (only active periods; ignores history) ────────────────────
  const ownerOf = new Map(products.map(p => [p.product_id, p]))
  const behind = sales.filter(s => {
    if (!(s.period_start <= today && today <= s.period_end)) return false
    const target = num(s.sales_target_amount)
    if (target <= 0) return false
    const p = ownerOf.get(s.product_id)
    const isMine = p && (p.owner_id === me.id || (p.extra_owner_ids ?? []).includes(me.id))
    if (!canManage && !isMine) return false
    const total = daysBetween(s.period_start, s.period_end) + 1
    const elapsed = daysBetween(s.period_start, today) + 1
    const expected = target * Math.min(1, elapsed / total)
    return num(s.actual_sales) < expected * SALES_PACE_WARN
  })
  if (behind.length) {
    const gap = behind.reduce((sum, s) => {
      const total = daysBetween(s.period_start, s.period_end) + 1
      const elapsed = daysBetween(s.period_start, today) + 1
      return sum + Math.max(0, num(s.sales_target_amount) * Math.min(1, elapsed / total) - num(s.actual_sales))
    }, 0)
    out.push({
      key: 'sales-behind', severity: 'warning', count: behind.length,
      title: `ยอดขายตามหลังเป้า ${behind.length} สินค้า`,
      detail: `ขาดจากที่ควรได้ ณ วันนี้ ${baht(gap)} — ${sample(behind.map(s => ownerOf.get(s.product_id)?.name || s.product_id))}`,
      href: '/sales', action: 'ดูยอด',
    })
  }

  // ── Money loose ends ──────────────────────────────────────────────────────
  if (canManage && input.unlinkedClosedLeads > 0) {
    out.push({
      key: 'unlinked-leads', severity: 'info', count: input.unlinkedClosedLeads,
      title: `${input.unlinkedClosedLeads} Leads ปิดการขายแต่ยังไม่บันทึกยอด`,
      detail: 'ยอดขายจริงจะต่ำกว่าความเป็นจริงจนกว่าจะบันทึก',
      href: '/leads', action: 'บันทึกยอด',
    })
  }

  if (canManage && input.pendingPayments.count > 0) {
    out.push({
      key: 'pending-payments', severity: 'info', count: input.pendingPayments.count,
      title: `รอรับชำระ ${input.pendingPayments.count} orders`,
      detail: `ยอดค้างรับ ${baht(input.pendingPayments.amount)}`,
      href: '/orders', action: 'ติดตาม',
    })
  }

  return out.sort((a, b) =>
    SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] || b.count - a.count,
  )
}
