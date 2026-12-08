/**
 * POST /api/push/subscribe
 * Save the signed-in user's push subscription.
 * The user is taken from the session cookie, never from the request body.
 */

import { NextRequest, NextResponse } from 'next/server'
import { createRouteClient } from '@/lib/supabase-server'

export async function POST(request: NextRequest) {
  try {
    const supabase = await createRouteClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json().catch(() => null)
    const subscription = body?.subscription
    const endpoint: unknown = subscription?.endpoint
    const p256dh: unknown = subscription?.keys?.p256dh
    const auth: unknown = subscription?.keys?.auth

    if (
      typeof endpoint !== 'string' || !endpoint.startsWith('https://') ||
      typeof p256dh !== 'string' || typeof auth !== 'string'
    ) {
      return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 })
    }

    // Body userId (sent by older clients) must match the session if present.
    if (body?.userId && body.userId !== user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { error } = await supabase
      .from('notification_push_subscriptions')
      .upsert({
        user_id: user.id,
        endpoint,
        p256dh,
        auth,
        user_agent: request.headers.get('user-agent') || null,
        last_used_at: new Date().toISOString(),
      }, { onConflict: 'user_id,endpoint' })

    if (error) {
      console.error('[Push] Subscribe error:', error)
      return NextResponse.json({ error: 'Could not save subscription' }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[Push] Subscribe exception:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
