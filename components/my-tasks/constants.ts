/**
 * components/my-tasks/constants.ts
 * Business logic constants for MyTasks workflow.
 */

import type { MyRole } from './types'

export const DONE_STATUS = 'โพสต์แล้ว'

export const ACTIVE_STATUSES = [
  'รอผลิต',
  'ผลิตอยู่',
  'รออนุมัติ',
  'อนุมัติแล้ว',
  'กำหนดโพสต์',
]

export const ALL_STATUSES = [...ACTIVE_STATUSES, DONE_STATUS]

/**
 * Next-step transitions per status, scoped by myRole.
 * Used by advance button to determine target status.
 */
export const NEXT_STATUS: Record<MyRole, Record<string, string>> = {
  producer: {
    'รอผลิต':      'ผลิตอยู่',
    'ผลิตอยู่':     'รออนุมัติ',
    'อนุมัติแล้ว': 'กำหนดโพสต์',
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
  assigned_to: {
    'รอผลิต':  'ผลิตอยู่',
    'ผลิตอยู่': 'รออนุมัติ',
  },
  approver: {
    'รออนุมัติ': 'อนุมัติแล้ว',
  },
  poster: {
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
}

/**
 * Label for the "advance" button per role + status.
 */
export const ADVANCE_LABEL: Record<MyRole, Record<string, string>> = {
  producer: {
    'รอผลิต':      'เริ่มผลิต',
    'ผลิตอยู่':     'ส่งอนุมัติ',
    'อนุมัติแล้ว': 'กำหนดโพสต์',
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
  assigned_to: {
    'รอผลิต':  'เริ่มผลิต',
    'ผลิตอยู่': 'ส่งอนุมัติ',
  },
  approver: {
    'รออนุมัติ': 'อนุมัติ',
  },
  poster: {
    'กำหนดโพสต์': 'โพสต์แล้ว',
  },
}
