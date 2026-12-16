/**
 * Browser-side trigger for workflow notifications. Fire-and-forget: a failed
 * notification must never block or undo the action the user just completed.
 * Recipients are decided on the server from database state (see app/api/notify).
 */
type NotifyPayload =
  | { kind: 'content'; contentId: number; event: 'status' | 'rejected' | 'assigned' }
  | { kind: 'team'; userId: string; event: 'approval' | 'role'; oldRole?: string }

export function sendNotify(payload: NotifyPayload): void {
  fetch('/api/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => { /* ignore */ })
}
