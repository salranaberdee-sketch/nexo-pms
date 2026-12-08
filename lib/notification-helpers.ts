/**
 * notification-helpers.ts
 * Helper functions for triggering notifications from application code
 * Phase 3: Workflow Event Integration
 * 
 * All helpers fail gracefully - notification failures never block main actions
 */

import { insertNotification, type NotificationContext } from './notification-engine'

/**
 * Safe wrapper - catches errors so notification failures don't break main flow
 */
async function safeNotify(context: NotificationContext): Promise<void> {
  try {
    await insertNotification(context)
  } catch (err) {
    console.error(`[notification] Failed to send ${context.eventKey}:`, err)
    // Swallow error - don't block main action
  }
}

/**
 * Content Events
 */

export async function notifyContentAssigned(params: {
  contentId: number
  title: string
  productName: string
  assignedBy: string
  deadline?: string
  role: 'assigned_to' | 'producer' | 'approver' | 'poster'
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'content.assigned',
    recipientIds: [params.recipientId],
    variables: {
      title: params.title,
      product_name: params.productName,
      assigned_by: params.assignedBy,
      deadline: params.deadline || '-',
      role: params.role,
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentReassigned(params: {
  contentId: number
  title: string
  previousOwner: string
  newOwner: string
  reassignedBy: string
  role: string
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'content.reassigned',
    recipientIds: [params.recipientId],
    variables: {
      title: params.title,
      previous_owner: params.previousOwner,
      new_owner: params.newOwner,
      reassigned_by: params.reassignedBy,
      role: params.role,
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentSubmittedForApproval(params: {
  contentId: number
  title: string
  producer: string
  fileLink?: string
  recipientIds: string[]  // approver(s)
}) {
  await safeNotify({
    eventKey: 'content.submitted_for_approval',
    recipientIds: params.recipientIds,
    variables: {
      title: params.title,
      producer: params.producer,
      file_link: params.fileLink || '-',
      submitted_at: new Date().toLocaleString('th-TH'),
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentApproved(params: {
  contentId: number
  title: string
  approver: string
  recipientIds: string[]  // producer, assigned_to
}) {
  await safeNotify({
    eventKey: 'content.approved',
    recipientIds: params.recipientIds,
    variables: {
      title: params.title,
      approver: params.approver,
      approved_at: new Date().toLocaleString('th-TH'),
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentRejected(params: {
  contentId: number
  title: string
  approver: string
  issues: string
  recipientIds: string[]  // producer, assigned_to
}) {
  await safeNotify({
    eventKey: 'content.rejected',
    recipientIds: params.recipientIds,
    variables: {
      title: params.title,
      approver: params.approver,
      issues: params.issues,
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentScheduled(params: {
  contentId: number
  title: string
  scheduledDate: string
  scheduledBy: string
  recipientIds: string[]  // poster + managers
}) {
  await safeNotify({
    eventKey: 'content.scheduled',
    recipientIds: params.recipientIds,
    variables: {
      title: params.title,
      scheduled_date: params.scheduledDate,
      scheduled_by: params.scheduledBy,
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentPosted(params: {
  contentId: number
  title: string
  poster: string
  postLink: string
  actualPostDate: string
  recipientIds: string[]  // producer, assigned_to, approver, managers
}) {
  await safeNotify({
    eventKey: 'content.posted',
    recipientIds: params.recipientIds,
    variables: {
      title: params.title,
      poster: params.poster,
      post_link: params.postLink,
      actual_post_date: params.actualPostDate,
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

/**
 * Product Events
 */

export async function notifyProductAssignedOwner(params: {
  productId: number
  productName: string
  brand: string
  assignedBy: string
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'product.assigned_owner',
    recipientIds: [params.recipientId],
    variables: {
      product_name: params.productName,
      brand: params.brand,
      assigned_by: params.assignedBy,
    },
    entityType: 'product',
    entityId: params.productId,
  })
}

export async function notifyProductStatusChanged(params: {
  productId: number
  productName: string
  oldStatus: string
  newStatus: string
  changedBy: string
}) {
  // Uses event catalog default audience (owner + manager + admin)
  await safeNotify({
    eventKey: 'product.status_changed',
    variables: {
      product_name: params.productName,
      old_status: params.oldStatus,
      new_status: params.newStatus,
      changed_by: params.changedBy,
    },
    entityType: 'product',
    entityId: params.productId,
  })
}

/**
 * Team Events
 */

export async function notifyUserPendingApproval(params: {
  userName: string
  userEmail: string
  requestedRole: string
}) {
  // Sends to all admins (via event catalog default audience)
  await safeNotify({
    eventKey: 'team.user_pending_approval',
    variables: {
      user_name: params.userName,
      user_email: params.userEmail,
      requested_role: params.requestedRole,
    },
  })
}

export async function notifyUserApproved(params: {
  userId: string
  approvedBy: string
  role: string
}) {
  await safeNotify({
    eventKey: 'team.user_approved',
    recipientIds: [params.userId],
    variables: {
      approved_by: params.approvedBy,
      role: params.role,
    },
  })
}

export async function notifyUserRejected(params: {
  userId: string
  rejectedBy: string
  reason?: string
}) {
  await safeNotify({
    eventKey: 'team.user_rejected',
    recipientIds: [params.userId],
    variables: {
      rejected_by: params.rejectedBy,
      reason: params.reason || 'ไม่ระบุ',
    },
  })
}

export async function notifyRoleChanged(params: {
  userId: string
  oldRole: string
  newRole: string
  changedBy: string
}) {
  await safeNotify({
    eventKey: 'team.role_changed',
    recipientIds: [params.userId],
    variables: {
      old_role: params.oldRole,
      new_role: params.newRole,
      changed_by: params.changedBy,
    },
  })
}

/**
 * Sales Events
 */

export async function notifySalesTargetReached(params: {
  productId: number
  productName: string
  target: string
  actual: string
  period: string
}) {
  // Uses event catalog default audience (owner + manager + admin)
  await safeNotify({
    eventKey: 'sales.target_reached',
    variables: {
      product_name: params.productName,
      target: params.target,
      actual: params.actual,
      period: params.period,
    },
    entityType: 'product',
    entityId: params.productId,
  })
}

/**
 * System Events
 */

export async function notifyAppUpdated(params: {
  version: string
  releaseNotesUrl?: string
}) {
  // Sends to all users
  await safeNotify({
    eventKey: 'system.app_updated',
    variables: {
      version: params.version,
      release_notes_url: params.releaseNotesUrl || '#',
    },
  })
}

/**
 * Content Deadline Notifications (for cron)
 */

export async function notifyContentDeadlineSoon(params: {
  contentId: number
  title: string
  deadline: string
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'content.deadline_soon',
    recipientIds: [params.recipientId],
    variables: {
      title: params.title,
      deadline: new Date(params.deadline).toLocaleString('th-TH'),
      hours_remaining: String(Math.round((new Date(params.deadline).getTime() - Date.now()) / (60 * 60 * 1000))),
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

export async function notifyContentDeadlineMissed(params: {
  contentId: number
  title: string
  deadline: string
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'content.deadline_missed',
    recipientIds: [params.recipientId],
    variables: {
      title: params.title,
      deadline: new Date(params.deadline).toLocaleString('th-TH'),
      hours_overdue: String(Math.round((Date.now() - new Date(params.deadline).getTime()) / (60 * 60 * 1000))),
    },
    entityType: 'content',
    entityId: params.contentId,
  })
}

/**
 * Ad Campaign Notifications (for cron)
 */

export async function notifyAdCampaignEnding(params: {
  adId: number
  campaignName: string
  endDate: string
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'ad.campaign_ending',
    recipientIds: [params.recipientId],
    variables: {
      campaign_name: params.campaignName,
      end_date: new Date(params.endDate).toLocaleString('th-TH'),
      days_remaining: String(Math.round((new Date(params.endDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))),
    },
    entityType: 'ad',
    entityId: params.adId,
  })
}

export async function notifyAdBudgetLow(params: {
  adId: number
  campaignName: string
  budgetRemaining: number
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'ad.budget_low',
    recipientIds: [params.recipientId],
    variables: {
      campaign_name: params.campaignName,
      budget_remaining: params.budgetRemaining.toLocaleString('th-TH'),
      percentage: String(Math.round(params.budgetRemaining * 100)),
    },
    entityType: 'ad',
    entityId: params.adId,
  })
}

/**
 * Sales Target Notifications (for cron)
 */

export async function notifySalesTargetMissed(params: {
  salesId: number
  productId: string
  target: number
  actual: number
  recipientId: string
}) {
  await safeNotify({
    eventKey: 'sales.target_behind',
    recipientIds: [params.recipientId],
    variables: {
      product_id: params.productId,
      target_amount: params.target.toLocaleString('th-TH'),
      actual_amount: params.actual.toLocaleString('th-TH'),
      gap: (params.target - params.actual).toLocaleString('th-TH'),
      percentage: String(Math.round((params.actual / params.target) * 100)),
    },
    entityType: 'sales',
    entityId: params.salesId,
  })
}
