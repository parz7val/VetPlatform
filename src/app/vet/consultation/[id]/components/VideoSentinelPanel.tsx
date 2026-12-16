'use client'

import React from 'react'
import { Maximize2, PhoneOff, X } from 'lucide-react'

interface VideoSentinelPanelProps {
  appointmentId: string
  petName?: string | null
  isMobile: boolean
  isTablet: boolean
  isPiP: boolean
  showVideo: boolean
  onRestorePiP: () => void
  clinicalSnapshots: string[]
  previewSnapshot: string | null
  onSelectPreview: (snap: string | null) => void
}

export function VideoSentinelPanel({
  appointmentId,
  petName,
  isMobile,
  isTablet,
  isPiP,
  showVideo,
  onRestorePiP,
  clinicalSnapshots,
  previewSnapshot,
  onSelectPreview,
}: VideoSentinelPanelProps) {
  return (
    <>
      <div style={{
        gridColumn: isMobile ? undefined : (isTablet ? '1 / span 2' : '1'),
        gridRow: isMobile ? undefined : (isTablet ? '1' : '1 / span 2'),
        height: 'auto',
        display: isPiP ? 'none' : 'flex',
        flexDirection: 'column',
        gap: 8,
        alignSelf: isMobile ? undefined : 'start',
        overflow: 'hidden',
        minWidth: 0,
      }}>
        <div style={{
          height: isMobile ? 'min(220px, 32vh)' : (isTablet ? 240 : 260),
          maxHeight: 280,
          background: '#111827',
          borderRadius: isMobile ? 0 : 16,
          overflow: 'hidden',
          position: 'relative',
          width: '100%',
          boxShadow: isMobile ? undefined : '0 4px 6px -1px rgba(0,0,0,0.1)',
          contain: 'strict',
        }}>
          <div
            id={`video-sentinel-${appointmentId}`}
            style={{ width: '100%', height: '100%', position: 'relative' }}
          >
            {isPiP && (
              <div style={{
                position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
                alignItems: 'center', justifyContent: 'center', gap: 8, color: '#94a3b8',
                padding: 16, textAlign: 'center', background: 'rgba(15, 23, 42, 0.95)', zIndex: 2
              }}>
                <Maximize2 size={24} color="var(--vp-coral)" />
                <span style={{ fontSize: 13, fontWeight: 600, color: '#f1f5f9' }}>Llamada en ventana flotante</span>
                <button
                  type="button"
                  onClick={onRestorePiP}
                  style={{
                    marginTop: 4, padding: '6px 14px', borderRadius: 8, border: 'none',
                    background: 'var(--vp-coral)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer'
                  }}
                >
                  Restaurar a este panel
                </button>
              </div>
            )}
            {!showVideo && (
              <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, color: '#94a3b8' }}>
                <PhoneOff size={32} />
                <span style={{ fontSize: 14, fontWeight: 600 }}>Llamada finalizada</span>
              </div>
            )}
          </div>
        </div>

        {clinicalSnapshots.length > 0 && !isPiP && (
          <div style={{
            background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0',
            padding: '8px 12px', display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-coral)', letterSpacing: 0.5 }}>
                CAPTURAS CLÍNICAS ({clinicalSnapshots.length})
              </span>
              <span style={{ fontSize: 10, color: '#94a3b8' }}>Toca para ver</span>
            </div>
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 2 }}>
              {clinicalSnapshots.map((snap, i) => (
                <div
                  key={i}
                  onClick={() => onSelectPreview(snap)}
                  style={{
                    position: 'relative', width: 64, height: 44, borderRadius: 6,
                    overflow: 'hidden', border: '1.5px solid var(--vp-coral)', flexShrink: 0,
                    cursor: 'pointer', boxShadow: '0 2px 4px rgba(0,0,0,0.08)'
                  }}
                  title={`Ver captura ${i + 1}`}
                >
                  <img src={snap} alt={`Captura ${i + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {previewSnapshot && (
        <div
          onClick={() => onSelectPreview(null)}
          style={{
            position: 'fixed', inset: 0, zIndex: 10000,
            background: 'rgba(0,0,0,0.82)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              background: '#1e293b', borderRadius: 16, overflow: 'hidden',
              maxWidth: 720, width: '100%', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)',
              border: '1px solid rgba(255,255,255,0.15)', display: 'flex', flexDirection: 'column'
            }}
          >
            <div style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
              <span style={{ color: '#fff', fontSize: 13, fontWeight: 700 }}>Captura Clínica de Consulta</span>
              <button onClick={() => onSelectPreview(null)} style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 4 }}>
                <X size={18} />
              </button>
            </div>
            <div style={{ padding: 12, background: '#0b0f19', display: 'flex', justifyContent: 'center' }}>
              <img src={previewSnapshot} alt="Captura Clínica" style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: 8, objectFit: 'contain' }} />
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'flex-end', gap: 8, background: '#1e293b' }}>
              <a
                href={previewSnapshot}
                download={`captura-clinica-${petName || 'mascota'}.jpg`}
                style={{
                  padding: '8px 16px', borderRadius: 8, background: 'var(--vp-coral)', color: '#fff',
                  fontSize: 12, fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6
                }}
              >
                Descargar imagen
              </a>
              <button
                onClick={() => onSelectPreview(null)}
                style={{ padding: '8px 16px', borderRadius: 8, background: 'rgba(255,255,255,0.1)', color: '#fff', border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
