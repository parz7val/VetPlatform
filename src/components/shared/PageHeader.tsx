import React from 'react'

interface PageHeaderProps {
  title: string
  subtitle?: string | React.ReactNode
  icon?: React.ReactNode
  actions?: React.ReactNode
  className?: string
  titleClassName?: string
}

export default function PageHeader({
  title,
  subtitle,
  icon,
  actions,
  className = '',
  titleClassName = '',
}: PageHeaderProps) {
  return (
    <div className={`vp-page-hdr mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4 ${className}`}>
      <div className="flex items-start gap-3 min-w-0">
        {icon && (
          <div className="flex-shrink-0 mt-0.5 text-vp-coral">
            {icon}
          </div>
        )}
        <div className="min-w-0">
          <h1 
            className={`text-2xl font-bold tracking-tight text-slate-900 leading-tight font-display ${titleClassName}`} 
            style={{ fontFamily: 'var(--vp-font-display, "Bricolage Grotesque", sans-serif)' }}
          >
            {title}
          </h1>
          {subtitle && (
            <div className="text-sm text-slate-500 mt-1">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex items-center gap-3 flex-shrink-0">
          {actions}
        </div>
      )}
    </div>
  )
}
