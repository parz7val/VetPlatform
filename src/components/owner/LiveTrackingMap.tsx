'use client'

import React from 'react'
import { MapPin, AlertTriangle, Wifi, WifiOff } from 'lucide-react'
import { useLiveTracking } from '@/hooks/useLiveTracking'

export default function LiveTrackingMap({ appointmentId }: { appointmentId: string }) {
  const { coords, history, signalStatus, initialCoords } = useLiveTracking(appointmentId)

  // Translate lat/lng deltas to SVG space (200x200 canvas)
  const getSvgPoint = (lat: number, lng: number) => {
    if (!initialCoords) return { x: 100, y: 100 }
    const scale = 200000 // Approximate zoom scale for local movements
    const x = 100 + (lng - initialCoords.lng) * scale
    const y = 100 - (lat - initialCoords.lat) * scale
    // Constrain inside SVG padding
    return {
      x: Math.min(185, Math.max(15, x)),
      y: Math.min(185, Math.max(15, y)),
    }
  }

  const currentPoint = coords ? getSvgPoint(coords.lat, coords.lng) : { x: 100, y: 100 }

  return (
    <div style={{
      background: 'var(--vp-white)',
      border: '1px solid var(--vp-border)',
      borderRadius: 16,
      padding: 16,
      marginTop: 16,
      boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
      fontFamily: 'var(--vp-font-body)',
    }}>
      {/* Header Info */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: '50%',
            background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <MapPin size={15} />
          </div>
          <div>
            <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)' }}>
              Ubicación del Veterinario
            </h4>
            <p style={{ margin: 0, fontSize: 10, color: 'var(--vp-muted)' }}>
              Seguimiento de trayecto en vivo
            </p>
          </div>
        </div>

        {/* Signal Status Dot */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {signalStatus === 'connected' && (
            <>
              <span style={{ position: 'relative', display: 'flex', width: 8, height: 8 }}>
                <span style={{ position: 'absolute', display: 'inline-flex', width: '100%', height: '100%', borderRadius: '50%', background: '#10b981', opacity: 0.75, animation: 'live-pulse 1.5s infinite' }} />
                <span style={{ position: 'relative', display: 'inline-flex', borderRadius: '50%', width: 8, height: 8, background: '#10b981' }} />
              </span>
              <span style={{ fontSize: 10, fontWeight: 700, color: '#10b981', textTransform: 'uppercase' }}>En vivo</span>
            </>
          )}
          {signalStatus === 'connecting' && (
            <>
              <Wifi size={14} style={{ color: '#f59e0b', animation: 'live-pulse 1.2s infinite' }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase' }}>Buscando señal...</span>
            </>
          )}
          {signalStatus === 'disconnected' && (
            <>
              <WifiOff size={14} style={{ color: '#ef4444' }} />
              <span style={{ fontSize: 10, fontWeight: 700, color: '#ef4444', textTransform: 'uppercase' }}>Sin señal</span>
            </>
          )}
        </div>
      </div>

      {/* SVG Canvas Map */}
      <div style={{
        position: 'relative',
        width: '100%',
        height: 180,
        background: '#f8fafc',
        borderRadius: 12,
        border: '1px solid #f1f5f9',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        {/* Grid Background Pattern */}
        <div style={{
          position: 'absolute', inset: 0,
          backgroundImage: 'radial-gradient(#e2e8f0 1px, transparent 1px)',
          backgroundSize: '16px 16px',
          opacity: 0.6,
        }} />

        {coords ? (
          <svg style={{ width: '100%', height: '100%', position: 'relative', zIndex: 2 }}>
            {/* Draw Travel History Route Line */}
            {history.length > 1 && (
              <polyline
                fill="none"
                stroke="var(--vp-coral)"
                strokeWidth="2.5"
                strokeDasharray="4 3"
                points={history
                  .map((p) => {
                    const pt = getSvgPoint(p.lat, p.lng)
                    return `${pt.x},${pt.y}`
                  })
                  .join(' ')}
              />
            )}

            {/* Starting operations point */}
            {history.length > 0 && (
              <circle
                cx={getSvgPoint(history[0].lat, history[0].lng).x}
                cy={getSvgPoint(history[0].lat, history[0].lng).y}
                r="5"
                fill="#64748b"
                stroke="#fff"
                strokeWidth="1.5"
              />
            )}

            {/* Current Vet Position Pulsing Target */}
            <circle
              cx={currentPoint.x}
              cy={currentPoint.y}
              r="12"
              fill="rgba(239, 68, 68, 0.15)"
              stroke="none"
              style={{ animation: 'live-pulse 2s infinite' }}
            />
            <circle
              cx={currentPoint.x}
              cy={currentPoint.y}
              r="6"
              fill="var(--vp-coral)"
              stroke="#fff"
              strokeWidth="2"
            />
          </svg>
        ) : (
          <div style={{
            position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column',
            alignItems: 'center', gap: 6, color: 'var(--vp-muted)',
          }}>
            <Wifi size={24} style={{ color: '#cbd5e1', animation: 'live-pulse 1.5s infinite' }} />
            <span style={{ fontSize: 11, fontWeight: 500 }}>Esperando reporte de ubicación...</span>
          </div>
        )}
      </div>

      {/* Connection Failure/Degraded Alert */}
      {signalStatus === 'disconnected' && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '8px 12px', background: '#fef2f2',
          border: '1px solid #fecaca', borderRadius: 8,
          color: '#ef4444', fontSize: 11, fontWeight: 600,
          marginTop: 10,
          animation: 'live-pulse-soft 2s infinite',
        }}>
          <AlertTriangle size={14} style={{ flexShrink: 0 }} />
          <span>Conexión inestable con el transportador. Intentando reconectar...</span>
        </div>
      )}

      {/* Lat/Lng Text details */}
      {coords && (
        <div style={{ display: 'flex', gap: 12, marginTop: 10, justifyContent: 'center' }}>
          <div style={{ fontSize: 10, color: 'var(--vp-muted)' }}>
            <strong>Latitud:</strong> {coords.lat.toFixed(6)}
          </div>
          <div style={{ fontSize: 10, color: 'var(--vp-muted)' }}>
            <strong>Longitud:</strong> {coords.lng.toFixed(6)}
          </div>
        </div>
      )}

      <style>{`
        @keyframes live-pulse {
          0% { transform: scale(0.95); opacity: 1; box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
          70% { transform: scale(1.1); opacity: 0.5; box-shadow: 0 0 0 8px rgba(239, 68, 68, 0); }
          100% { transform: scale(0.95); opacity: 1; box-shadow: 0 0 0 0 rgba(239, 68, 68, 0); }
        }
        @keyframes live-pulse-soft {
          0%, 100% { opacity: 0.9; }
          50% { opacity: 0.65; }
        }
      `}</style>
    </div>
  )
}
