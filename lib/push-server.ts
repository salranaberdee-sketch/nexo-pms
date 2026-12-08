/**
 * Server-only Web Push delivery. Called directly by the notification engine
 * (no HTTP hop) and by the internal /api/push/send route.
 */

import * as webpush from 'web-push'
import { createAdminClient } from '@/lib/supabase-server'

let configured = false

function configure(): boolean {
  if (configured) return true
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const privateKey = process.env.VAPID_PRIVATE_KEY
  if (!publicKey || !privateKey) {
    console.error('[Push] VAPID keys are not configured')
    return false
  }
  const subject = process.env.VAPID_SUBJECT || 'mailto:admin@nexo.dev'
  webpush.setVapidDetails(subject, publicKey, privateKey)
  configured = true
  return true
}

/** Only allow in-app relative paths so a push can never link to an external site. */
export function safeInternalUrl(url: unknown): string {
  if (typeof url !== 'string' || !url.startsWith('/') || url.startsWith('//')) return '/dashboard'
  return url
}

export async function sendPushToUser(
  userId: string,
  payload: { title: string; body?: string; url?: string },
): Promise<{ sent: number; failed: number }> {
  if (!configure()) return { sent: 0, failed: 0 }

  const supabase = createAdminClient()
  const { data: subscriptions, error } = await supabase
    .from('notification_push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('user_id', userId)

  if (error) throw new Error(error.message)
  if (!subscriptions || subscriptions.length === 0) return { sent: 0, failed: 0 }

  const body = JSON.stringify({
    title: payload.title,
    body: payload.body ?? '',
    url: safeInternalUrl(payload.url),
  })

  const results = await Promise.allSettled(
    subscriptions.map(async (sub: { id: number; endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          body,
        )
        await supabase
          .from('notification_push_subscriptions')
          .update({ last_used_at: new Date().toISOString() })
          .eq('id', sub.id)
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode
        if (status === 410 || status === 404) {
          await supabase.from('notification_push_subscriptions').delete().eq('id', sub.id)
        }
        throw err
      }
    }),
  )

  return {
    sent: results.filter(r => r.status === 'fulfilled').length,
    failed: results.filter(r => r.status === 'rejected').length,
  }
}
