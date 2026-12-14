'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Video, Star, CheckCircle } from 'lucide-react'

export interface RatingModalProps {
  appointmentId: string
  petName: string
  ratedBy?: 'owner' | 'vet'
  onDone: () => void
}

/** ──────────────────────────────────────────────────────────────────────────
 *  Post-call rating modal
 * ───────────────────────────────────────────────────────────────────────── */
export function RatingModal({
  appointmentId,
  petName,
  ratedBy = 'owner',
  onDone,
}: RatingModalProps) {
  const [stars, setStars]       = useState(0)
  const [hovered, setHovered]   = useState(0)
  const [comment, setComment]   = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone]         = useState(false)

  const submit = async () => {
    if (!stars) return
    setSubmitting(true)
    try {
      await fetch(`/api/appointments/${appointmentId}/rate`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ rating: stars, comment, is_anonymous: anonymous, rated_by: ratedBy }),
        credentials: 'include',
      })
    } catch (err: any) {
      console.error('[RatingModal] Error:', err.message)
    }
    setDone(true)
    setTimeout(onDone, 1800)
  }

  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null

  return createPortal(
    <div style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,.7)',
      zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      <div style={{
        background: '#fff', borderRadius: 24, padding: '28px 24px',
        maxWidth: 360, width: '100%', textAlign: 'center',
        boxShadow: '0 24px 48px rgba(0,0,0,.3)',
      }}>
        {done ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'center', color: '#16a34a', marginBottom: 12 }}>
              <CheckCircle size={48} strokeWidth={2} />
            </div>
            <p style={{ fontSize: 16, fontWeight: 700, color: '#1c1c1e', margin: 0 }}>¡Gracias por tu opinión!</p>
          </>
        ) : (
          <>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: 'linear-gradient(135deg,#6366f1,#818cf8)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <Video size={22} color="#fff" strokeWidth={2.5} />
            </div>
            <p style={{ fontSize: 17, fontWeight: 700, color: '#1c1c1e', margin: '0 0 4px' }}>
              ¿Cómo fue la videollamada?
            </p>
            <p style={{ fontSize: 13, color: '#8e8e93', margin: '0 0 20px' }}>
              Consulta virtual con el veterinario de {petName}
            </p>

            {/* Stars */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStars(n)}
                  onMouseEnter={() => setHovered(n)}
                  onMouseLeave={() => setHovered(0)}
                  style={{ border: 'none', background: 'none', cursor: 'pointer', padding: 2 }}
                >
                  <Star
                    size={32}
                    strokeWidth={1.5}
                    style={{
                      fill:  n <= (hovered || stars) ? '#f59e0b' : 'none',
                      color: n <= (hovered || stars) ? '#f59e0b' : '#d1d5db',
                      transition: 'all .15s',
                    }}
                  />
                </button>
              ))}
            </div>

            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Cuéntanos más (opcional)…"
              rows={2}
              style={{
                width: '100%', border: 'none', background: '#f2f2f7', borderRadius: 12,
                padding: '11px 14px', fontSize: 14, fontFamily: 'inherit',
                resize: 'none', boxSizing: 'border-box', marginBottom: 12,
              }}
            />

            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', marginBottom: 20, justifyContent: 'center' }}>
              <button
                type="button"
                onClick={() => setAnonymous(a => !a)}
                style={{
                  width: 38, height: 22, borderRadius: 100, border: 'none', cursor: 'pointer',
                  background: anonymous ? 'var(--vp-coral)' : '#d1d5db',
                  position: 'relative', flexShrink: 0, transition: 'background .2s',
                }}
              >
                <span style={{
                  position: 'absolute', top: 2, width: 18, height: 18,
                  background: '#fff', borderRadius: '50%', boxShadow: '0 1px 3px rgba(0,0,0,.2)',
                  transition: 'transform .2s',
                  transform: anonymous ? 'translateX(18px)' : 'translateX(2px)',
                }} />
              </button>
              <span style={{ fontSize: 13, color: '#3c3c43' }}>Calificar de forma anónima</span>
            </label>

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" onClick={onDone}
                style={{ flex: 1, border: 'none', borderRadius: 12, padding: '12px', background: '#f2f2f7', color: '#8e8e93', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit' }}>
                Omitir
              </button>
              <button type="button" onClick={submit} disabled={!stars || submitting}
                style={{ flex: 2, border: 'none', borderRadius: 12, padding: '12px', background: 'var(--vp-coral)', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'inherit', opacity: (!stars || submitting) ? .6 : 1 }}>
                {submitting ? 'Enviando…' : 'Enviar calificación'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  )
}

export default RatingModal
