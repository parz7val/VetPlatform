import React from 'react'
import { cn } from '@/lib/utils'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'circular' | 'rounded'
}

export function Skeleton({
  className,
  variant = 'default',
  ...props
}: SkeletonProps) {
  const variantStyles = {
    default: 'rounded-xl',
    circular: 'rounded-full',
    rounded: 'rounded-md',
  }[variant]

  return (
    <div
      aria-hidden="true"
      className={cn(
        'animate-pulse bg-slate-200/70 dark:bg-slate-800/70',
        variantStyles,
        className
      )}
      {...props}
    />
  )
}

export interface SkeletonTextProps extends React.HTMLAttributes<HTMLDivElement> {
  lines?: number
  gap?: 'sm' | 'md' | 'lg'
}

export function SkeletonText({
  lines = 3,
  gap = 'sm',
  className,
  ...props
}: SkeletonTextProps) {
  const gapClass = {
    sm: 'space-y-2',
    md: 'space-y-3',
    lg: 'space-y-4',
  }[gap]

  return (
    <div className={cn('w-full', gapClass, className)} aria-hidden="true" {...props}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn(
            'h-3.5',
            idx === lines - 1 && lines > 1 ? 'w-3/5' : 'w-full'
          )}
        />
      ))}
    </div>
  )
}

export interface SkeletonCardProps extends React.HTMLAttributes<HTMLDivElement> {
  hasAvatar?: boolean
}

export function SkeletonCard({
  hasAvatar = true,
  className,
  ...props
}: SkeletonCardProps) {
  return (
    <div
      className={cn(
        'p-5 rounded-2xl border border-slate-150 bg-white shadow-xs space-y-4',
        className
      )}
      aria-hidden="true"
      {...props}
    >
      <div className="flex items-center gap-3">
        {hasAvatar && <Skeleton variant="circular" className="w-10 h-10 shrink-0" />}
        <div className="space-y-1.5 flex-1">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      </div>
      <SkeletonText lines={2} />
    </div>
  )
}
