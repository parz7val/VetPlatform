import React from 'react'
import { cn } from '@/lib/utils'

export type AppointmentStatus = 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'expired'
export type EntityStatus = 'active' | 'inactive' | 'draft' | 'paid' | 'refunded' | 'failed'
export type BadgeStatus = AppointmentStatus | EntityStatus | (string & {})

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: BadgeStatus
  label?: string
  variant?: 'pill' | 'badge' | 'subtle'
  size?: 'xs' | 'sm' | 'md'
  showDot?: boolean
}

const STATUS_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; dot: string; border?: string }
> = {
  // Appointments
  confirmed: {
    label: 'Confirmada',
    bg: 'var(--vp-success)',
    text: 'var(--vp-success-fg)',
    dot: 'var(--vp-success-fg)',
  },
  pending: {
    label: 'Pendiente',
    bg: 'var(--vp-warning)',
    text: 'var(--vp-warning-fg)',
    dot: 'var(--vp-warning-fg)',
  },
  cancelled: {
    label: 'Cancelada',
    bg: 'var(--vp-danger)',
    text: 'var(--vp-danger-fg)',
    dot: 'var(--vp-danger-fg)',
  },
  completed: {
    label: 'Completada',
    bg: 'var(--vp-surface)',
    text: 'var(--vp-ink)',
    dot: 'var(--vp-muted)',
  },
  expired: {
    label: 'No asistida',
    bg: 'var(--vp-danger)',
    text: 'var(--vp-danger-fg)',
    dot: 'var(--vp-danger-fg)',
  },

  // General entities / accounts / store
  active: {
    label: 'Activo',
    bg: 'var(--vp-success)',
    text: 'var(--vp-success-fg)',
    dot: 'var(--vp-success-fg)',
  },
  inactive: {
    label: 'Inactivo',
    bg: 'var(--vp-surface)',
    text: 'var(--vp-muted)',
    dot: 'var(--vp-hint)',
  },
  draft: {
    label: 'Borrador',
    bg: 'var(--vp-warning)',
    text: 'var(--vp-warning-fg)',
    dot: 'var(--vp-warning-fg)',
  },
  paid: {
    label: 'Pagado',
    bg: 'var(--vp-success)',
    text: 'var(--vp-success-fg)',
    dot: 'var(--vp-success-fg)',
  },
  refunded: {
    label: 'Reembolsado',
    bg: 'var(--vp-surface)',
    text: 'var(--vp-muted)',
    dot: 'var(--vp-hint)',
  },
  failed: {
    label: 'Fallido',
    bg: 'var(--vp-danger)',
    text: 'var(--vp-danger-fg)',
    dot: 'var(--vp-danger-fg)',
  },
}

const DEFAULT_CONFIG = {
  label: '',
  bg: 'var(--vp-surface)',
  text: 'var(--vp-ink)',
  dot: 'var(--vp-muted)',
}

export function StatusBadge({
  status,
  label,
  variant = 'pill',
  size = 'sm',
  showDot = false,
  className,
  style,
  ...props
}: StatusBadgeProps) {
  const normStatus = (status || '').toLowerCase()
  const config = STATUS_CONFIG[normStatus] || {
    ...DEFAULT_CONFIG,
    label: status || '',
  }

  const displayText = label ?? config.label

  const sizeClasses = {
    xs: 'text-[10px] px-2 py-0.5 font-semibold gap-1',
    sm: 'text-xs px-2.5 py-1 font-medium gap-1.5',
    md: 'text-sm px-3 py-1.5 font-medium gap-2',
  }[size]

  const variantRadius = {
    pill: 'rounded-full',
    badge: 'rounded-md',
    subtle: 'rounded-lg',
  }[variant]

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-colors select-none leading-none',
        variantRadius,
        sizeClasses,
        className
      )}
      style={{
        backgroundColor: config.bg,
        color: config.text,
        border: config.border ? `1px solid ${config.border}` : '1px solid transparent',
        ...style,
      }}
      data-status={normStatus}
      {...props}
    >
      {showDot && (
        <span
          className="inline-block rounded-full shrink-0"
          style={{
            backgroundColor: config.dot,
            width: size === 'xs' ? 5 : size === 'sm' ? 6 : 7,
            height: size === 'xs' ? 5 : size === 'sm' ? 6 : 7,
          }}
          aria-hidden="true"
        />
      )}
      <span>{displayText}</span>
    </span>
  )
}
