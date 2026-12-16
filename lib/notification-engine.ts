/**
 * notification-engine.ts
 * Core Notification Rule Engine - Phase 2
 * 
 * Resolves notification preferences and inserts notifications
 * Server-side only - never trust client-side resolution.
 * Uses the service-role client (bypasses RLS); never import from client components.
 */

import { createAdminClient } from '@/lib/supabase-server'
import { sendPushToUser } from '@/lib/push-server'
import type { Tables } from '@/src/types/database'

type EventKey = string
type UserId = string

export interface NotificationContext {
  eventKey: EventKey
  recipientIds?: UserId[]  // Explicit list of recipients (overrides audience config)
  variables: Record<string, string>
  entityType?: 'content' | 'product' | 'ad' | 'sales' | 'profile'
  entityId?: number
  actorId?: UserId  // Who triggered this event
}

export interface ResolvedPreference {
  enabled: boolean
  channels: string[]
  priority: 'action' | 'notify' | 'info'
  visibility: 'private' | 'shared'
  template: string
  reason: string  // For debugging: why was this preference chosen
}

const ENTITY_TABLE: Record<NonNullable<NotificationContext['entityType']>, string> = {
  content: 'contents',
  product: 'products',
  ad: 'ads',
  sales: 'sales',
  profile: 'profiles',
}

// In-app pages for each entity type (there are no per-item detail routes).
const ENTITY_PAGE: Record<NonNullable<NotificationContext['entityType']>, string> = {
  content: '/my-tasks',
  product: '/products',
  ad: '/ads',
  sales: '/sales',
  profile: '/team',
}

// Events raised by the daily cron: suppress repeats for the same user + entity
// within this many hours (20h, not 24h, so cron timing jitter never skips a day).
const DEDUPE_HOURS: Record<string, number> = {
  'content.deadline_soon': 20,
  'content.deadline_missed': 20,
  'ad.campaign_ending': 20,
  'ad.budget_low': 20,
  'sales.target_behind': 20,
}

function actionUrlFor(context: NotificationContext): string {
  return context.entityType ? ENTITY_PAGE[context.entityType] : '/dashboard'
}

/**
 * Resolve notification preference for a specific user and event
 * Priority order: Rule (locked) > Rule (unlocked) + User Pref > Role Default > Event Default
 */
