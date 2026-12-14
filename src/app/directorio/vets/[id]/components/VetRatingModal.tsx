'use client'

import React, { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Star, X, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'
import type { VetRatingSummary } from '@/services/ratings.service'

interface VetRatingModalProps {
  vetId: string
  vetName: string
  isOpen: boolean
  onClose: () => void
  onRatingSuccess: (summary: VetRatingSummary) => void
}

export default function VetRatingModal({
  vetId,
  vetName,
  isOpen,
  onClose,
  onRatingSuccess,
}: VetRatingModalProps) {
  const [stars, setStars] = useState(5)
  const [hovered, setHovered] = useState(0)
  const [comment, setComment] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [canRate, setCanRate] = useState(true)
  const [ineligibilityReason, setIneligibilityReason] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isOpen) return

    const controller = new AbortController()
    setLoading(true)
    setErrorMsg(null)
    setDone(false)

    fetch(`/api/directorio/vets/${vetId}/rate`, {
      signal: controller.signal,
      credentials: 'include',
    })
      .then(res => res.json())
      .then(data => {
        if (data.eligibility) {
          setCanRate(data.eligibility.canRate)
          if (!data.eligibility.canRate) {
            setIneligibilityReason(data.eligibility.reason || 'No cumples los requisitos para calificar a este veterinario.')
          } else if (data.eligibility.existingRating) {
            setStars(data.eligibility.existingRating.rating || 5)
            setComment(data.eligibility.existingRating.comment || '')
            setAnonymous(Boolean(data.eligibility.existingRating.is_anonymous))
          }
        }
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          console.error('[VetRatingModal] Error al cargar elegibilidad:', err)
        }
      })
      .finally(() => {
        setLoading(false)
      })

    return () => controller.abort()
  }, [isOpen, vetId])

  if (!isOpen || !mounted) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!stars || stars < 1 || stars > 5) return

    setSubmitting(true)
    setErrorMsg(null)

    try {
      const res = await fetch(`/api/directorio/vets/${vetId}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: stars,
          comment: comment.trim(),
          is_anonymous: anonymous,
        }),
        credentials: 'include',
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar la calificación')
      }

      setDone(true)
      if (data.summary) {
        onRatingSuccess(data.summary)
      }
      setTimeout(() => {
        onClose()
      }, 1500)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Error inesperado'
      setErrorMsg(message)
    } finally {
      setSubmitting(false)
    }
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="relative w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Botón cerrar */}
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-full hover:bg-slate-100 border-none cursor-pointer"
        >
          <X size={18} />
        </button>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-3">
            <Loader2 size={32} className="animate-spin text-[var(--vp-coral)]" />
            <p className="text-xs text-slate-500 font-medium">Verificando consultas completadas...</p>
          </div>
        ) : done ? (
          <div className="py-8 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mb-1">
              <CheckCircle size={32} strokeWidth={2.5} />
            </div>
            <h3 className="text-lg font-bold text-slate-900 m-0">¡Valoración registrada!</h3>
            <p className="text-xs text-slate-500 m-0">Gracias por ayudar a la comunidad de VetPlatform.</p>
          </div>
        ) : !canRate ? (
          <div className="py-4 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
              <AlertCircle size={26} strokeWidth={2} />
            </div>
            <h3 className="text-base font-bold text-slate-900 m-0">Consulta médica requerida</h3>
            <p className="text-xs text-slate-600 leading-relaxed max-w-xs m-0">
              {ineligibilityReason}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] transition-colors border-none cursor-pointer"
            >
              Entendido
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-center">
              <span className="inline-flex bg-red-50 text-[var(--vp-coral)] text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full mb-1">
                Opinión de Tutor
              </span>
              <h3 className="text-lg font-extrabold text-slate-900 m-0">
                Valorar atención médica
              </h3>
              <p className="text-xs text-slate-500 mt-1 mb-0">
                ¿Cómo calificarías el servicio de <strong>{vetName}</strong>?
              </p>
            </div>

            {/* Estrellas interactivas */}
            <div className="flex justify-center items-center gap-1.5 py-2">
              {[1, 2, 3, 4, 5].map(n => {
                const isSelected = n <= (hovered || stars)
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setStars(n)}
                    onMouseEnter={() => setHovered(n)}
                    onMouseLeave={() => setHovered(0)}
                    className="p-1 border-none bg-transparent cursor-pointer transition-transform hover:scale-110 active:scale-95"
                    title={`${n} estrella${n > 1 ? 's' : ''}`}
                  >
                    <Star
                      size={32}
                      strokeWidth={1}
                      fill={isSelected ? '#ffb020' : '#f1f5f9'}
                      color={isSelected ? '#ffb020' : '#cbd5e1'}
                    />
                  </button>
                )
              })}
            </div>

            {/* Comentario */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Tu opinión o comentario (opcional)
              </label>
              <textarea
                value={comment}
                onChange={e => setComment(e.target.value)}
                placeholder="Cuéntanos sobre el trato, puntualidad, claridad en el diagnóstico..."
                rows={3}
                maxLength={500}
                className="w-full text-xs rounded-xl border border-slate-200 p-3 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[var(--vp-coral)] resize-none"
              />
            </div>

            {/* Anónimo */}
            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={anonymous}
                onChange={e => setAnonymous(e.target.checked)}
                className="rounded border-slate-300 text-[var(--vp-coral)] focus:ring-[var(--vp-coral)]"
              />
              <span>Publicar como valoración anónima</span>
            </label>

            {errorMsg && (
              <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-xl text-center m-0">
                {errorMsg}
              </p>
            )}

            {/* Botón enviar */}
            <div className="pt-1 flex gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 transition-colors border-none cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting || stars < 1}
                className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] disabled:opacity-50 transition-all border-none cursor-pointer flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg"
              >
                {submitting ? (
                  <>
                    <Loader2 size={14} className="animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <span>Guardar valoración</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body
  )
}
