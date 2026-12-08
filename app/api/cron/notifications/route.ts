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
 * Deploy: Vercel Cron (vercel.json) or external cron service
 * Frequency: Every 1 hour
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase'
import { notifyContentDeadlineSoon, notifyContentDeadlineMissed } from '@/lib/notification-helpers'
import { notifyAdCampaignEnding, notifyAdBudgetLow } from '@/lib/notification-helpers'
import { notifySalesTargetMissed } from '@/lib/notification-helpers'

export async function GET(request: NextRequest) {
  try {
    // Verify cron authorization (Vercel Cron secret or API key)
    const authHeader = request.headers.get('authorization')
    const cronSecret = process.env.CRON_SECRET

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const supabase = createClient()
    const now = new Date()
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const threeDaysLater = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)

    const results = {
      contentDeadlineSoon: 0,
      contentDeadlineMissed: 0,
      adCampaignEnding: 0,
      adBudgetLow: 0,
      salesTargetBehind: 0,
    }

    // 1. Content deadlines (due within 24h, not yet completed)
    const { data: contentsDueSoon } = await supabase
      .from('contents')
      .select('*')
      .lte('deadline', tomorrow.toISOString())
      .gte('deadline', now.toISOString())
      .not('status', 'in', '(โพสต์แล้ว)')

    if (contentsDueSoon) {
      for (const content of contentsDueSoon) {
        if (content.assigned_to_id) {
          await notifyContentDeadlineSoon({
            contentId: content.id,
            title: content.title,
            deadline: content.deadline,
            recipientId: content.assigned_to_id,
          })
          results.contentDeadlineSoon++
        }
      }
    }

    // 2. Content deadlines missed (overdue, not completed)
    const { data: contentsOverdue } = await supabase
      .from('contents')
      .select('*')
      .lt('deadline', now.toISOString())
      .not('status', 'in', '(โพสต์แล้ว)')

    if (contentsOverdue) {
      for (const content of contentsOverdue) {
        if (content.assigned_to_id) {
          await notifyContentDeadlineMissed({
            contentId: content.id,
            title: content.title,
            deadline: content.deadline,
            recipientId: content.assigned_to_id,
          })
          results.contentDeadlineMissed++
        }
      }
    }

    // 3. Ad campaigns ending within 3 days
    const { data: adsEndingSoon } = await supabase
      .from('ads')
      .select('*')
      .lte('end_date', threeDaysLater.toISOString())
      .gte('end_date', now.toISOString())

    if (adsEndingSoon) {
      for (const ad of adsEndingSoon) {
        if (ad.managed_by_id) {
          await notifyAdCampaignEnding({
            adId: ad.id,
            campaignName: ad.campaign_name,
            endDate: ad.end_date,
            recipientId: ad.managed_by_id,
          })
          results.adCampaignEnding++
        }
      }
    }

    // 4. Ad budget low (<10% remaining)
    const { data: adsLowBudget } = await supabase
      .from('ads')
      .select('*')
      .gt('budget_allocated', 0)

    if (adsLowBudget) {
      for (const ad of adsLowBudget) {
        const remaining = ad.budget_allocated - ad.budget_spent
        const percentRemaining = (remaining / ad.budget_allocated) * 100

        if (percentRemaining < 10 && percentRemaining > 0 && ad.managed_by_id) {
          await notifyAdBudgetLow({
            adId: ad.id,
            campaignName: ad.campaign_name,
            budgetRemaining: remaining,
            recipientId: ad.managed_by_id,
          })
          results.adBudgetLow++
        }
      }
    }

    // 5. Sales target behind schedule (period active, actual < target × time_elapsed_ratio)
    const { data: salesPeriods } = await supabase
      .from('sales')
      .select('*')
      .lte('period_start', now.toISOString())
      .gte('period_end', now.toISOString())

    if (salesPeriods) {
      for (const sale of salesPeriods) {
        const periodStart = new Date(sale.period_start).getTime()
        const periodEnd = new Date(sale.period_end).getTime()
        const elapsed = now.getTime() - periodStart
        const total = periodEnd - periodStart
        const ratio = elapsed / total

        const expectedActual = sale.sales_target_amount * ratio
        if (sale.actual_sales < expectedActual * 0.8) {
          // Behind by >20%
          await notifySalesTargetMissed({
            salesId: sale.id,
            productId: sale.product_id,
            target: sale.sales_target_amount,
            actual: sale.actual_sales,
            recipientId: sale.created_by || '', // TODO: add sales owner field
          })
          results.salesTargetBehind++
        }
      }
    }

    return NextResponse.json({
      success: true,
      timestamp: now.toISOString(),
      results,
    })
  } catch (err) {
    console.error('[Cron] Notification check failed:', err)
    return NextResponse.json(
      { error: 'Internal server error', details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    )
  }
}
