'use client'

import React from 'react'
import { Check, Search, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import {
  isVpSelectGroup,
  type VpSelectGroup,
  type VpSelectOption,
} from './types'

interface VpSelectDropdownProps {
  listId: string
  listRef: React.RefObject<HTMLUListElement | null>
  searchInputRef: React.RefObject<HTMLInputElement | null>
  computedPlacement: 'bottom' | 'top'
  searchable: boolean
  searchQuery: string
  onSearchQueryChange: (q: string) => void
  searchPlaceholder: string
  placeholder: string
  emptyText: string
  filteredOptions: (VpSelectOption | VpSelectGroup)[]
  flattenedFiltered: VpSelectOption[]
  currentValue: string
  highlightedIndex: number
  onSelect: (value: string) => void
}

export function VpSelectDropdown({
  listId,
  listRef,
  searchInputRef,
  computedPlacement,
  searchable,
  searchQuery,
  onSearchQueryChange,
  searchPlaceholder,
  placeholder,
  emptyText,
  filteredOptions,
  flattenedFiltered,
  currentValue,
  highlightedIndex,
  onSelect,
}: VpSelectDropdownProps) {
  const renderOption = (opt: VpSelectOption) => {
    const isSelected = opt.value === currentValue
    const isHighlighted =
      highlightedIndex >= 0 && flattenedFiltered[highlightedIndex]?.value === opt.value

    return (
      <li
        key={opt.value}
        role="option"
        aria-selected={isSelected}
        aria-disabled={opt.disabled}
        onClick={() => !opt.disabled && onSelect(opt.value)}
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
          {opt.icon && <span className="shrink-0 text-neutral-400">{opt.icon}</span>}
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
          {isSelected && <Check className="w-4 h-4 text-[var(--vp-brand)] stroke-[2.5]" />}
        </div>
      </li>
    )
  }

  return (
    <div
      className={cn(
        'absolute left-0 right-0 z-50 min-w-full rounded-xl bg-white border border-neutral-200/90 shadow-xl shadow-neutral-900/10 p-1.5 animate-in fade-in zoom-in-95 duration-100',
        computedPlacement === 'bottom' ? 'top-[calc(100%+4px)] origin-top' : 'bottom-[calc(100%+4px)] origin-bottom'
      )}
    >
      {searchable && (
        <div className="px-2 pt-1 pb-2 border-b border-neutral-100 mb-1 flex items-center gap-2">
          <Search className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full text-xs text-neutral-800 placeholder-neutral-400 bg-transparent outline-none"
            onClick={(e) => e.stopPropagation()}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchQueryChange('')}
              className="text-neutral-400 hover:text-neutral-600 p-0.5"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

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
            if (isVpSelectGroup(item)) {
              return (
                <li key={`group-${idx}`} className="pt-1">
                  <div className="px-2.5 py-1 text-[11px] font-semibold text-neutral-400 uppercase tracking-wider">
                    {item.label}
                  </div>
                  <ul role="group" aria-label={item.label} className="space-y-0.5">
                    {item.options.map((opt) => renderOption(opt))}
                  </ul>
                </li>
              )
            }
            return renderOption(item)
          })
        )}
      </ul>
    </div>
  )
}
