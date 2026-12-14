'use client'

import React from 'react'
import { Search, X, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  value: string
  onClear?: () => void
  isLoading?: boolean
  sizeVariant?: 'sm' | 'md' | 'lg'
  wrapperClassName?: string
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      value,
      onChange,
      onClear,
      isLoading = false,
      sizeVariant = 'md',
      placeholder = 'Buscar...',
      className,
      wrapperClassName,
      disabled,
      ...props
    },
    ref
  ) => {
    const handleClear = () => {
      if (onClear) {
        onClear()
      } else if (onChange) {
        const syntheticEvent = {
          target: { value: '' },
        } as React.ChangeEvent<HTMLInputElement>
        onChange(syntheticEvent)
      }
    }

    const sizeStyles = {
      sm: {
        input: 'h-8 text-xs pl-8 pr-7 rounded-lg',
        icon: 'left-2.5 size-3.5',
        clear: 'right-2 size-3.5',
      },
      md: {
        input: 'h-10 text-sm pl-9.5 pr-8 rounded-xl',
        icon: 'left-3 size-4',
        clear: 'right-2.5 size-4',
      },
      lg: {
        input: 'h-12 text-base pl-11 pr-10 rounded-2xl',
        icon: 'left-3.5 size-5',
        clear: 'right-3 size-5',
      },
    }[sizeVariant]

    return (
      <div className={cn('relative w-full flex items-center', wrapperClassName)}>
        <span
          className={cn(
            'absolute top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors',
            sizeStyles.icon
          )}
          aria-hidden="true"
        >
          {isLoading ? (
            <Loader2 className="animate-spin text-[var(--vp-coral)] size-full" />
          ) : (
            <Search className="size-full" />
          )}
        </span>

        <input
          ref={ref}
          type="search"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          className={cn(
            'w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[var(--vp-ink)] dark:text-slate-100 placeholder:text-slate-400 outline-none transition-all',
            'focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            // Omit native clear button styling
            '[&::-webkit-search-cancel-button]:hidden',
            sizeStyles.input,
            className
          )}
          {...props}
        />

        {value && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            className={cn(
              'absolute top-1/2 -translate-y-1/2 flex items-center justify-center p-0.5 rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer bg-transparent border-none',
              sizeStyles.clear
            )}
            aria-label="Limpiar búsqueda"
          >
            <X className="size-full" />
          </button>
        )}
      </div>
    )
  }
)

SearchInput.displayName = 'SearchInput'
