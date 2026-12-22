'use client'

import * as React from 'react'
import { useState, useRef, useEffect, useId, useMemo, useCallback } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { VpSelectDropdown } from './vp-select/VpSelectDropdown'
import {
  filterVpSelectOptions,
  flattenVpSelectOptions,
  VP_SELECT_SIZE_CLASSES,
  VP_SELECT_VARIANT_CLASSES,
  type VpSelectGroup,
  type VpSelectOption,
  type VpSelectPlacement,
  type VpSelectProps,
  type VpSelectSize,
  type VpSelectVariant,
} from './vp-select/types'

export type {
  VpSelectOption,
  VpSelectGroup,
  VpSelectVariant,
  VpSelectSize,
  VpSelectPlacement,
  VpSelectProps,
}

export function VpSelect({
  value: valueProp,
  onChange,
  options,
  placeholder = 'Seleccionar…',
  variant = 'outline',
  size = 'md',
  className,
  triggerClassName,
  disabled = false,
  id,
  name,
  defaultValue,
  required,
  startIcon,
  searchable = false,
  searchPlaceholder = 'Buscar…',
  clearable = false,
  error,
  helperText,
  emptyText = 'No hay opciones disponibles',
  placement = 'auto',
}: VpSelectProps) {
  const innerId = useId()
  const selectId = id ?? innerId
  const listId = `${selectId}-list`

  const [internalValue, setInternalValue] = useState(defaultValue ?? '')
  const isControlled = valueProp !== undefined
  const currentValue = isControlled ? (valueProp ?? '') : internalValue

  const [open, setOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1)
  const [computedPlacement, setComputedPlacement] = useState<'bottom' | 'top'>('bottom')

  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const flattenedOptions = useMemo(() => flattenVpSelectOptions(options), [options])

  const selectedOption = useMemo(
    () => flattenedOptions.find((o) => o.value === currentValue),
    [flattenedOptions, currentValue]
  )

  const filteredOptions = useMemo(
    () => filterVpSelectOptions(options, searchQuery),
    [options, searchQuery]
  )

  const flattenedFiltered = useMemo(
    () => flattenVpSelectOptions(filteredOptions),
    [filteredOptions]
  )

  useEffect(() => {
    if (!open || !containerRef.current) return
    if (placement !== 'auto') {
      setComputedPlacement(placement)
      return
    }
    const rect = containerRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const spaceAbove = rect.top
    setComputedPlacement(spaceBelow < 260 && spaceAbove > spaceBelow ? 'top' : 'bottom')
  }, [open, placement])

  useEffect(() => {
    if (open) {
      setHighlightedIndex(-1)
      if (searchable) {
        setTimeout(() => searchInputRef.current?.focus(), 50)
      }
    } else {
      setSearchQuery('')
    }
  }, [open, searchable])

  useEffect(() => {
    if (!open) return

    function onPointerDown(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setOpen(false)
        triggerRef.current?.focus()
      }
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  const handleSelect = useCallback(
    (optValue: string) => {
      if (!isControlled) {
        setInternalValue(optValue)
      }
      onChange?.(optValue)
      setOpen(false)
      triggerRef.current?.focus()
    },
    [isControlled, onChange]
  )

  const handleClear = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      if (!isControlled) {
        setInternalValue('')
      }
      onChange?.('')
    },
    [isControlled, onChange]
  )

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return

    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        setOpen(true)
      }
      return
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightedIndex((prev) => (prev + 1 >= flattenedFiltered.length ? 0 : prev + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex((prev) => (prev - 1 < 0 ? flattenedFiltered.length - 1 : prev - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (highlightedIndex >= 0 && highlightedIndex < flattenedFiltered.length) {
        const opt = flattenedFiltered[highlightedIndex]
        if (!opt.disabled) handleSelect(opt.value)
      }
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  const hasError = Boolean(error)
  const errorMessage = typeof error === 'string' ? error : undefined

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full text-left font-sans', className)}
      onKeyDown={handleKeyDown}
    >
      {name && <input type="hidden" name={name} value={currentValue} required={required} />}

      <button
        ref={triggerRef}
        type="button"
        id={selectId}
        role="combobox"
        disabled={disabled}
        onClick={() => !disabled && setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={hasError}
        className={cn(
          'flex w-full items-center justify-between border transition-all duration-150 outline-none select-none cursor-pointer',
          variant !== 'pill' && VP_SELECT_SIZE_CLASSES[size],
          variant === 'pill' && 'h-8 text-xs py-1 px-3 rounded-full gap-1.5',
          VP_SELECT_VARIANT_CLASSES[variant],
          hasError && 'border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 text-red-950',
          open && !hasError && 'border-[var(--vp-brand)] ring-2 ring-[var(--vp-brand)]/20',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none bg-neutral-100/50',
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {startIcon && <span className="shrink-0 text-neutral-400">{startIcon}</span>}

          {selectedOption?.avatarUrl && (
            <img
              src={selectedOption.avatarUrl}
              alt=""
              className="w-5 h-5 rounded-full object-cover shrink-0"
            />
          )}

          {selectedOption?.icon && !startIcon && (
            <span className="shrink-0 text-neutral-500">{selectedOption.icon}</span>
          )}

          <span className={cn('truncate font-normal block', !selectedOption && 'text-neutral-400')}>
            {selectedOption?.label ?? placeholder}
          </span>

          {selectedOption?.badge && <span className="shrink-0 ml-1">{selectedOption.badge}</span>}
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-1.5">
          {clearable && currentValue && !disabled && (
            <span
              role="button"
              tabIndex={0}
              onClick={handleClear}
              className="p-0.5 rounded-full text-neutral-400 hover:text-neutral-700 hover:bg-neutral-200/50 transition-colors"
              title="Limpiar"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}

          <ChevronDown
            className={cn(
              'w-4 h-4 text-neutral-400 transition-transform duration-200 pointer-events-none',
              open && 'transform rotate-180 text-[var(--vp-brand)]'
            )}
          />
        </div>
      </button>

      {open && (
        <VpSelectDropdown
          listId={listId}
          listRef={listRef}
          searchInputRef={searchInputRef}
          computedPlacement={computedPlacement}
          searchable={searchable}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          searchPlaceholder={searchPlaceholder}
          placeholder={placeholder}
          emptyText={emptyText}
          filteredOptions={filteredOptions}
          flattenedFiltered={flattenedFiltered}
          currentValue={currentValue}
          highlightedIndex={highlightedIndex}
          onSelect={handleSelect}
        />
      )}

      {errorMessage && <p className="mt-1 text-xs text-red-500 font-medium">{errorMessage}</p>}
      {!errorMessage && helperText && <p className="mt-1 text-xs text-neutral-500">{helperText}</p>}
    </div>
  )
}

VpSelect.Pill = function VpSelectPill(props: Omit<VpSelectProps, 'variant'>) {
  return <VpSelect variant="pill" {...props} />
}

VpSelect.Filled = function VpSelectFilled(props: Omit<VpSelectProps, 'variant'>) {
  return <VpSelect variant="filled" {...props} />
}

VpSelect.Ghost = function VpSelectGhost(props: Omit<VpSelectProps, 'variant'>) {
  return <VpSelect variant="ghost" {...props} />
}
