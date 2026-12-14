'use client'

import React from 'react'
import { Info, Trash2, ArrowLeftRight, Loader2 } from 'lucide-react'
import type { WidgetTranscriptProps } from '../types'

export function WidgetTranscript({
  isMobile,
  speechEntries,
  clearSpeech,
  transcriptScrollRef,
  canInvertSpeakers,
  onInvertSpeakers,
  inverting,
  invertError,
  invertWarning,
}: WidgetTranscriptProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        padding: isMobile ? 14 : 18,
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
          flexShrink: 0,
        }}
      >
        <h3
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--vp-brand)',
            letterSpacing: 0.5,
          }}
        >
          2. TRANSCRIPCIÓN EN TIEMPO REAL
        </h3>
        <Info size={15} color="#94a3b8" />
      </div>

      {(invertError || invertWarning) && (
        <p
          style={{
            margin: '0 0 10px',
            fontSize: 11,
            color: invertError ? '#dc2626' : '#b45309',
            background: invertError ? '#fef2f2' : '#fffbeb',
            padding: '6px 10px',
            borderRadius: 6,
            overflowWrap: 'break-word',
          }}
        >
          {invertError || invertWarning}
        </p>
      )}

      <div
        ref={transcriptScrollRef}
        style={{
          flex: 1,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
          minHeight: 0,
          paddingRight: 4,
        }}
      >
        {speechEntries.length === 0 ? (
          <div
            style={{
              flex: 1,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              padding: 20,
            }}
          >
            <p style={{ margin: 0, fontSize: 13 }}>Esperando que alguien hable...</p>
          </div>
        ) : (
          speechEntries.map((entry) => (
            <div key={entry.id} style={{ opacity: entry.interim ? 0.7 : 1 }}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', marginBottom: 2 }}>
                <span style={{ fontSize: 11, color: '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                  {entry.timestamp.slice(0, 8)}
                </span>
                <span
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    color: entry.speaker === 'vet' ? 'var(--vp-brand)' : '#475569',
                  }}
                >
                  {entry.speaker === 'vet' ? 'Veterinaria' : 'Tutor'}
                </span>
              </div>
              <p
                style={{
                  margin: 0,
                  fontSize: 13,
                  color: '#334155',
                  lineHeight: 1.5,
                  fontStyle: entry.interim ? 'italic' : 'normal',
                  overflowWrap: 'break-word',
                  wordBreak: 'break-word',
                }}
              >
                {entry.text}
              </p>
            </div>
          ))
        )}
      </div>

      <div
        style={{
          paddingTop: 12,
          borderTop: '1px solid #e2e8f0',
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 8,
          flexShrink: 0,
          flexWrap: 'wrap',
        }}
      >
        <button
          onClick={clearSpeech}
          style={{
            padding: '6px 12px',
            background: 'transparent',
            color: '#64748b',
            border: '1px solid #e2e8f0',
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
          }}
        >
          <Trash2 size={14} /> Limpiar
        </button>

        {canInvertSpeakers && (
          <button
            onClick={onInvertSpeakers}
            disabled={inverting}
            title="Corrige si la IA asignó Veterinaria y Tutor al revés"
            style={{
              padding: '6px 12px',
              background: 'transparent',
              color: '#64748b',
              border: '1px solid #e2e8f0',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: inverting ? 'default' : 'pointer',
              opacity: inverting ? 0.6 : 1,
              whiteSpace: 'nowrap',
            }}
          >
            {inverting ? <Loader2 size={14} className="animate-spin" /> : <ArrowLeftRight size={14} />}
            <span>Invertir hablantes</span>
          </button>
        )}
      </div>
    </div>
  )
}
