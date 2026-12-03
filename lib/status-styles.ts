/**
 * Status → Tailwind class maps — single source of truth.
 * Palette: coordinated with the minimal-cute rose+warm-neutral system.
 * All badges: rounded-full, small dot prefix via CSS content (optional).
 */

/** products.status */
export const productStatusStyle: Record<string, string> = {
  'เปิดขาย':       'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  'เตรียมเปิดตัว': 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'กำลังพัฒนา':   'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  'หยุดขาย':       'bg-[var(--color-border)] text-[var(--color-text-faint)]',
}

/** contents.status */
export const contentStatusStyle: Record<string, string> = {
  'รอผลิต':       'bg-[var(--color-border)] text-[var(--color-text-faint)]',
  'ผลิตอยู่':      'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  'รออนุมัติ':    'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'อนุมัติแล้ว':  'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
  'กำหนดโพสต์':  'bg-[var(--color-orange-soft)] text-[var(--color-orange)]',
  'โพสต์แล้ว':   'bg-[var(--color-success-soft)] text-[var(--color-success)]',
}

/** sales.status */
export const salesStatusStyle: Record<string, string> = {
  'ยังไม่เปิดขาย': 'bg-[var(--color-border)] text-[var(--color-text-faint)]',
  'ยังไม่เริ่ม':   'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  'กำลังขาย':     'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'ปิดเป้า':       'bg-[var(--color-success-soft)] text-[var(--color-success)]',
}

/** leads.status */
export const leadStatusStyle: Record<string, string> = {
  'ใหม่':         'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  'ติดต่อแล้ว':  'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  'ผ่านเกณฑ์':   'bg-[var(--color-purple-soft)] text-[var(--color-purple)]',
  'ปิดการขาย':   'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  'ไม่สำเร็จ':   'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
}

/** profiles.role */
export const roleStyle: Record<string, string> = {
  admin:   'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)]',
  manager: 'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  editor:  'bg-[var(--color-teal-soft)] text-[var(--color-teal)]',
  viewer:  'bg-[var(--color-border)] text-[var(--color-text-faint)]',
}

/** profiles.approval_status */
export const approvalStatusStyle: Record<string, string> = {
  approved: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  pending:  'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  rejected: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
}

/**
 * Same palette but keyed by Thai display labels.
 * Used by Team.tsx StatusSelect which shows Thai strings as option values.
 */
export const approvalStatusStyleThai: Record<string, string> = {
  'รออนุมัติ':   approvalStatusStyle.pending,
  'อนุมัติแล้ว': approvalStatusStyle.approved,
  'ปฏิเสธ':     approvalStatusStyle.rejected,
}

/** orders.payment_status */
export const orderPaymentStatusStyle: Record<string, string> = {
  pending:  'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',
  partial:  'bg-[var(--color-info-soft)] text-[var(--color-info)]',
  paid:     'bg-[var(--color-success-soft)] text-[var(--color-success)]',
  refunded: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',
}

/** orders.payment_method labels */
export const orderPaymentMethodLabel: Record<string, string> = {
  transfer: 'โอนเงิน',
  cash:     'เงินสด',
  credit:   'บัตรเครดิต',
  qr:       'QR Code',
  other:    'อื่นๆ',
}
