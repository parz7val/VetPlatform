'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, LucideIcon } from 'lucide-react'

export interface FilterOption {
  value: string
  label: string
}

export interface FilterDropdownProps {
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
  icon?: LucideIcon
  className?: string
  align?: 'left' | 'right'
}

export default function FilterDropdown({
  value,
  options,
  onChange,
  icon: Icon,
  className = '',
  align = 'left'
}: FilterDropdownProps) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const selectedOption = options.find(o => o.value === value) || options[0]

  return (
    <div className={`filter-dropdown-wrapper ${className}`} ref={dropdownRef}>
      <button 
        className="filter-dropdown-trigger"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        type="button"
      >
        {Icon && <Icon size={14} className="filter-dropdown-icon" />}
        <span className="filter-dropdown-label">{selectedOption?.label}</span>
        <ChevronDown size={14} className={`filter-dropdown-chevron ${isOpen ? 'open' : ''}`} />
      </button>
      
      {isOpen && (
        <ul className={`filter-dropdown-menu align-${align}`} role="listbox">
          {options.map((opt) => (
            <li 
              key={opt.value}
              role="option" 
              aria-selected={value === opt.value}
              className={`filter-dropdown-option ${value === opt.value ? 'selected' : ''}`}
              onClick={() => { onChange(opt.value); setIsOpen(false); }}
            >
              {opt.label}
            </li>
          ))}
        </ul>
      )}

      <style>{`
        .filter-dropdown-wrapper {
          position: relative;
          display: inline-block;
        }

        .filter-dropdown-trigger {
          display: flex;
          align-items: center;
          gap: 6px;
          font-family: var(--vp-font-body);
          font-size: 12px;
          font-weight: 600;
          color: #334155;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 6px 12px;
          cursor: pointer;
          transition: all 0.15s ease;
          height: 34px;
          white-space: nowrap;
          box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.02);
        }
        
        .filter-dropdown-trigger:hover {
          background: #ffffff;
          border-color: #cbd5e1;
          color: #0f172a;
        }

        .filter-dropdown-trigger:focus-visible,
        .filter-dropdown-trigger[aria-expanded="true"] {
          background: #ffffff;
          border-color: var(--vp-coral);
          outline: none;
          box-shadow: 0 0 0 3px var(--vp-coral-soft);
        }

        .filter-dropdown-icon {
          color: #64748b;
        }

        .filter-dropdown-label {
          color: #334155;
        }

        .filter-dropdown-trigger:hover .filter-dropdown-label {
          color: #0f172a;
        }

        .filter-dropdown-chevron {
          color: #94a3b8;
          transition: transform 0.2s ease;
          margin-left: 2px;
        }
        
        .filter-dropdown-chevron.open {
          transform: rotate(180deg);
          color: var(--vp-coral);
        }

        .filter-dropdown-menu {
          position: absolute;
          top: calc(100% + 6px);
          min-width: 160px;
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.08);
          padding: 6px;
          margin: 0;
          list-style: none;
          z-index: 50;
          display: flex;
          flex-direction: column;
          gap: 2px;
          animation: fd-dropdown-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
        }

        .filter-dropdown-menu.align-left {
          left: 0;
          transform-origin: top left;
        }

        .filter-dropdown-menu.align-right {
          right: 0;
          transform-origin: top right;
        }
        
        @keyframes fd-dropdown-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }

        .filter-dropdown-option {
          padding: 8px 10px;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-ink);
          border-radius: 8px;
          cursor: pointer;
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
          white-space: nowrap;
        }

        .filter-dropdown-option:hover {
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
        }

        .filter-dropdown-option.selected {
          background: var(--vp-brand);
          color: var(--vp-white);
          font-weight: 600;
        }
      `}</style>
    </div>
  )
}