export async function resolveNotificationPreference(
  eventKey: EventKey,
  recipientId: UserId,
  context?: Partial<NotificationContext>
): Promise<ResolvedPreference> {
  const supabase = createAdminClient()

  // 1. Load event catalog entry
  const { data: eventType, error: eventError } = await supabase
    .from('notification_event_types')
    .select('*')
    .eq('event_key', eventKey)
    .single()

  if (eventError || !eventType) {
    // Fallback: event not found → use safe defaults
    console.warn(`[notification-engine] Event ${eventKey} not found, using fallback`)
    return {
      enabled: false,
      channels: ['in-app'],
      priority: 'info',
      visibility: 'shared',
      template: 'แจ้งเตือนจากระบบ',
      reason: 'event_not_found_fallback',
    }
  }

  // 2. Load admin rule
  const { data: rule } = await supabase
    .from('notification_rules')
    .select('*')
    .eq('event_key', eventKey)
    .single()

  // If admin rule exists and is disabled → stop here
  if (rule && !rule.enabled) {
    return {
      enabled: false,
      channels: [],
      priority: eventType.default_priority as any,
      visibility: eventType.default_visibility as any,
      template: eventType.template_thai || '',
      reason: 'admin_rule_disabled',
    }
  }

  // 3. Load user preference (if rule is not locked)
  let userPref: Tables<'notification_user_prefs'> | null = null
  if (rule && !rule.locked) {
    const { data } = await supabase
      .from('notification_user_prefs')
      .select('*')
      .eq('user_id', recipientId)
      .eq('event_key', eventKey)
      .single()
    userPref = data
  }

  // Check if user muted until a certain time
  if (userPref && userPref.muted_until) {
    const mutedUntil = new Date(userPref.muted_until)
    if (mutedUntil > new Date()) {
      return {
        enabled: false,
        channels: [],
        priority: rule?.priority as any || eventType.default_priority as any,
        visibility: rule?.visibility as any || eventType.default_visibility as any,
        template: rule?.template_override || eventType.template_thai || '',
        reason: `user_muted_until_${mutedUntil.toISOString()}`,
      }
    }
  }

  // Check if user muted this content/brand
  if (userPref && context) {
    if (context.entityType === 'content' && userPref.muted_content_ids?.includes(context.entityId as number)) {
      return {
        enabled: false,
        channels: [],
        priority: rule?.priority as any || eventType.default_priority as any,
        visibility: rule?.visibility as any || eventType.default_visibility as any,
        template: rule?.template_override || eventType.template_thai || '',
        reason: `user_muted_content_${context.entityId}`,
      }
    }
    // Brand mute check would require loading entity details - skip for now
  }

  // 4. Load role default
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', recipientId)
    .single()

  let roleDefault: Tables<'notification_role_defaults'> | null = null
  if (profile) {
    const { data } = await supabase
      .from('notification_role_defaults')
      .select('*')
      .eq('role', profile.role)
      .eq('event_key', eventKey)
      .single()
    roleDefault = data
  }

  // 5. Resolve final preference (priority order)
  const enabled = rule?.locked
    ? rule.enabled  // Admin locked → cannot be changed
    : (userPref?.enabled ?? (rule?.enabled ?? eventType.default_enabled))

  const channels = userPref?.channels ?? (rule?.channels ?? (roleDefault?.channels ?? (eventType.default_channels ?? ['in-app'])))
  const priority = (rule?.priority ?? (roleDefault?.priority ?? eventType.default_priority)) as 'action' | 'notify' | 'info'
  const visibility = (rule?.visibility ?? eventType.default_visibility) as 'private' | 'shared'
  const template = rule?.template_override ?? (eventType.template_thai || '')

  // Check quiet hours — evaluated in Thai time, and the window may cross midnight (e.g. 22:00–07:00)
  if (userPref && userPref.quiet_hours_start && userPref.quiet_hours_end) {
    const current = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit', hour12: false,
    }).format(new Date()) // HH:MM
    const start = String(userPref.quiet_hours_start).slice(0, 5)
    const end = String(userPref.quiet_hours_end).slice(0, 5)
    const inQuiet = start <= end
      ? current >= start && current < end
      : current >= start || current < end
    if (inQuiet) {
      // Remove push channel during quiet hours
      return {
        enabled,
        channels: channels.filter((c: string) => c !== 'push'),
        priority,
        visibility,
        template,
        reason: 'quiet_hours_active',
      }
    }
  }

  return {
    enabled,
    channels,
    priority,
    visibility,
    template,
    reason: rule?.locked ? 'admin_rule_locked' : userPref ? 'user_pref_applied' : 'default',
  }
}

/**
 * Render template with variables
 */
export function renderTemplate(template: string, variables: Record<string, string>): string {
  let rendered = template
  for (const [key, value] of Object.entries(variables)) {
    rendered = rendered.replace(new RegExp(`\\{${key}\\}`, 'g'), value)
  }
  return rendered
}

/**
 * Resolve audience from audience config
 * Returns array of user IDs
 */
export async function resolveAudience(
  audienceType: string,
  audienceConfig: Record<string, any>,
  context: NotificationContext
): Promise<UserId[]> {
  const supabase = createAdminClient()
  const recipientIds: Set<UserId> = new Set()

  switch (audienceType) {
    case 'all': {
      // All approved users
      const { data } = await supabase
        .from('profiles')
        .select('id')
        .eq('approval_status', 'approved')
      data?.forEach((p: any) => recipientIds.add(p.id))
      break
    }

    case 'role': {
      // All users with specific roles
      const roles = audienceConfig.roles || []
      if (roles.length > 0) {
        const { data } = await supabase
          .from('profiles')
          .select('id')
          .eq('approval_status', 'approved')
          .in('role', roles)
        data?.forEach((p: any) => recipientIds.add(p.id))
      }
      break
    }

    case 'person-role': {
      // People assigned to specific roles in the entity
      // Example: content.assigned_to_id, content.producer_id, etc.
      const personRoles = audienceConfig.person_roles || []
      const roles = audienceConfig.roles || []

      if (context.entityType && context.entityId) {
        // Load entity
        const { data: entity } = await supabase
          .from(ENTITY_TABLE[context.entityType])
          .select('*')
          .eq('id', context.entityId)
          .single()

        if (entity) {
          // Extract IDs from person-role fields
          personRoles.forEach((role: string) => {
            const field = `${role}_id`
            if (entity[field]) {
              recipientIds.add(entity[field])
            }
          })
        }
      }

      // Also add users by role
      if (roles.length > 0) {
        const { data } = await supabase
          .from('profiles')
          .select('id')
          .eq('approval_status', 'approved')
          .in('role', roles)
        data?.forEach((p: any) => recipientIds.add(p.id))
      }
      break
    }

    case 'person-ids': {
      // Explicit person IDs from config
      const personIds = audienceConfig.person_ids || []
      personIds.forEach((id: UserId) => recipientIds.add(id))
      break
    }

    case 'brand': {
      // Users with access to specific brands (editors only)
      const brands = audienceConfig.brands || []
      if (brands.length > 0) {
        const { data } = await supabase
          .from('profiles')
          .select('id')
          .eq('approval_status', 'approved')
          .eq('role', 'editor')
        
        data?.forEach((p: any) => {
          // Check if user has access to any of the specified brands
          // This requires brand_access field in profiles
          // For now, skip this - would need to load full profile
          recipientIds.add(p.id)
        })
      }
      break
    }

    default:
      console.warn(`[notification-engine] Unknown audience type: ${audienceType}`)
  }

  return Array.from(recipientIds)
}

