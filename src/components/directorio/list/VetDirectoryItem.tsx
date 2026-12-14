'use client'

import React from 'react'
import { Star, Check, ChevronRight } from 'lucide-react'
import type { Veterinarian } from '../types'

interface VetDirectoryItemProps {
  vet: Veterinarian
  isCurrentPrimary: boolean
  isSelectionMode: boolean
  currentWizardVetId: string | null
  onSelect: (vet: Veterinarian) => void
}

export default function VetDirectoryItem({
  vet,
  isCurrentPrimary,
  isSelectionMode,
  currentWizardVetId,
  onSelect,
}: VetDirectoryItemProps) {
  const vetInitial = vet.full_name?.[0]?.toUpperCase() ?? '👤'

  return (
    <div className="vet-list-row" onClick={() => onSelect(vet)}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, flex: 1 }}>
        {vet.avatar_url ? (
          <img
            src={vet.avatar_url}
            alt={vet.full_name}
            style={{
              width: 46,
              height: 46,
              borderRadius: '50%',
              objectFit: 'cover',
              border: '1.5px solid var(--vp-border)',
              flexShrink: 0,
            }}
          />
        ) : (
          <div
            style={{
              width: 46,
              height: 46,
              borderRadius: '50%',
              background: 'var(--vp-surface)',
              color: 'var(--vp-muted)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 18,
              flexShrink: 0,
            }}
          >
            {vetInitial}
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <span
            style={{
              font: 'var(--vp-text-body)',
              fontWeight: 700,
              color: 'var(--vp-ink)',
              display: 'block',
              marginBottom: 1,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {vet.full_name}{' '}
            {isCurrentPrimary && (
              <span
                style={{
                  fontSize: 9.5,
                  fontWeight: 700,
                  padding: '2px 8px',
                  borderRadius: 99,
                  background: '#e6f4ea',
                  color: '#137333',
                  marginLeft: 4,
                }}
              >
                Actual
              </span>
            )}
          </span>
          <span style={{ fontSize: 11.5, color: 'var(--vp-muted)', display: 'block', marginBottom: 2 }}>
            {vet.clinics || 'Medicina General'}
            {vet.city && vet.state ? ` · ${vet.city}, ${vet.state}` : ''}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 3 }}>
            {Array.from({ length: 5 }).map((_, index) => {
              const starValue = index + 1
              const isFilled = vet.rating.count > 0 && starValue <= Math.round(vet.rating.average)
              return (
                <Star
                  key={index}
                  size={12}
                  fill={isFilled ? '#f59e0b' : '#e2e8f0'}
                  color={isFilled ? '#f59e0b' : '#e2e8f0'}
                  strokeWidth={0}
                />
              )
            })}
            {vet.rating.count > 0 ? (
              <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--vp-ink)', marginLeft: 4 }}>
                {vet.rating.average.toFixed(1).replace('.', ',')}
              </span>
            ) : (
              <span style={{ fontSize: 11, color: 'var(--vp-muted)', fontStyle: 'italic', marginLeft: 4 }}>
                Sin valoraciones
              </span>
            )}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 10 }}>
        {isSelectionMode ? (
          currentWizardVetId === vet.id ? (
            <div
              style={{
                padding: '6px 14px',
                borderRadius: '12px',
                background: '#e6f4ea',
                color: '#137333',
                border: '1.5px solid #137333',
                fontSize: '12px',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
              }}
            >
              <Check size={14} strokeWidth={3} />
              <span className="hidden sm:inline">Seleccionado</span>
            </div>
          ) : (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onSelect(vet)
              }}
              style={{
                padding: '6px 14px',
                borderRadius: '12px',
                background: 'var(--vp-coral)',
                color: '#ffffff',
                border: 'none',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'all 0.15s',
                boxShadow: 'var(--vp-shadow-sm)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              type="button"
            >
              <span className="hidden sm:inline">Seleccionar y Continuar</span>
              <span className="sm:hidden">Seleccionar</span>
            </button>
          )
        ) : isCurrentPrimary ? (
          <div
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: '#e6f4ea',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#137333',
            }}
          >
            <Check size={14} strokeWidth={3} />
          </div>
        ) : (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onSelect(vet)
            }}
            style={{
              width: 26,
              height: 26,
              borderRadius: '50%',
              background: 'var(--vp-coral-soft)',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--vp-coral-dark)',
              cursor: 'pointer',
              transition: 'all 0.15s',
            }}
            type="button"
          >
            <ChevronRight size={14} strokeWidth={2.5} />
          </button>
        )}
      </div>
    </div>
  )
}
