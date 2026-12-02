'use client'

/**
 * OrdersSettingsPanel — /orders?tab=settings
 *
 * Flow:
 *   1. รายการบริการ — เพิ่ม/แก้/ลบ service presets (name + price)
 *      ราคา click-to-edit inline, ไม่มี modal
 *   2. ช่องทางและสถานะ — quick reference แบบ compact 2 col
 */

import { useCan } from '@/lib/profile-context'
import { SectionCard } from './PageSettings'
import ServicePresetsManager from './ServicePresetsManager'

// Payment method display
const METHODS = [
  { key: 'transfer', label: 'โอนเงิน',      icon: '🏦' },
  { key: 'cash',     label: 'เงินสด',        icon: '💵' },
  { key: 'credit',   label: 'บัตรเครดิต',   icon: '💳' },
  { key: 'qr',       label: 'QR Code',       icon: '📱' },
  { key: 'other',    label: 'อื่นๆ',          icon: '•'  },
]

// Payment status workflow
const STATUSES = [
  { key: 'pending',  label: 'รอชำระ',         cls: 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]',      arrow: true  },
  { key: 'partial',  label: 'ชำระบางส่วน',    cls: 'bg-[var(--color-info-soft)] text-[var(--color-info)]',        arrow: true  },
  { key: 'paid',     label: 'ชำระแล้ว',        cls: 'bg-[var(--color-success-soft)] text-[var(--color-success)]',  arrow: false },
  { key: 'refunded', label: 'คืนเงิน',          cls: 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]',          arrow: false },
]

export default function OrdersSettingsPanel() {
  const canManage = useCan('insert', 'orders')

  return (
    <div className="space-y-5 max-w-2xl">

      {/* ── 1. Service Presets ── */}
      <SectionCard
        title="รายการบริการ"
        description="กดที่ชื่อหรือราคาเพื่อแก้ทันที · ลากเพื่อเรียงใหม่ · Enter เพื่อเพิ่ม"
        badge={!canManage ? 'ดูได้อย่างเดียว' : undefined}
      >
        <ServicePresetsManager canManage={canManage} />
      </SectionCard>

      {/* ── 2. Payment quick-ref (compact, no bulk) ── */}
      <SectionCard
        title="ช่องทางและสถานะชำระเงิน"
        description="สำหรับอ้างอิง — flow: รอชำระ → ชำระบางส่วน → ชำระแล้ว"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">

          {/* Methods */}
          <div>
            <p
              className="text-[10px] font-semibold uppercase tracking-widest mb-2"
              style={{ color: 'var(--color-text-faint)' }}
            >
              ช่องทาง
            </p>
            <div className="space-y-1">
              {METHODS.map(m => (
                <div
                  key={m.key}
                  className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-[var(--radius-md)] transition-colors"
                  style={{ color: 'var(--color-text)' }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--color-surface)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = '')}
                >
                  <span className="text-base w-5 text-center shrink-0 leading-none">{m.icon}</span>
                  <span className="text-sm">{m.label}</span>
                  <code
                    className="ml-auto text-[10px] font-mono"
                    style={{ color: 'var(--color-text-faint)' }}
                  >
                    {m.key}
                  </code>
                </div>
              ))}
            </div>
          </div>

          {/* Statuses — flow */}
          <div>
            <p
              className="text-[10px] font-semibold uppercase tracking-widest mb-2"
              style={{ color: 'var(--color-text-faint)' }}
            >
              สถานะ
            </p>
            <div className="space-y-1">
              {STATUSES.map(s => (
                <div key={s.key} className="flex items-center gap-2">
                  <span className={`text-xs font-semibold px-2.5 py-1 rounded-[var(--radius-md)] flex-1 text-center ${s.cls}`}>
                    {s.label}
                  </span>
                  {s.arrow && (
                    <svg
                      className="shrink-0"
                      style={{ color: 'var(--color-border)' }}
                      width="11"
                      height="11"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                    >
                      <polyline points="6 9 12 15 18 9"/>
                    </svg>
                  )}
                </div>
              ))}
            </div>
          </div>

        </div>
      </SectionCard>

    </div>
  )
}
