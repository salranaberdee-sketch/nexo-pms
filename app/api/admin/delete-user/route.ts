import { NextResponse } from 'next/server'
import { createAdminClient, createRouteClient } from '@/lib/supabase-server'

/**
 * DELETE a team member for real (auth.users row + profile via CASCADE).
 * Deleting only the `profiles` row from the browser never worked: RLS filtered it
 * silently and the person could still sign in. Only an approved admin may call this.
 */
export async function POST(req: Request) {
  const supabase = await createRouteClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'กรุณาเข้าสู่ระบบ' }, { status: 401 })

  const { data: me } = await supabase
    .from('profiles').select('role, approval_status').eq('id', user.id).single()
  if (!me || me.role !== 'admin' || me.approval_status !== 'approved') {
    return NextResponse.json({ error: 'เฉพาะ admin เท่านั้น' }, { status: 403 })
  }

  let id: unknown
  try { ({ id } = await req.json()) } catch { /* handled below */ }
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: 'รหัสผู้ใช้ไม่ถูกต้อง' }, { status: 400 })
  }
  if (id === user.id) {
    return NextResponse.json({ error: 'ไม่สามารถลบบัญชีของตัวเองได้' }, { status: 400 })
  }

  const admin = createAdminClient()

  // Never remove the last approved admin
  const { data: target } = await admin.from('profiles').select('role, approval_status').eq('id', id).single()
  if (target?.role === 'admin' && target.approval_status === 'approved') {
    const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true })
      .eq('role', 'admin').eq('approval_status', 'approved')
    if ((count ?? 0) <= 1) {
      return NextResponse.json({ error: 'ไม่สามารถลบ admin คนสุดท้ายได้' }, { status: 400 })
    }
  }

  const { error } = await admin.auth.admin.deleteUser(id)
  if (error) {
    // History tables (assignment log, created products …) deliberately block deletion
    return NextResponse.json({
      error: 'ลบไม่ได้เพราะสมาชิกนี้มีประวัติงานอ้างอิงอยู่ — ให้เปลี่ยนสถานะเป็น "ไม่อนุมัติ" แทนเพื่อปิดการเข้าใช้งาน',
    }, { status: 409 })
  }
  return NextResponse.json({ ok: true })
}
