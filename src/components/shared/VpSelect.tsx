'use client'

import * as React from 'react'
import { useState, useRef, useEffect, useId, useMemo, useCallback } from 'react'
import { ChevronDown, Check, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'

export interface VpSelectOption {
  value: string
  label: string
  disabled?: boolean
  description?: string
  icon?: React.ReactNode
  badge?: React.ReactNode
  avatarUrl?: string
}

export interface VpSelectGroup {
  label: string
  options: VpSelectOption[]
}

export type VpSelectVariant = 'outline' | 'filled' | 'ghost' | 'pill'
export type VpSelectSize = 'sm' | 'md' | 'lg'
export type VpSelectPlacement = 'bottom' | 'top' | 'auto'

export interface VpSelectProps {
  /** Valor seleccionado actualmente (modo controlado) */
  value?: string
  /** Callback al cambiar el valor */
  onChange?: (value: string) => void
  /** Opciones disponibles o grupos de opciones */
  options: (VpSelectOption | VpSelectGroup)[]
  /** Texto cuando no hay valor seleccionado */
  placeholder?: string
  /** Variante visual de diseño */
  variant?: VpSelectVariant
  /** Tamaño del selector */
  size?: VpSelectSize
  /** Clases CSS adicionales para el contenedor */
  className?: string
  /** Clases CSS para el botón disparador */
  triggerClassName?: string
  /** Estado deshabilitado */
  disabled?: boolean
  /** ID del elemento HTML */
  id?: string
  /** Nombre del campo para formularios nativos */
  name?: string
  /** Valor por defecto para modo no controlado */
  defaultValue?: string
  /** Campo requerido en formularios */
  required?: boolean
  /** Icono o elemento inicial en el disparador */
  startIcon?: React.ReactNode
  /** Habilitar barra de búsqueda interna */
  searchable?: boolean
  /** Placeholder para el input de búsqueda */
  searchPlaceholder?: string
  /** Botón para limpiar la selección */
  clearable?: boolean
  /** Estado de error booleano o mensaje de error */
  error?: boolean | string
  /** Texto de ayuda inferior */
  helperText?: string
  /** Mensaje cuando no hay opciones tras filtrar */
  emptyText?: string
  /** Preferencia de ubicación del menú */
  placement?: VpSelectPlacement
}

function isGroup(item: VpSelectOption | VpSelectGroup): item is VpSelectGroup {
  return 'options' in item && Array.isArray((item as VpSelectGroup).options)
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

  // Aplanar opciones para búsqueda y navegación
  const flattenedOptions = useMemo(() => {
    const list: VpSelectOption[] = []
    options.forEach(item => {
      if (isGroup(item)) {
        item.options.forEach(opt => list.push(opt))
      } else {
        list.push(item)
      }
    })
    return list
  }, [options])

  const selectedOption = useMemo(() => {
    return flattenedOptions.find(o => o.value === currentValue)
  }, [flattenedOptions, currentValue])

  // Filtrar según búsqueda
  const filteredOptions = useMemo(() => {
    if (!searchQuery.trim()) return options

    const q = searchQuery.toLowerCase().trim()
    const result: (VpSelectOption | VpSelectGroup)[] = []

    options.forEach(item => {
      if (isGroup(item)) {
        const matches = item.options.filter(
          o =>
            o.label.toLowerCase().includes(q) ||
            o.description?.toLowerCase().includes(q)
        )
        if (matches.length > 0) {
          result.push({ ...item, options: matches })
        }
      } else {
        if (
          item.label.toLowerCase().includes(q) ||
          item.description?.toLowerCase().includes(q)
        ) {
          result.push(item)
        }
      }
    })

    return result
  }, [options, searchQuery])

  const flattenedFiltered = useMemo(() => {
    const list: VpSelectOption[] = []
    filteredOptions.forEach(item => {
      if (isGroup(item)) {
        item.options.forEach(opt => list.push(opt))
      } else {
        list.push(item)
      }
    })
    return list
  }, [filteredOptions])

  // Calcular colocación dinámica (auto flip)
  useEffect(() => {
    if (!open || !containerRef.current) return
    if (placement !== 'auto') {
      setComputedPlacement(placement)
      return
    }

    const rect = containerRef.current.getBoundingClientRect()
    const spaceBelow = window.innerHeight - rect.bottom
    const spaceAbove = rect.top
    const estimatedHeight = 260

    if (spaceBelow < estimatedHeight && spaceAbove > spaceBelow) {
      setComputedPlacement('top')
    } else {
      setComputedPlacement('bottom')
    }
  }, [open, placement])

  // Focus en search cuando abre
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

  // Cerrar al hacer clic fuera o Escape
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

  const handleSelect = useCallback((optValue: string) => {
    if (!isControlled) {
      setInternalValue(optValue)
    }
    onChange?.(optValue)
    setOpen(false)
    triggerRef.current?.focus()
  }, [isControlled, onChange])

  const handleClear = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    if (!isControlled) {
      setInternalValue('')
    }
    onChange?.('')
  }, [isControlled, onChange])

  // Navegación por teclado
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
      setHighlightedIndex(prev => {
        const next = prev + 1 >= flattenedFiltered.length ? 0 : prev + 1
        return next
      })
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightedIndex(prev => {
        const next = prev - 1 < 0 ? flattenedFiltered.length - 1 : prev - 1
        return next
      })
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (highlightedIndex >= 0 && highlightedIndex < flattenedFiltered.length) {
        const opt = flattenedFiltered[highlightedIndex]
        if (!opt.disabled) {
          handleSelect(opt.value)
        }
      }
    } else if (e.key === 'Tab') {
      setOpen(false)
    }
  }

  // Estilos según variantes
  const variantClasses = {
    outline: 'bg-white border-[#D8D6D3] text-neutral-900 hover:border-neutral-400 focus-visible:border-[var(--vp-coral)] focus-visible:ring-2 focus-visible:ring-[var(--vp-coral)]/20 shadow-xs',
    filled: 'bg-[var(--vp-surface)] border-transparent text-neutral-900 hover:bg-neutral-200/70 focus-visible:bg-white focus-visible:border-[var(--vp-coral)] focus-visible:ring-2 focus-visible:ring-[var(--vp-coral)]/20',
    ghost: 'bg-transparent border-transparent text-neutral-800 hover:bg-neutral-100/90 focus-visible:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-[var(--vp-coral)]/20',
    pill: 'bg-white border-[#D8D6D3] text-neutral-900 hover:border-[var(--vp-coral)] hover:text-[var(--vp-coral)] rounded-full px-4 focus-visible:border-[var(--vp-coral)] focus-visible:ring-2 focus-visible:ring-[var(--vp-coral)]/20 shadow-xs',
  }

  const sizeClasses = {
    sm: 'h-8 text-xs py-1 px-2.5 rounded-lg gap-1.5',
    md: 'h-10 text-sm py-2 px-3.5 rounded-xl gap-2',
    lg: 'h-12 text-base py-2.5 px-4 rounded-xl gap-2.5',
  }

  const hasError = Boolean(error)
  const errorMessage = typeof error === 'string' ? error : undefined

  return (
    <div
      ref={containerRef}
      className={cn('relative w-full text-left font-sans', className)}
      onKeyDown={handleKeyDown}
    >
      {name && (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
        />
      )}

      {/* Disparador del Selector */}
      <button
        ref={triggerRef}
        type="button"
        id={selectId}
        role="combobox"
        disabled={disabled}
        onClick={() => !disabled && setOpen(o => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-invalid={hasError}
        className={cn(
          'flex w-full items-center justify-between border transition-all duration-150 outline-none select-none cursor-pointer',
          variant !== 'pill' && sizeClasses[size],
          variant === 'pill' && 'h-8 text-xs py-1 px-3 rounded-full gap-1.5',
          variantClasses[variant],
          hasError && 'border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/20 text-red-950',
          open && !hasError && 'border-[var(--vp-coral)] ring-2 ring-[var(--vp-coral)]/20',
          disabled && 'opacity-50 cursor-not-allowed pointer-events-none bg-neutral-100/50',
          triggerClassName
        )}
      >
        {/* Contenido Izquierdo */}
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {startIcon && (
            <span className="shrink-0 text-neutral-400">
              {startIcon}
            </span>
          )}

          {selectedOption?.avatarUrl && (
            <img
              src={selectedOption.avatarUrl}
              alt=""
              className="w-5 h-5 rounded-full object-cover shrink-0"
            />
          )}

          {selectedOption?.icon && !startIcon && (
            <span className="shrink-0 text-neutral-500">
              {selectedOption.icon}
            </span>
          )}

          <span
            className={cn(
              'truncate font-normal block',
              !selectedOption && 'text-neutral-400'
            )}
          >
            {selectedOption?.label ?? placeholder}
          </span>

          {selectedOption?.badge && (
            <span className="shrink-0 ml-1">
              {selectedOption.badge}
            </span>
          )}
        </div>

        {/* Acciones Derecha (Clear + Chevron) */}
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
              open && 'transform rotate-180 text-[var(--vp-coral)]'
            )}
          />
        </div>
      </button>

      {/* Menú Desplegable */}
      {open && (
        <div
          className={cn(
            'absolute left-0 right-0 z-50 min-w-full rounded-xl bg-white border border-neutral-200/90 shadow-xl shadow-neutral-900/10 p-1.5 animate-in fade-in zoom-in-95 duration-100',
            computedPlacement === 'bottom'
              ? 'top-[calc(100%+4px)] origin-top'
              : 'bottom-[calc(100%+4px)] origin-bottom'
          )}
        >
          {/* Barra de Búsqueda */}
          {searchable && (
            <div className="px-2 pt-1 pb-2 border-b border-neutral-100 mb-1 flex items-center gap-2">
              <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full text-xs text-neutral-800 placeholder-neutral-400 bg-transparent outline-none"
                onClick={e => e.stopPropagation()}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-neutral-400 hover:text-neutral-600 p-0.5"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          )}

          {/* Lista de Opciones */}
          <ul
            id={listId}
            ref={listRef}
            role="listbox"
            aria-label={placeholder}
            className="max-h-60 overflow-y-auto overflow-x-hidden space-y-0.5 py-0.5 scrollbar-thin"
          >
            {flattenedFiltered.length === 0 ? (
              <li className="px-3 py-4 text-center text-xs text-neutral-400 select-none">
                {emptyText}
              </li>
            ) : (
              filteredOptions.map((item, idx) => {
                if (isGroup(item)) {
                  return (
                    <li key={`group-${idx}`} className="pt-1">
                      <div className="px-2.5 py-1 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                        {item.label}
                      </div>
                      <ul role="group" aria-label={item.label} className="space-y-0.5">
                        {item.options.map(opt => renderOption(opt))}
                      </ul>
                    </li>
                  )
                }
                return renderOption(item)
              })
            )}
          </ul>
        </div>
      )}

      {/* Mensajes de error o ayuda */}
      {errorMessage && (
        <p className="mt-1 text-xs text-red-500 font-medium">{errorMessage}</p>
      )}
      {!errorMessage && helperText && (
        <p className="mt-1 text-xs text-neutral-500">{helperText}</p>
      )}
    </div>
  )

  function renderOption(opt: VpSelectOption) {
    const isSelected = opt.value === currentValue
    const isHighlighted =
      highlightedIndex >= 0 &&
      flattenedFiltered[highlightedIndex]?.value === opt.value

    return (
      <li
        key={opt.value}
        role="option"
        aria-selected={isSelected}
        aria-disabled={opt.disabled}
        onClick={() => !opt.disabled && handleSelect(opt.value)}
        className={cn(
          'flex items-center justify-between gap-3 px-2.5 py-2 rounded-lg text-sm transition-colors cursor-pointer select-none',
          isSelected && 'bg-[var(--vp-brand-soft)] text-[var(--vp-brand-ink)] font-medium',
          !isSelected && isHighlighted && 'bg-neutral-100/90 text-neutral-900',
          !isSelected && !isHighlighted && 'text-neutral-700 hover:bg-neutral-100/80',
          opt.disabled && 'opacity-40 cursor-not-allowed pointer-events-none'
        )}
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          {opt.avatarUrl && (
            <img
              src={opt.avatarUrl}
              alt=""
              className="w-5 h-5 rounded-full object-cover shrink-0"
            />
          )}
          {opt.icon && (
            <span className="shrink-0 text-neutral-400">{opt.icon}</span>
          )}
          <div className="min-w-0 flex-1">
            <span className="block truncate">{opt.label}</span>
            {opt.description && (
              <span className="block text-xs text-neutral-400 font-normal truncate">
                {opt.description}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 ml-2">
          {opt.badge && <span>{opt.badge}</span>}
          {isSelected && (
            <Check className="w-4 h-4 text-[var(--vp-coral)] stroke-[2.5]" />
          )}
        </div>
      </li>
    )
  }
}

// Preset helpers
VpSelect.Pill = function VpSelectPill(props: Omit<VpSelectProps, 'variant'>) {
  return <VpSelect variant="pill" {...props} />
}

VpSelect.Filled = function VpSelectFilled(props: Omit<VpSelectProps, 'variant'>) {
  return <VpSelect variant="filled" {...props} />
}

VpSelect.Ghost = function VpSelectGhost(props: Omit<VpSelectProps, 'variant'>) {
  return <VpSelect variant="ghost" {...props} />
}
