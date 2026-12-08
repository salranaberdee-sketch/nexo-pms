/**
 * POST /api/push/send
 * Internal-only: send a push notification to a user.
 * Requires `Authorization: Bearer <CRON_SECRET>`. The notification engine calls
 * sendPushToUser() directly, so this route exists only for trusted backend callers.
 */

import { NextRequest, NextResponse } from 'next/server'
import { hasCronSecret } from '@/lib/supabase-server'
import { sendPushToUser } from '@/lib/push-server'

export async function POST(request: NextRequest) {
  if (!hasCronSecret(request.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const body = await request.json().catch(() => null)
    const userId: unknown = body?.userId
    const title: unknown = body?.title

    if (typeof userId !== 'string' || typeof title !== 'string' || !title) {
      return NextResponse.json({ error: 'Missing userId or title' }, { status: 400 })
    }

    const result = await sendPushToUser(userId, {
      title,
      body: typeof body.body === 'string' ? body.body : '',
      url: body.url,
    })

    return NextResponse.json({ success: true, ...result })
  } catch (err) {
    console.error('[Push] Send exception:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
