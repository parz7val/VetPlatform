'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Check } from 'lucide-react'

interface Props {
  value: string
  onChange: (val: string) => void
  options: { label: string; value: string }[] | string[]
  placeholder?: string
  required?: boolean
}

export default function CustomSelect({ value, onChange, options, placeholder = 'Selecciona una opción...', required }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Normalize options to { label, value }
  const normalizedOptions = options.map(opt => 
    typeof opt === 'string' ? { label: opt, value: opt } : opt
  )

  const selectedOption = normalizedOptions.find(opt => opt.value === value)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [wrapperRef])

  const handleSelect = (val: string) => {
    onChange(val)
    setIsOpen(false)
  }

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`vp-input w-full bg-white flex items-center justify-between transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)] ${!selectedOption ? 'text-gray-400' : 'text-gray-900'}`}
      >
        <span className="truncate">{selectedOption ? selectedOption.label : placeholder}</span>
        <ChevronDown size={18} className={`text-gray-400 transition-transform duration-200 ${isOpen ? 'rotate-180 text-[var(--vp-coral)]' : ''}`} />
      </button>

      {/* Hidden input for form validation if needed */}
      {required && (
        <input 
          type="text"
          tabIndex={-1}
          required={required}
          value={value}
          onChange={() => {}}
          className="absolute opacity-0 w-0 h-0 p-0 m-0 border-0 pointer-events-none" 
        />
      )}

      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] max-h-60 overflow-y-auto p-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
          <ul className="space-y-0.5">
            {normalizedOptions.map((option, index) => (
              <li
                key={index}
                onClick={() => handleSelect(option.value)}
                className={`px-3 py-2.5 text-[14px] cursor-pointer rounded-lg flex items-center justify-between transition-colors ${
                  value === option.value 
                    ? 'bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)] font-semibold' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 font-medium'
                }`}
              >
                <span className="truncate">{option.label}</span>
                {value === option.value && <Check size={16} className="text-[var(--vp-coral)] flex-shrink-0 ml-2" />}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
