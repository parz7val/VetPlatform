'use client'

import React from 'react'
import { Search, Loader2, X, Star } from 'lucide-react'
import type { ColleagueProfile } from '../types'
import { SearchCard } from './SearchCard'

export interface TeamSearchViewProps {
  query: string
  onQueryChange: (val: string) => void
  onClearQuery: () => void
  searching: boolean
  searched: boolean
  results: ColleagueProfile[]
  onViewProfile: (v: ColleagueProfile) => void
  onConnect: (id: string) => void
  onChat: (id: string) => void
  connectingId: string | null
  chattingId: string | null
}

export function TeamSearchView({
  query,
  onQueryChange,
  onClearQuery,
  searching,
  searched,
  results,
  onViewProfile,
  onConnect,
  onChat,
  connectingId,
  chattingId,
}: TeamSearchViewProps) {
  return (
    <div>
      {/* Search bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          background: '#fff',
          borderRadius: 16,
          border: '1.5px solid var(--vp-border)',
          padding: '10px 14px',
          marginBottom: 20,
          transition: 'border-color .15s',
        }}
        onFocusCapture={(e) => (e.currentTarget.style.borderColor = 'var(--vp-coral)')}
        onBlurCapture={(e) => (e.currentTarget.style.borderColor = 'var(--vp-border)')}
      >
        <Search size={17} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Busca veterinarios por nombre…"
          style={{
            flex: 1,
            border: 'none',
            outline: 'none',
            background: 'transparent',
            fontSize: 14,
            color: 'var(--vp-ink)',
            fontFamily: 'var(--vp-font-body)',
          }}
        />
        {searching && (
          <Loader2
            size={15}
            className="animate-spin"
            style={{ color: 'var(--vp-coral)', flexShrink: 0 }}
          />
        )}
        {!searching && query && (
          <button
            type="button"
            onClick={onClearQuery}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              color: 'var(--vp-muted)',
              padding: 2,
              display: 'flex',
              flexShrink: 0,
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* States */}
      {!searched && !searching && (
        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
          <Search
            size={32}
            style={{ color: 'var(--vp-muted)', marginBottom: 12 }}
            strokeWidth={1.5}
          />
          <p style={{ fontSize: 14, color: 'var(--vp-muted)', margin: 0 }}>
            Escribe un nombre para buscar veterinarios en la plataforma
          </p>
        </div>
      )}

      {searched && results.length === 0 && (
        <div style={{ textAlign: 'center', padding: '40px 20px' }}>
          <Star
            size={32}
            style={{ color: 'var(--vp-muted)', marginBottom: 12 }}
            strokeWidth={1.5}
          />
          <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
            Sin resultados
          </p>
          <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
            No se encontraron veterinarios con ese nombre.
          </p>
        </div>
      )}

      {results.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <p
            style={{
              margin: '0 2px 6px',
              fontSize: 11,
              fontWeight: 700,
              color: 'var(--vp-muted)',
              textTransform: 'uppercase',
              letterSpacing: '.06em',
            }}
          >
            {results.length} {results.length === 1 ? 'resultado' : 'resultados'}
          </p>
          {results.map((v) => (
            <SearchCard
              key={v.id}
              vet={v}
              onViewProfile={onViewProfile}
              onConnect={onConnect}
              onChat={onChat}
              connectingId={connectingId}
              chattingId={chattingId}
            />
          ))}
        </div>
      )}
    </div>
  )
}
