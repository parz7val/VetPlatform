import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'

export interface StatCardProps {
  href: string
  Icon: LucideIcon
  label: string
  primaryValue: string | number
  primarySuffix?: string
  secondaryValue?: string | number
  secondarySuffix?: string
  badge?: {
    text: string
    variant: 'success' | 'coral' | 'warning' | 'info'
  }
  delay?: number
}

const badgeStyles: Record<NonNullable<StatCardProps['badge']>['variant'], string> = {
  success: 'stat-badge-success',
  coral:   'stat-badge-coral',
  warning: 'stat-badge-warning',
  info:    'stat-badge-info',
}

export default function StatCard({
  href,
  Icon,
  label,
  primaryValue,
  primarySuffix,
  secondaryValue,
  secondarySuffix,
  badge,
  delay = 0,
}: StatCardProps) {
  return (
    <Link
      href={href}
      className="stat-kpi-card"
      style={{ animationDelay: `${delay}ms` }}
    >
      {/* Icon */}
      <div className="stat-kpi-icon">
        <Icon size={18} strokeWidth={2} />
      </div>

      {/* Label */}
      <p className="stat-kpi-label">{label}</p>

      {/* Primary metric */}
      <div className="stat-kpi-primary">
        <span className="stat-kpi-number">{primaryValue}</span>
        {primarySuffix && (
          <span className="stat-kpi-suffix">{primarySuffix}</span>
        )}
      </div>

      {/* Secondary metric (optional) */}
      {secondaryValue !== undefined && (
        <div className="stat-kpi-secondary">
          <span className="stat-kpi-secondary-number">{secondaryValue}</span>
          {secondarySuffix && (
            <span className="stat-kpi-secondary-suffix">{secondarySuffix}</span>
          )}
        </div>
      )}

      {/* Badge (optional) */}
      {badge && (
        <span className={`stat-badge ${badgeStyles[badge.variant]}`}>
          {badge.text}
        </span>
      )}

      <style>{`
        @keyframes kpi-fade-up {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: none; }
        }

        .stat-kpi-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 4px;
          text-decoration: none;
          box-shadow: var(--vp-shadow-sm);
          animation: kpi-fade-up 0.45s both;
          transition: border-color var(--vp-t-med), box-shadow var(--vp-t-med), transform var(--vp-t-fast);
        }
        .stat-kpi-card:hover {
          border-color: var(--vp-brand);
          box-shadow: 0 6px 20px var(--vp-brand-soft);
          transform: translateY(-2px);
        }

        .stat-kpi-icon {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 8px;
          flex-shrink: 0;
        }

        .stat-kpi-label {
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 600;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.07em;
          margin: 0 0 6px;
        }

        .stat-kpi-primary {
          display: flex;
          align-items: baseline;
          gap: 4px;
        }
        .stat-kpi-number {
          font-family: var(--vp-font-display);
          font-size: 32px;
          font-weight: 700;
          color: var(--vp-ink);
          line-height: 1;
          letter-spacing: -0.02em;
        }
        .stat-kpi-suffix {
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-muted);
        }

        .stat-kpi-secondary {
          display: flex;
          align-items: baseline;
          gap: 4px;
          margin-top: 2px;
        }
        .stat-kpi-secondary-number {
          font-family: var(--vp-font-display);
          font-size: 18px;
          font-weight: 600;
          color: var(--vp-muted);
          letter-spacing: -0.01em;
        }
        .stat-kpi-secondary-suffix {
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-muted);
        }

        .stat-badge {
          display: inline-flex;
          align-items: center;
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 600;
          padding: 3px 9px;
          border-radius: 100px;
          width: fit-content;
          margin-top: auto;
        }
        .stat-badge-success { background: var(--vp-success); color: var(--vp-success-fg); }
        .stat-badge-coral   { background: var(--vp-brand-soft); color: var(--vp-brand); }
        .stat-badge-warning { background: var(--vp-warning); color: var(--vp-warning-fg); }
        .stat-badge-info    { background: var(--vp-info); color: var(--vp-info-fg); }

        @media (max-width: 640px) {
          .stat-kpi-card {
            padding: 12px 14px;
            gap: 2px;
            border-radius: 12px;
          }
          .stat-kpi-icon {
            width: 28px;
            height: 28px;
            border-radius: 8px;
            margin-bottom: 4px;
          }
          .stat-kpi-icon svg {
            width: 14px;
            height: 14px;
          }
          .stat-kpi-label {
            font-size: 9.5px;
            margin-bottom: 2px;
          }
          .stat-kpi-number {
            font-size: 24px;
          }
          .stat-kpi-suffix {
            font-size: 11.5px;
          }
          .stat-kpi-secondary-number {
            font-size: 14.5px;
          }
          .stat-kpi-secondary-suffix {
            font-size: 11px;
          }
          .stat-badge {
            font-size: 10px;
            padding: 2px 7px;
            margin-top: 4px;
          }
        }
      `}</style>
    </Link>
  )
}
