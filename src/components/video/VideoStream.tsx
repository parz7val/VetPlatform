'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Volume2 } from 'lucide-react'

export interface VideoStreamProps {
  stream: MediaStream | null
  muted?: boolean
  style?: React.CSSProperties
  videoRef?: React.RefObject<HTMLVideoElement | null>
}

/** ── Utilidad para enlazar y reproducir un stream de video de forma segura y óptima ── */
export function VideoStream({
  stream,
  muted = false,
  style,
  videoRef,
}: VideoStreamProps) {
  const localRef = useRef<HTMLVideoElement>(null)
  const actualRef = videoRef || localRef
  const [autoplayBlocked, setAutoplayBlocked] = useState(false)

  const playVideo = () => {
    if (actualRef.current) {
      actualRef.current.play().then(() => {
        setAutoplayBlocked(false)
      }).catch((err: unknown) => {
        console.warn('[VideoStream] play() warning (non-fatal):', err)
        if (!muted && err instanceof DOMException && err.name === 'NotAllowedError') {
          setAutoplayBlocked(true)
        }
      })
    }
  }

  useEffect(() => {
    if (actualRef.current) {
      if (actualRef.current.srcObject !== stream) {
        actualRef.current.srcObject = stream
      }
      if (stream) {
        actualRef.current.play().then(() => {
          setAutoplayBlocked(false)
        }).catch((err: unknown) => {
          if (err instanceof DOMException && err.name === 'AbortError') return
          console.warn('[VideoStream] play() warning (non-fatal):', err)
          if (!muted && err instanceof DOMException && err.name === 'NotAllowedError') {
            setAutoplayBlocked(true)
          }
        })
      }
    }
  }, [stream, actualRef, muted])

  const hasVideo = Boolean(
    stream &&
    stream.getVideoTracks().length > 0 &&
    stream.getVideoTracks().some(t => t.readyState === 'live')
  )

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <video
        ref={actualRef}
        autoPlay
        playsInline
        muted={muted}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: hasVideo ? 'block' : 'none',
          ...style
        }}
      />
      {!hasVideo && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          gap: 12, zIndex: 10, padding: 16,
        }}>
          <div style={{
            width: 72, height: 72, borderRadius: '50%',
            background: 'rgba(59, 169, 156, 0.15)',
            border: '2px solid rgba(59, 169, 156, 0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: '0 0 24px rgba(59, 169, 156, 0.2)',
          }}>
            <Volume2 size={32} color="var(--vp-coral, #3ba99c)" />
          </div>
          <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 14, fontWeight: 600, margin: 0 }}>
            Llamada de voz activa
          </p>
          <span style={{ color: 'rgba(255,255,255,0.45)', fontSize: 12 }}>
            El participante está conectado por audio
          </span>
        </div>
      )}
      {autoplayBlocked && (
        <div style={{
          position: 'absolute', inset: 0,
          background: 'rgba(0,0,0,0.65)',
          backdropFilter: 'blur(4px)',
          display: 'flex', flexDirection: 'column',
          alignItems: 'center', justifyContent: 'center',
          gap: 12, zIndex: 25, padding: 16,
        }}>
          <p style={{ color: '#fff', fontSize: 13, fontWeight: 600, margin: 0, textAlign: 'center' }}>
            El navegador requiere interacción para activar el audio
          </p>
          <button
            type="button"
            onClick={playVideo}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 8,
              padding: '10px 18px', borderRadius: 12, border: 'none',
              background: 'var(--vp-coral, #3ba99c)', color: '#fff',
              fontSize: 13, fontWeight: 700, cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(59, 169, 156, 0.4)',
            }}
          >
            <Volume2 size={16} /> Activar audio y video
          </button>
        </div>
      )}
    </div>
  )
}

export default VideoStream
