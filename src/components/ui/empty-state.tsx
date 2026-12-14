'use client'

import React from 'react'
import Link from 'next/link'
import { LucideIcon, Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface EmptyStateAction {
  label: string
  onClick?: () => void
  href?: string
  icon?: LucideIcon | React.ComponentType<{ className?: string; size?: number }>
}

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: LucideIcon | React.ComponentType<{ className?: string; size?: number; strokeWidth?: number }> | React.ReactNode
  title: string
  description?: string
  action?: EmptyStateAction
  variant?: 'dashed' | 'card' | 'simple'
  size?: 'sm' | 'md' | 'lg'
  children?: React.ReactNode
}

export function EmptyState({
  icon: IconProp = Inbox,
  title,
  description,
  action,
  variant = 'dashed',
  size = 'md',
  className,
  children,
  ...props
}: EmptyStateProps) {
  const sizeStyles = {
    sm: {
      padding: 'p-6',
      iconBox: 'w-10 h-10 rounded-xl mb-2.5',
      iconSize: 18,
      title: 'text-sm font-bold',
      desc: 'text-xs max-w-xs',
      btn: 'text-xs px-3 py-1.5 rounded-lg gap-1',
    },
    md: {
      padding: 'p-8 sm:p-10',
      iconBox: 'w-12 h-12 rounded-2xl mb-3',
      iconSize: 22,
      title: 'text-base font-extrabold',
      desc: 'text-xs sm:text-sm max-w-sm',
      btn: 'text-xs sm:text-sm px-4 py-2 rounded-xl gap-1.5',
    },
    lg: {
      padding: 'p-12 sm:p-16',
      iconBox: 'w-14 h-14 rounded-2xl mb-4',
      iconSize: 26,
      title: 'text-lg font-extrabold',
      desc: 'text-sm sm:text-base max-w-md',
      btn: 'text-sm px-5 py-2.5 rounded-xl gap-2',
    },
  }[size]

  const variantStyles = {
    dashed:
      'border-[1.5px] border-dashed border-slate-200 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 rounded-[18px]',
    card: 'border border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900 rounded-2xl shadow-xs',
    simple: 'bg-transparent border-0',
  }[variant]

  const renderIcon = () => {
    if (!IconProp) return null
    if (React.isValidElement(IconProp)) {
      return IconProp
    }
    const IconComponent = IconProp as React.ComponentType<{
      className?: string
      size?: number
      strokeWidth?: number
    }>
    return <IconComponent size={sizeStyles.iconSize} strokeWidth={2.2} />
  }

  const renderActionButton = () => {
    if (!action) return null
    const ActionIcon = action.icon

    const content = (
      <>
        {ActionIcon && <ActionIcon size={16} className="shrink-0" />}
        <span>{action.label}</span>
      </>
    )

    const btnClasses = cn(
      'inline-flex items-center justify-center font-bold text-white transition-all cursor-pointer select-none no-underline active:scale-95 shadow-xs hover:shadow-sm',
      'bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] border-none',
      sizeStyles.btn
    )

    if (action.href) {
      return (
        <Link href={action.href} className={btnClasses}>
          {content}
        </Link>
      )
    }

    return (
      <button type="button" onClick={action.onClick} className={btnClasses}>
        {content}
      </button>
    )
  }

  return (
    <div
      className={cn(
        'w-full flex flex-col items-center text-center transition-all',
        variantStyles,
        sizeStyles.padding,
        className
      )}
      {...props}
    >
      {IconProp && (
        <div
          className={cn(
            'flex items-center justify-center bg-[var(--vp-coral-soft)] text-[var(--vp-coral)] shrink-0',
            sizeStyles.iconBox
          )}
        >
          {renderIcon()}
        </div>
      )}

      <h4 className={cn('m-0 text-slate-800 dark:text-slate-100 tracking-tight', sizeStyles.title)}>
        {title}
      </h4>

      {description && (
        <p
          className={cn(
            'm-0 text-slate-500 dark:text-slate-400 mt-1 leading-relaxed',
            sizeStyles.desc
          )}
        >
          {description}
        </p>
      )}

      {action && <div className="mt-4">{renderActionButton()}</div>}

      {children && <div className="mt-4 w-full">{children}</div>}
    </div>
  )
}
