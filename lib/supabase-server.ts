/**
 * Server-side Supabase clients — import ONLY from route handlers / server code.
 *
 * - createRouteClient(): acts as the signed-in user (reads auth cookies), RLS applies.
 * - createAdminClient(): service-role client that BYPASSES RLS. Use only for trusted
 *   server jobs (cron, push delivery) after the caller has been authorized.
 *
 * Never use `createClient` from '@/lib/supabase' on the server: it is a browser
 * client with no access to the request's cookies, so it always runs as anonymous.
 */

import { createServerClient } from '@supabase/ssr'
import { createClient as createSupabaseClient, type SupabaseClient } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

function assertServer() {
  if (typeof window !== 'undefined') {
    throw new Error('lib/supabase-server must not be imported in the browser')
  }
}

export async function createRouteClient() {
  assertServer()
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options))
          } catch {
            // Called from a context where cookies are read-only — safe to ignore.
          }
        },
      },
    },
  )
}

let _admin: SupabaseClient | null = null

export function createAdminClient(): SupabaseClient {
  assertServer()
  if (_admin) return _admin
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !serviceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured')
  }
  _admin = createSupabaseClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return _admin
}

/** True when the request carries `Authorization: Bearer <CRON_SECRET>`. Fails closed if unset. */
export function hasCronSecret(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET
  if (!secret) return false
  return authHeader === `Bearer ${secret}`
}
