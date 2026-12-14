'use client'

import { useState, useRef, useEffect } from 'react'
import { ChevronDown, Check } from 'lucide-react'

interface Props {
  value: string
  onChange: (val: string) => void
  options: string[]
  required?: boolean
}

export default function UniversityCombobox({ value, onChange, options, required }: Props) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchTerm, setSearchTerm] = useState(value)
  const wrapperRef = useRef<HTMLDivElement>(null)

  // Update local search term when value props changes from outside
  useEffect(() => {
    setSearchTerm(value)
  }, [value])

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        // Revert to selected value if user typed something but didn't select
        if (value && searchTerm !== value) {
          setSearchTerm(value)
        }
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [wrapperRef, value, searchTerm])

  const filteredOptions = options.filter(option =>
    option.toLowerCase().includes(searchTerm.toLowerCase())
  )

  const handleSelect = (option: string) => {
    setSearchTerm(option)
    onChange(option)
    setIsOpen(false)
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchTerm(e.target.value)
    if (!isOpen) setIsOpen(true)
    // If the user types exactly an option, we can select it, but usually we just wait for click
    // Or we let them type custom universities since "Otra institución" is an option
    onChange(e.target.value) // allow custom input binding
  }

  return (
    <div className="relative w-full" ref={wrapperRef}>
      <div className="relative group">
        <input
          type="text"
          value={searchTerm}
          onChange={handleInputChange}
          onFocus={() => setIsOpen(true)}
          placeholder="Escribe o selecciona tu universidad..."
          required={required}
          className="vp-input w-full pr-10 bg-white transition-all duration-200 group-hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
          autoComplete="off"
        />
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-400 hover:text-[var(--vp-coral)] focus:outline-none transition-colors"
        >
          <ChevronDown size={18} className={`transition-transform duration-200 ${isOpen ? 'rotate-180 text-[var(--vp-coral)]' : ''}`} />
        </button>
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-white border border-gray-100 rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.08)] max-h-60 overflow-y-auto p-1.5 animate-in fade-in slide-in-from-top-2 duration-200">
          {filteredOptions.length === 0 ? (
            <div className="p-4 text-sm text-gray-500 text-center font-medium">No se encontraron resultados</div>
          ) : (
            <ul className="space-y-0.5">
              {filteredOptions.map((option, index) => (
                <li
                  key={index}
                  onClick={() => handleSelect(option)}
                  className={`px-3 py-2.5 text-[14px] cursor-pointer rounded-lg flex items-center justify-between transition-colors ${
                    value === option 
                      ? 'bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)] font-semibold' 
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900 font-medium'
                  }`}
                >
                  <span className="truncate">{option}</span>
                  {value === option && <Check size={16} className="text-[var(--vp-coral)] flex-shrink-0 ml-2" />}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
