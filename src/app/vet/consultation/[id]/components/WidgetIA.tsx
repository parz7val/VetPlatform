'use client'

import React from 'react'
import { PhoneOff, Pause, Play, Info, AlertCircle } from 'lucide-react'
import DynamicSoundWave from '@/components/video/DynamicSoundWave'
import type { WidgetIAProps } from '../types'

export function WidgetIA({
  isMobile,
  speechState,
  pauseSpeech,
  resumeSpeech,
  wrapUpPhase,
  wrapUpDictating,
  onToggleWrapUpDictation,
}: WidgetIAProps) {
  const dictationOff = wrapUpPhase && !wrapUpDictating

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
          1. ASISTENTE DE VOZ IA
        </h3>
        <Info size={15} color="#94a3b8" />
      </div>

      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 14,
          minHeight: 0,
        }}
      >
        <div
          style={{
            width: 84,
            height: 84,
            borderRadius: '50%',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            flexShrink: 0,
          }}
        >
          {dictationOff ? (
            <PhoneOff size={32} color="#94a3b8" />
          ) : speechState === 'listening' ? (
            <>
              <div
                style={{
                  position: 'absolute',
                  inset: -6,
                  borderRadius: '50%',
                  border: '2px solid #e0e7ff',
                  animation: 'ping 2s cubic-bezier(0, 0, 0.2, 1) infinite',
                }}
              />
              <DynamicSoundWave isListening={speechState === 'listening'} />
            </>
          ) : speechState === 'paused' ? (
            <div style={{ width: 32, height: 32, borderRadius: '50%', background: '#e2e8f0' }} />
          ) : (
            <Info size={32} color="#f87171" />
          )}
        </div>

        <div style={{ textAlign: 'center', width: '100%', padding: '0 4px', boxSizing: 'border-box' }}>
          <h4 style={{ margin: 0, fontSize: 14, color: 'var(--vp-ink)', fontWeight: 700, overflowWrap: 'break-word' }}>
            {dictationOff
              ? 'Escucha desactivada'
              : speechState === 'listening'
              ? 'IA escuchando...'
              : speechState === 'paused'
              ? 'IA en pausa'
              : speechState === 'denied'
              ? 'Permiso denegado'
              : speechState === 'error'
              ? 'Error de conexión'
              : 'No soportado'}
          </h4>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              color: '#64748b',
              marginTop: 4,
              lineHeight: 1.4,
              maxWidth: 240,
              marginLeft: 'auto',
              marginRight: 'auto',
              overflowWrap: 'break-word',
            }}
          >
            {dictationOff
              ? wrapUpPhase
                ? 'Consulta finalizada. Reanuda para dictar notas.'
                : 'Consulta finalizada. Escucha detenida.'
              : speechState === 'listening'
              ? 'Capturando y transcribiendo en tiempo real.'
              : speechState === 'paused'
              ? 'Toca reanudar para continuar.'
              : speechState === 'denied'
              ? 'Permite el micrófono en tu navegador.'
              : speechState === 'error'
              ? 'Error con el servicio de voz.'
              : 'Navegador no compatible. Usa Chrome.'}
          </p>
        </div>

        {dictationOff ? (
          <button
            onClick={onToggleWrapUpDictation}
            style={{
              padding: '8px 16px',
              border: '1px solid #e2e8f0',
              background: '#fff',
              color: '#475569',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Play size={14} fill="currentColor" /> Reanudar escucha
          </button>
        ) : wrapUpPhase ? (
          <button
            onClick={onToggleWrapUpDictation}
            style={{
              padding: '8px 16px',
              border: '1px solid #e2e8f0',
              background: '#fff',
              color: '#475569',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            <Pause size={14} /> Pausar escucha
          </button>
        ) : speechState !== 'unsupported' && speechState !== 'denied' && speechState !== 'error' ? (
          <button
            onClick={speechState === 'listening' ? pauseSpeech : resumeSpeech}
            style={{
              padding: '8px 16px',
              border: '1px solid #e2e8f0',
              background: '#fff',
              color: '#475569',
              borderRadius: 8,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {speechState === 'listening' ? <Pause size={14} /> : <Play size={14} fill="currentColor" />}
            {speechState === 'listening' ? 'Pausar escucha' : 'Reanudar escucha'}
          </button>
        ) : (
          (speechState === 'error' || speechState === 'denied') && (
            <button
              onClick={resumeSpeech}
              style={{
                padding: '8px 16px',
                border: '1px solid #e2e8f0',
                background: '#fff',
                color: '#475569',
                borderRadius: 8,
                fontSize: 12,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <AlertCircle size={14} /> Reintentar
            </button>
          )
        )}
      </div>

      <div
        style={{
          paddingTop: 10,
          borderTop: '1px solid #f1f5f9',
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          fontSize: 12,
          color: dictationOff
            ? '#64748b'
            : speechState === 'listening'
            ? '#059669'
            : speechState === 'paused'
            ? '#d97706'
            : '#dc2626',
          fontWeight: 500,
          flexShrink: 0,
        }}
      >
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: '50%',
            background: dictationOff
              ? '#94a3b8'
              : speechState === 'listening'
              ? '#10b981'
              : speechState === 'paused'
              ? '#f59e0b'
              : '#ef4444',
            flexShrink: 0,
          }}
        />
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {dictationOff
            ? 'Consulta finalizada'
            : speechState === 'listening'
            ? 'Escuchando activamente'
            : speechState === 'paused'
            ? 'En pausa'
            : speechState === 'denied'
            ? 'Micrófono bloqueado'
            : speechState === 'error'
            ? 'Error de servicio'
            : 'No disponible'}
        </span>
      </div>
    </div>
  )
}
