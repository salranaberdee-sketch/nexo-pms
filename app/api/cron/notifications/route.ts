/**
 * GET /api/cron/notifications
 * Phase 8: Cron endpoint for automated notification checks
 *
 * Scheduled tasks:
 * - Content deadlines (due within 24h, overdue)
 * - Ad campaigns ending soon (within 3 days)
 * - Ad budget low (<10% remaining)
 * - Sales target behind schedule
 *
 * Auth: requires `Authorization: Bearer <CRON_SECRET>` (Vercel Cron sends this
 * automatically). Fails closed when CRON_SECRET is not configured.
 * Runs with the service-role client because there is no user session.
 * Repeat sends are suppressed by the engine's per-event dedupe window.
 */

import { NextRequest, NextResponse } from 'next/server'
import { todayStr, addDaysStr } from '@/lib/utils'
import { createAdminClient, hasCronSecret } from '@/lib/supabase-server'
import {
  notifyContentDeadlineSoon,
  notifyContentDeadlineMissed,
  notifyAdCampaignEnding,
  notifyAdBudgetLow,
  notifySalesTargetMissed,
} from '@/lib/notification-helpers'

export async function GET(request: NextRequest) {
  if (!hasCronSecret(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const supabase = createAdminClient()
    const now = new Date()
    // deadline / end_date / period_* are DATE columns, so compare against the
    // Bangkok calendar date as plain strings. Comparing with a UTC timestamp made
    // "due today" count as overdue from 08:00 Thai time.
    const today = todayStr()
    const tomorrow = addDaysStr(today, 1)
    const threeDaysLater = addDaysStr(today, 3)

    const results = {
      contentDeadlineSoon: 0,
      contentDeadlineMissed: 0,
      adCampaignEnding: 0,
      adBudgetLow: 0,
      salesTargetBehind: 0,
    }

    // 1. Content deadlines (due within 24h, not yet posted)
    const { data: contentsDueSoon } = await supabase
      .from('contents')
      .select('id, title, deadline, assigned_to_id')
      .lte('deadline', tomorrow)
      .gte('deadline', today)
      .not('status', 'in', '(โพสต์แล้ว)')

    for (const content of contentsDueSoon ?? []) {
      if (!content.assigned_to_id) continue
      await notifyContentDeadlineSoon({
        contentId: content.id,
        title: content.title,
        deadline: content.deadline,
        recipientId: content.assigned_to_id,
      })
      results.contentDeadlineSoon++
    }

    // 2. Content deadlines missed (overdue, not posted)
    const { data: contentsOverdue } = await supabase
      .from('contents')
      .select('id, title, deadline, assigned_to_id')
      .lt('deadline', today)
      .not('status', 'in', '(โพสต์แล้ว)')

    for (const content of contentsOverdue ?? []) {
      if (!content.assigned_to_id) continue
      await notifyContentDeadlineMissed({
        contentId: content.id,
        title: content.title,
        deadline: content.deadline,
        recipientId: content.assigned_to_id,
      })
      results.contentDeadlineMissed++
    }

    // 3. Ad campaigns ending within 3 days
    const { data: adsEndingSoon } = await supabase
      .from('ads')
      .select('id, campaign_name, end_date, managed_by_id')
      .lte('end_date', threeDaysLater)
      .gte('end_date', today)

    for (const ad of adsEndingSoon ?? []) {
      if (!ad.managed_by_id) continue
      await notifyAdCampaignEnding({
        adId: ad.id,
        campaignName: ad.campaign_name,
        endDate: ad.end_date,
        recipientId: ad.managed_by_id,
      })
      results.adCampaignEnding++
    }

    // 4. Ad budget low (<10% remaining)
    const { data: adsWithBudget } = await supabase
      .from('ads')
      .select('id, campaign_name, budget_allocated, budget_spent, managed_by_id')
      .gt('budget_allocated', 0)

    for (const ad of adsWithBudget ?? []) {
      if (!ad.managed_by_id) continue
      const remaining = ad.budget_allocated - (ad.budget_spent ?? 0)
      const percentRemaining = (remaining / ad.budget_allocated) * 100
      if (percentRemaining < 10 && percentRemaining > 0) {
        await notifyAdBudgetLow({
          adId: ad.id,
          campaignName: ad.campaign_name,
          budgetRemaining: remaining,
          recipientId: ad.managed_by_id,
        })
        results.adBudgetLow++
      }
    }

    // 5. Sales target behind schedule (period active, actual < 80% of expected-to-date)
    //    Recipient = owner of the product (sales rows have no owner of their own).
    const { data: salesPeriods } = await supabase
      .from('sales')
      .select('id, product_id, period_start, period_end, sales_target_amount, actual_sales')
      .lte('period_start', today)
      .gte('period_end', today)

    const productIds = [...new Set((salesPeriods ?? []).map((s: { product_id: string }) => s.product_id))]
    const ownerByProduct = new Map<string, string>()
    if (productIds.length > 0) {
      const { data: products } = await supabase
        .from('products')
        .select('product_id, owner_id')
        .in('product_id', productIds)
      for (const p of products ?? []) {
        if (p.owner_id) ownerByProduct.set(p.product_id, p.owner_id)
      }
    }

    for (const sale of salesPeriods ?? []) {
      const ownerId = ownerByProduct.get(sale.product_id)
      if (!ownerId || !sale.sales_target_amount) continue

      // Day-based progress (period_end is inclusive, so a one-day period has 1 day)
      const DAY = 86400000
      const periodStart = Date.parse(sale.period_start)
      const total = Date.parse(sale.period_end) - periodStart + DAY
      if (total <= 0) continue
      const ratio = Math.min(1, (Date.parse(today) - periodStart + DAY) / total)

      const expectedActual = sale.sales_target_amount * ratio
      if ((sale.actual_sales ?? 0) < expectedActual * 0.8) {
        await notifySalesTargetMissed({
          salesId: sale.id,
          productId: sale.product_id,
          target: sale.sales_target_amount,
          actual: sale.actual_sales ?? 0,
          recipientId: ownerId,
        })
        results.salesTargetBehind++
      }
    }

    return NextResponse.json({ success: true, timestamp: now.toISOString(), results })
  } catch (err) {
    console.error('[Cron] Notification check failed:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
