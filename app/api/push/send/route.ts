/**
 * POST /api/push/send
 * Send push notification to user(s)
 * Called internally by notification-engine when channel includes 'push'
 */

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase'
import * as webpush from 'web-push'

// Configure web-push with VAPID keys
const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY!

webpush.setVapidDetails(
  'mailto:admin@nexo.dev',
  vapidPublicKey,
  vapidPrivateKey
)

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { userId, title, body: messageBody, url } = body

    if (!userId || !title) {
      return NextResponse.json(
        { error: 'Missing userId or title' },
        { status: 400 }
      )
    }

    const supabase = createClient()

    // Get user's push subscriptions
    const { data: subscriptions, error } = await supabase
      .from('notification_push_subscriptions')
      .select('*')
      .eq('user_id', userId)

    if (error) {
      console.error('[Push] Fetch subscriptions error:', error)
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    if (!subscriptions || subscriptions.length === 0) {
      return NextResponse.json(
        { success: true, sent: 0, message: 'No subscriptions found' }
      )
    }

    // Send push to all user subscriptions
    const payload = JSON.stringify({ title, body: messageBody, url })
    const results = await Promise.allSettled(
      subscriptions.map(async (sub: any) => {
        const pushSubscription = {
          endpoint: sub.endpoint,
          keys: {
            p256dh: sub.p256dh,
            auth: sub.auth,
          },
        }

        try {
          await webpush.sendNotification(pushSubscription, payload)
          // Update last_used_at
          await supabase
            .from('notification_push_subscriptions')
            .update({ last_used_at: new Date().toISOString() })
            .eq('id', sub.id)
          return { success: true }
        } catch (err: any) {
          // If subscription is invalid/expired, delete it
          if (err.statusCode === 410 || err.statusCode === 404) {
            await supabase
              .from('notification_push_subscriptions')
              .delete()
              .eq('id', sub.id)
          }
          throw err
        }
      })
    )

    const successCount = results.filter((r) => r.status === 'fulfilled').length
    const failCount = results.filter((r) => r.status === 'rejected').length

    return NextResponse.json({
      success: true,
      sent: successCount,
      failed: failCount,
    })
  } catch (err) {
    console.error('[Push] Send exception:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