/**
 * Insert notification for recipients
 * This is the main entry point called from application code
 * Also sends push notifications if channel includes 'push'
 */
export async function insertNotification(context: NotificationContext): Promise<void> {
  const supabase = createAdminClient()

  // Resolve audience (who should receive this notification?)
  let recipientIds: UserId[] = context.recipientIds || []
  
  if (recipientIds.length === 0) {
    // Need to resolve from event catalog + context
    const { data: eventType } = await supabase
      .from('notification_event_types')
      .select('default_audience_type, default_audience_config')
      .eq('event_key', context.eventKey)
      .single()

    if (eventType) {
      const { data: rule } = await supabase
        .from('notification_rules')
        .select('audience_type, audience_config')
        .eq('event_key', context.eventKey)
        .single()

      const audienceType = rule?.audience_type || eventType.default_audience_type
      const audienceConfig = rule?.audience_config || eventType.default_audience_config

      recipientIds = await resolveAudience(audienceType, audienceConfig as any, context)
    }
  }

  if (recipientIds.length === 0) {
    console.warn(`[notification] No recipients for event ${context.eventKey}`)
    return
  }

  // For each recipient, resolve preference and insert
  await Promise.all(
    recipientIds.map(async (recipientId) => {
      try {
        const pref = await resolveNotificationPreference(context.eventKey, recipientId, context)

        if (!pref.enabled) {
          return
        }

        const message = renderTemplate(pref.template, context.variables)
        const title = context.variables.title || 'แจ้งเตือนจากระบบ'
        const actionUrl = actionUrlFor(context)

        const dedupeHours = DEDUPE_HOURS[context.eventKey]
        if (dedupeHours && context.entityType && context.entityId) {
          const since = new Date(Date.now() - dedupeHours * 60 * 60 * 1000).toISOString()
          const { count } = await supabase
            .from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', recipientId)
            .eq('event_key', context.eventKey)
            .eq('entity_type', context.entityType)
            .eq('entity_id', context.entityId)
            .gte('created_at', since)
          if ((count ?? 0) > 0) return
        }

        // Insert into inbox
        const { error: insertError } = await supabase.from('notifications').insert({
          user_id: recipientId,
          event_key: context.eventKey,
          message,
          title,
          priority: pref.priority,
          channels_sent: pref.channels,
          action_url: actionUrl,
          entity_type: context.entityType ?? null,
          entity_id: context.entityId ?? null,
        })

        if (insertError) {
          console.error('[notification] Insert failed:', insertError)
          return
        }

        // Send push if channel includes 'push' (direct call — no HTTP hop)
        if (pref.channels.includes('push')) {
          try {
            await sendPushToUser(recipientId, { title, body: message, url: actionUrl })
          } catch (err) {
            // Don't throw — push failure shouldn't block notification creation
            console.error('[notification] Push send failed:', err)
          }
        }
      } catch (err) {
        console.error(`[notification] Failed for recipient ${recipientId}:`, err)
        // Continue with other recipients
      }
    })
  )
}
