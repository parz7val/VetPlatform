'use client'

import { useState, useRef, useEffect } from 'react'

const SPECIES_ICON: Record<string, string> = { dog: '🐶', cat: '🐱', bird: '🐦', rabbit: '🐰', other: '🐾' }

type Pet = {
  id: string
  name: string
  species: string
  breed: string | null
  photo_url?: string | null
  profiles?: { full_name: string } | null
}

export default function PetSearch({
  pets, value, onChange
}: {
  pets: Pet[]; value: string; onChange: (id: string) => void
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const selected = pets.find(p => p.id === value)
  const filtered = query.length === 0
    ? pets
    : pets.filter(p => 
        p.name.toLowerCase().includes(query.toLowerCase()) || 
        (p.breed ?? '').toLowerCase().includes(query.toLowerCase()) ||
        (p.profiles?.full_name ?? '').toLowerCase().includes(query.toLowerCase())
      )

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const select = (pet: Pet) => {
    onChange(pet.id)
    setQuery('')
    setOpen(false)
  }

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {/* Input principal */}
      <div
        onClick={() => setOpen(true)}
        className="w-full px-4 py-3 rounded-lg border text-sm outline-none transition cursor-pointer flex items-center gap-2"
        style={{ borderColor: open ? 'var(--vp-coral)' : 'var(--vp-border)', background: '#fff', minHeight: 46 }}>
        {selected ? (
          <>
            {selected.photo_url ? (
              <img 
                src={selected.photo_url} 
                alt={selected.name} 
                style={{ width: 22, height: 22, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} 
              />
            ) : (
              <span>{SPECIES_ICON[selected.species]}</span>
            )}
            <span style={{ flex: 1, color: 'var(--vp-ink)', fontWeight: 500 }}>{selected.name}</span>
            {selected.breed && <span style={{ fontSize: 12, color: 'var(--vp-muted)' }}>{selected.breed}</span>}
            <button type="button" onClick={e => { e.stopPropagation(); onChange(''); setQuery('') }}
              style={{ color: 'var(--vp-muted)', fontSize: 16, lineHeight: 1, background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>×</button>
          </>
        ) : (
          <span style={{ color: 'var(--vp-muted)' }}>Seleccionar mascota…</span>
        )}
      </div>

      {/* Dropdown */}
      {open && (
        <div style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 50,
          background: '#fff', border: '1px solid var(--vp-border)', borderRadius: 12,
          boxShadow: '0 8px 24px rgba(0,0,0,.12)', marginTop: 4,
        }}>
          {/* Buscador */}
          <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--vp-border)' }}>
            <input
              autoFocus
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Buscar por nombre o raza…"
              style={{
                width: '100%', border: 'none', background: 'var(--vp-bg)',
                borderRadius: 8, padding: '8px 12px', fontSize: 13,
                fontFamily: 'inherit', outline: 'none', color: 'var(--vp-ink)',
                boxSizing: 'border-box',
              }} />
          </div>

          {/* Lista */}
          <div style={{ maxHeight: 220, overflowY: 'auto' }}>
            {filtered.length === 0 ? (
              <p style={{ padding: '12px 16px', fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
                No se encontró ninguna mascota
              </p>
            ) : filtered.map(pet => (
              <div key={pet.id}
                onClick={() => select(pet)}
                style={{
                  padding: '10px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                  cursor: 'pointer',
                  background: pet.id === value ? 'var(--vp-coral-soft)' : 'transparent',
                }}
                onMouseEnter={e => { if (pet.id !== value) (e.currentTarget as HTMLElement).style.background = 'var(--vp-bg)' }}
                onMouseLeave={e => { if (pet.id !== value) (e.currentTarget as HTMLElement).style.background = 'transparent' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                  {pet.photo_url ? (
                    <img 
                      src={pet.photo_url} 
                      alt={pet.name} 
                      style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} 
                    />
                  ) : (
                    <span style={{ fontSize: 18, flexShrink: 0 }}>{SPECIES_ICON[pet.species] || SPECIES_ICON.other || '🐾'}</span>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <p style={{ fontSize: 14, fontWeight: 600, color: pet.id === value ? 'var(--vp-coral)' : 'var(--vp-ink)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pet.name}
                    </p>
                    <p style={{ fontSize: 11, color: 'var(--vp-muted)', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {pet.breed || 'Mestizo'}
                    </p>
                  </div>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {pet.profiles?.full_name && (
                    <span style={{ fontSize: 10, color: 'var(--vp-muted)', background: 'var(--vp-bg)', padding: '2px 8px', borderRadius: 12, fontWeight: 500 }}>
                      {pet.profiles.full_name}
                    </span>
                  )}
                  {pet.id === value && <span style={{ color: 'var(--vp-coral)', fontSize: 14 }}>✓</span>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
