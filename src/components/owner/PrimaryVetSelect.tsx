'use client'

import { useState, useRef, useEffect, useMemo } from 'react'
import { ChevronDown, Star, Search, User, Check } from 'lucide-react'

interface VetWithStats {
  id: string
  full_name: string
  avatar_url: string | null
  specialty?: string | null
  rating: {
    average: number
    count: number
  }
}

interface PrimaryVetSelectProps {
  vets: VetWithStats[]
  initialValue: string | null
  name: string
}

export default function PrimaryVetSelect({ vets, initialValue, name }: PrimaryVetSelectProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string>(initialValue || '')
  const [searchQuery, setSearchQuery] = useState('')
  const containerRef = useRef<HTMLDivElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Find currently selected veterinarian
  const selectedVet = useMemo(() => {
    return vets.find(v => v.id === selectedId) || null
  }, [vets, selectedId])

  // Filter vets based on search query
  const filteredVets = useMemo(() => {
    if (!searchQuery.trim()) return vets
    const q = searchQuery.toLowerCase()
    return vets.filter(v => 
      v.full_name.toLowerCase().includes(q) || 
      (v.specialty || 'Medicina General').toLowerCase().includes(q)
    )
  }, [vets, searchQuery])

  const handleSelect = (id: string) => {
    setSelectedId(id)
    setIsOpen(false)
    setSearchQuery('')
  }

  return (
    <div ref={containerRef} className="pvs-container">
      {/* Hidden input for form submission */}
      <input type="hidden" name={name} value={selectedId} />

      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="pvs-trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        {selectedVet ? (
          <div className="pvs-trigger-content">
            {selectedVet.avatar_url ? (
              <img src={selectedVet.avatar_url} alt={selectedVet.full_name} className="pvs-avatar" />
            ) : (
              <div className="pvs-avatar-placeholder">
                <User size={14} />
              </div>
            )}
            <div className="pvs-details">
              <span className="pvs-name">{selectedVet.full_name}</span>
              <span className="pvs-subtext">
                {selectedVet.specialty || 'Medicina General'} • {selectedVet.rating.average > 0 ? (
                  <span className="pvs-rating-inline">
                    <Star size={11} fill="currentColor" className="pvs-star-icon" />
                    {selectedVet.rating.average.toFixed(1)} ({selectedVet.rating.count})
                  </span>
                ) : (
                  'Sin valoraciones'
                )}
              </span>
            </div>
          </div>
        ) : (
          <span className="pvs-placeholder">Ninguno (Sin asignar)</span>
        )}
        <ChevronDown size={18} className={`pvs-arrow ${isOpen ? 'open' : ''}`} />
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="pvs-dropdown">
          {/* Search bar */}
          <div className="pvs-search-wrapper">
            <Search size={14} className="pvs-search-icon" />
            <input
              type="text"
              placeholder="Buscar veterinario..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="pvs-search-input"
              onClick={e => e.stopPropagation()}
              autoFocus
            />
          </div>

          {/* Options List */}
          <ul className="pvs-options-list" role="listbox">
            {/* "None" option */}
            <li
              role="option"
              aria-selected={selectedId === ''}
              onClick={() => handleSelect('')}
              className={`pvs-option none-option ${selectedId === '' ? 'selected' : ''}`}
            >
              <div className="pvs-option-main">
                <span className="pvs-option-name" style={{ fontWeight: selectedId === '' ? 700 : 500 }}>
                  Ninguno
                </span>
                <span className="pvs-option-subtext">Sin veterinario asignado por defecto</span>
              </div>
              {selectedId === '' && <Check size={16} className="pvs-check-icon" />}
            </li>

            {filteredVets.length > 0 ? (
              filteredVets.map(vet => {
                const isSelected = vet.id === selectedId
                return (
                  <li
                    key={vet.id}
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(vet.id)}
                    className={`pvs-option ${isSelected ? 'selected' : ''}`}
                  >
                    {vet.avatar_url ? (
                      <img src={vet.avatar_url} alt={vet.full_name} className="pvs-avatar" />
                    ) : (
                      <div className="pvs-avatar-placeholder">
                        <User size={16} />
                      </div>
                    )}
                    <div className="pvs-option-details">
                      <div className="pvs-option-header">
                        <span className="pvs-option-name">{vet.full_name}</span>
                        {vet.rating.average > 0 && (
                          <div className="pvs-option-rating">
                            <Star size={12} fill="currentColor" className="pvs-star-icon" />
                            <span>{vet.rating.average.toFixed(1)}</span>
                          </div>
                        )}
                      </div>
                      <div className="pvs-option-footer">
                        <span className="pvs-option-specialty">{vet.specialty || 'Medicina General'}</span>
                        {vet.rating.average > 0 && (
                          <span className="pvs-option-count">({vet.rating.count} {vet.rating.count === 1 ? 'valoración' : 'valoraciones'})</span>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check size={16} className="pvs-check-icon" />}
                  </li>
                )
              })
            ) : (
              <li className="pvs-no-results">No se encontraron veterinarios</li>
            )}
          </ul>
        </div>
      )}

      <style>{`
        .pvs-container {
          position: relative;
          width: 100%;
          font-family: inherit;
        }
        .pvs-trigger {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 14px;
          border-radius: 12px;
          border: 1.5px solid #e5e5ea;
          background: #fff;
          cursor: pointer;
          outline: none;
          text-align: left;
          min-height: 52px;
          box-sizing: border-box;
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .pvs-trigger:focus {
          border-color: #3ba99c;
          box-shadow: 0 0 0 3px rgba(59, 169, 156, 0.1);
        }
        .pvs-trigger-content {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1;
        }
        .pvs-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          object-fit: cover;
          border: 1px solid #e5e5ea;
          flex-shrink: 0;
        }
        .pvs-avatar-placeholder {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #f2f2f7;
          color: #8e8e93;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 1px solid #e5e5ea;
          flex-shrink: 0;
        }
        .pvs-details {
          display: flex;
          flex-direction: column;
          min-width: 0;
          line-height: 1.25;
        }
        .pvs-name {
          font-size: 14px;
          font-weight: 600;
          color: #1c1c1e;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pvs-subtext {
          font-size: 11.5px;
          color: #8e8e93;
          margin-top: 1px;
          display: flex;
          align-items: center;
          gap: 4px;
        }
        .pvs-rating-inline {
          display: inline-flex;
          align-items: center;
          gap: 2px;
          color: #eab308;
          font-weight: 600;
        }
        .pvs-star-icon {
          color: #eab308;
        }
        .pvs-placeholder {
          font-size: 14px;
          color: #8e8e93;
        }
        .pvs-arrow {
          color: #8e8e93;
          transition: transform 0.2s;
          flex-shrink: 0;
          margin-left: 8px;
        }
        .pvs-arrow.open {
          transform: rotate(180deg);
        }
        
        /* Dropdown */
        .pvs-dropdown {
          position: absolute;
          top: calc(100% + 6px);
          left: 0;
          right: 0;
          background: rgba(255, 255, 255, 0.96);
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(229, 229, 234, 0.9);
          border-radius: 16px;
          box-shadow: 0 10px 25px rgba(0, 0, 0, 0.08);
          z-index: 100;
          overflow: hidden;
          box-sizing: border-box;
          animation: pvs-fade-in 0.15s ease-out;
        }
        @keyframes pvs-fade-in {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .pvs-search-wrapper {
          display: flex;
          align-items: center;
          padding: 8px 12px;
          border-bottom: 1px solid #e5e5ea;
          background: #fafafa;
          gap: 8px;
        }
        .pvs-search-icon {
          color: #8e8e93;
          flex-shrink: 0;
        }
        .pvs-search-input {
          flex: 1;
          border: none;
          background: transparent;
          font-size: 13px;
          color: #1c1c1e;
          outline: none;
          padding: 4px 0;
          font-family: inherit;
        }
        .pvs-search-input::placeholder {
          color: #c7c7cc;
        }
        
        /* Options */
        .pvs-options-list {
          list-style: none;
          margin: 0;
          padding: 4px;
          max-height: 260px;
          overflow-y: auto;
          box-sizing: border-box;
        }
        .pvs-options-list::-webkit-scrollbar {
          width: 5px;
        }
        .pvs-options-list::-webkit-scrollbar-thumb {
          background-color: #c7c7cc;
          border-radius: 4px;
        }
        .pvs-option {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 12px;
          border-radius: 10px;
          cursor: pointer;
          user-select: none;
          box-sizing: border-box;
          transition: background 0.15s;
        }
        .pvs-option:hover {
          background: #f2f2f7;
        }
        .pvs-option.selected {
          background: var(--vp-brand-tint);
        }
        .none-option {
          padding-top: 8px;
          padding-bottom: 8px;
          border-bottom: 1px dashed #e5e5ea;
          border-radius: 0;
          margin-bottom: 4px;
        }
        .none-option:hover {
          border-radius: 8px;
        }
        .pvs-option-main {
          display: flex;
          flex-direction: column;
          flex: 1;
          min-width: 0;
        }
        .pvs-option-details {
          display: flex;
          flex-direction: column;
          flex: 1;
          min-width: 0;
          gap: 2px;
        }
        .pvs-option-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
        }
        .pvs-option-name {
          font-size: 13.5px;
          font-weight: 600;
          color: #1c1c1e;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pvs-option-rating {
          display: flex;
          align-items: center;
          gap: 2px;
          font-size: 11.5px;
          font-weight: 700;
          color: #eab308;
          flex-shrink: 0;
        }
        .pvs-option-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .pvs-option-specialty {
          font-size: 11.5px;
          color: #8e8e93;
          font-weight: 500;
        }
        .pvs-option-count {
          font-size: 10.5px;
          color: #c7c7cc;
        }
        .pvs-option-subtext {
          font-size: 11px;
          color: #8e8e93;
        }
        .pvs-check-icon {
          color: #3ba99c;
          flex-shrink: 0;
        }
        .pvs-no-results {
          padding: 16px;
          text-align: center;
          font-size: 13px;
          color: #8e8e93;
        }
      `}</style>
    </div>
  )
}
