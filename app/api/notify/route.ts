import { NextResponse } from 'next/server'
import { createAdminClient, createRouteClient } from '@/lib/supabase-server'
import {
  notifyContentAssigned,
  notifyContentSubmittedForApproval,
  notifyContentApproved,
  notifyContentRejected,
  notifyContentScheduled,
  notifyContentPosted,
  notifyUserApproved,
  notifyUserRejected,
  notifyRoleChanged,
} from '@/lib/notification-helpers'

/**
 * POST /api/notify — workflow notifications raised by a signed-in user's action.
 *
 * The browser only says WHAT happened ({ kind, id }). Recipients and wording are
 * derived here from the row's current state in the database, so a client cannot
 * message arbitrary people or announce something that did not happen.
 * The same event for the same entity is ignored if it was already sent in the last
 * 2 minutes (double clicks, retries).
 */

type Body =
  | { kind: 'content'; contentId: number; event: 'status' | 'rejected' | 'assigned' }
  | { kind: 'team'; userId: string; event: 'approval' | 'role'; oldRole?: string }

const uniq = (ids: (string | null | undefined)[], exclude: string) =>
  [...new Set(ids.filter((x): x is string => !!x && x !== exclude))]

export async function POST(req: Request) {
  const supabase = await createRouteClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  let body: Body
  try { body = await req.json() } catch { return NextResponse.json({ error: 'Bad request' }, { status: 400 }) }

  const { data: me } = await supabase
    .from('profiles').select('name, role, approval_status').eq('id', user.id).single()
  if (!me || me.approval_status !== 'approved') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }
  const actorName = me.name || 'ผู้ใช้'
  const admin = createAdminClient()

  async function recentlySent(eventKey: string, entityId: number | null, userId: string) {
    const since = new Date(Date.now() - 2 * 60 * 1000).toISOString()
    let q = admin.from('notifications').select('id', { count: 'exact', head: true })
      .eq('user_id', userId).eq('event_key', eventKey).gte('created_at', since)
    if (entityId !== null) q = q.eq('entity_id', entityId)
    const { count } = await q
    return (count ?? 0) > 0
  }

  // ── Team events (admin only) ────────────────────────────────────
  if (body.kind === 'team') {
    if (me.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    const { data: target } = await admin
      .from('profiles').select('id, role, approval_status').eq('id', body.userId).single()
    if (!target) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    if (body.event === 'approval') {
      const key = target.approval_status === 'approved' ? 'team.user_approved'
        : target.approval_status === 'rejected' ? 'team.user_rejected' : null
      if (!key) return NextResponse.json({ ok: true, skipped: 'state' })
      if (await recentlySent(key, null, target.id)) return NextResponse.json({ ok: true, skipped: 'duplicate' })
      if (key === 'team.user_approved') {
        await notifyUserApproved({ userId: target.id, approvedBy: actorName, role: target.role })
      } else {
        await notifyUserRejected({ userId: target.id, rejectedBy: actorName })
      }
    } else if (body.event === 'role') {
      if (await recentlySent('team.role_changed', null, target.id)) return NextResponse.json({ ok: true, skipped: 'duplicate' })
      await notifyRoleChanged({
        userId: target.id,
        oldRole: String(body.oldRole || '-').slice(0, 20),
        newRole: target.role,
        changedBy: actorName,
      })
    }
    return NextResponse.json({ ok: true })
  }

  // ── Content events ──────────────────────────────────────────────
  if (body.kind === 'content') {
    // Read through the caller's session: RLS decides whether they may see this row.
    const { data: c } = await supabase
      .from('contents')
      .select('id, title, status, issues, file_link, post_link, scheduled_post_date, actual_post_date, deadline, product_id, assigned_to_id, producer_id, approver_id, extra_approver_ids, poster_id')
      .eq('id', body.contentId).single()
    if (!c) return NextResponse.json({ error: 'Not found' }, { status: 404 })

    const { data: prod } = await admin.from('products').select('name').eq('product_id', c.product_id).single()
    const productName = prod?.name || c.product_id
    const approvers = [c.approver_id, ...(c.extra_approver_ids || [])]
    const makers = [c.producer_id, c.assigned_to_id]

    if (body.event === 'assigned') {
      if (!c.assigned_to_id || c.assigned_to_id === user.id) return NextResponse.json({ ok: true, skipped: 'self' })
      if (await recentlySent('content.assigned', c.id, c.assigned_to_id)) return NextResponse.json({ ok: true, skipped: 'duplicate' })
      await notifyContentAssigned({
        contentId: c.id, title: c.title, productName, assignedBy: actorName,
        deadline: c.deadline || undefined, role: 'assigned_to', recipientId: c.assigned_to_id,
      })
      return NextResponse.json({ ok: true })
    }

    if (body.event === 'rejected') {
      // A rejection is "sent back to production with issues written down"
      if (c.status !== 'ผลิตอยู่' || !c.issues) return NextResponse.json({ ok: true, skipped: 'state' })
      const to = uniq(makers, user.id)
      if (to.length === 0 || await recentlySent('content.rejected', c.id, to[0])) return NextResponse.json({ ok: true, skipped: 'duplicate' })
      await notifyContentRejected({ contentId: c.id, title: c.title, approver: actorName, issues: c.issues, recipientIds: to })
      return NextResponse.json({ ok: true })
    }

    // event === 'status': derive what to announce from where the content is now
    let key = ''
    let to: string[] = []
    if (c.status === 'รออนุมัติ') { key = 'content.submitted_for_approval'; to = uniq(approvers, user.id) }
    else if (c.status === 'อนุมัติแล้ว') { key = 'content.approved'; to = uniq(makers, user.id) }
    else if (c.status === 'กำหนดโพสต์') { key = 'content.scheduled'; to = uniq([c.poster_id], user.id) }
    else if (c.status === 'โพสต์แล้ว') { key = 'content.posted'; to = uniq([...makers, ...approvers], user.id) }
    if (!key || to.length === 0) return NextResponse.json({ ok: true, skipped: 'state' })
    if (await recentlySent(key, c.id, to[0])) return NextResponse.json({ ok: true, skipped: 'duplicate' })

    if (key === 'content.submitted_for_approval') {
      await notifyContentSubmittedForApproval({ contentId: c.id, title: c.title, producer: actorName, fileLink: c.file_link || undefined, recipientIds: to })
    } else if (key === 'content.approved') {
      await notifyContentApproved({ contentId: c.id, title: c.title, approver: actorName, recipientIds: to })
    } else if (key === 'content.scheduled') {
      await notifyContentScheduled({ contentId: c.id, title: c.title, scheduledDate: c.scheduled_post_date || '-', scheduledBy: actorName, recipientIds: to })
    } else {
      await notifyContentPosted({ contentId: c.id, title: c.title, poster: actorName, postLink: c.post_link || '-', actualPostDate: c.actual_post_date || '-', recipientIds: to })
    }
    return NextResponse.json({ ok: true })
  }

  return NextResponse.json({ error: 'Bad request' }, { status: 400 })
}
