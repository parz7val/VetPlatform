import type * as React from 'react'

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

export function isVpSelectGroup(item: VpSelectOption | VpSelectGroup): item is VpSelectGroup {
  return 'options' in item && Array.isArray((item as VpSelectGroup).options)
}

export function flattenVpSelectOptions(options: (VpSelectOption | VpSelectGroup)[]): VpSelectOption[] {
  const list: VpSelectOption[] = []
  for (const item of options) {
    if (isVpSelectGroup(item)) {
      list.push(...item.options)
    } else {
      list.push(item)
    }
  }
  return list
}

export function filterVpSelectOptions(
  options: (VpSelectOption | VpSelectGroup)[],
  query: string
): (VpSelectOption | VpSelectGroup)[] {
  const trimmed = query.toLowerCase().trim()
  if (!trimmed) return options

  const result: (VpSelectOption | VpSelectGroup)[] = []
  for (const item of options) {
    if (isVpSelectGroup(item)) {
      const matches = item.options.filter(
        (o) =>
          o.label.toLowerCase().includes(trimmed) ||
          o.description?.toLowerCase().includes(trimmed)
      )
      if (matches.length > 0) {
        result.push({ ...item, options: matches })
      }
    } else if (
      item.label.toLowerCase().includes(trimmed) ||
      item.description?.toLowerCase().includes(trimmed)
    ) {
      result.push(item)
    }
  }
  return result
}

export const VP_SELECT_VARIANT_CLASSES: Record<VpSelectVariant, string> = {
  outline:
    'bg-white border-[var(--vp-border-md)] text-neutral-900 hover:border-neutral-400 focus-visible:border-[var(--vp-brand)] focus-visible:ring-2 focus-visible:ring-[var(--vp-brand)]/20 shadow-xs',
  filled:
    'bg-[var(--vp-surface)] border-transparent text-neutral-900 hover:bg-neutral-200/70 focus-visible:bg-white focus-visible:border-[var(--vp-brand)] focus-visible:ring-2 focus-visible:ring-[var(--vp-brand)]/20',
  ghost:
    'bg-transparent border-transparent text-neutral-800 hover:bg-neutral-100/90 focus-visible:bg-neutral-100 focus-visible:ring-2 focus-visible:ring-[var(--vp-brand)]/20',
  pill:
    'bg-white border-[var(--vp-border-md)] text-neutral-900 hover:border-[var(--vp-brand)] hover:text-[var(--vp-brand)] rounded-full px-4 focus-visible:border-[var(--vp-brand)] focus-visible:ring-2 focus-visible:ring-[var(--vp-brand)]/20 shadow-xs',
}

export const VP_SELECT_SIZE_CLASSES: Record<VpSelectSize, string> = {
  sm: 'h-8 text-xs py-1 px-2.5 rounded-lg gap-1.5',
  md: 'h-10 text-sm py-2 px-3.5 rounded-xl gap-2',
  lg: 'h-12 text-base py-2.5 px-4 rounded-xl gap-2.5',
}
