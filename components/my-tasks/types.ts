/**
 * components/my-tasks/types.ts
 * Shared types for MyTasks feature.
 */

export type MyRole = 'producer' | 'approver' | 'assigned_to' | 'poster'

export type MyTask = {
  id: number
  product_id: string
  product_name: string
  seq: number
  type: string
  title: string
  objective: string | null
  hook: string | null
  format_size: string | null
  channel: string
  file_link: string | null
  post_link: string | null
  issues: string | null
  status: string
  deadline: string | null
  scheduled_post_date: string | null
  actual_post_date: string | null
  actual_submit_date: string | null
  acknowledged_at: string | null
  assigned_date: string | null
  assigned_by: string
  assigned_by_id: string
  producer: string
  producer_id: string | null
  approver: string
  approver_id: string | null
  assigned_to: string
  assigned_to_id: string | null
  poster: string
  poster_id: string | null
  myRole: MyRole
  brand: string
}

export type GroupKey = 'new' | 'approve' | 'post_today' | 'overdue' | 'pending' | 'done'

export type TeamItem = {
  person_id: string
  person_name: string
  role: string
  tasks: MyTask[]
}
