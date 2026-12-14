'use client'

import React, { useState, useEffect } from 'react'
import { Star, Check, Trash2, Loader2 } from 'lucide-react'
import type { ProductReview } from '@/types'
import {
  submitProductReviewAction,
  deleteProductReviewAction,
  checkVerifiedPurchaseAction,
} from '@/app/actions/store'

interface ProductReviewsSectionProps {
  productId: string
  initialReviews: ProductReview[]
  currentUserProfileId: string
}

export function ProductReviewsSection({
  productId,
  initialReviews,
  currentUserProfileId,
}: ProductReviewsSectionProps) {
  const [reviews, setReviews] = useState<ProductReview[]>(initialReviews)
  const [isVerifiedBuyer, setIsVerifiedBuyer] = useState<boolean | null>(null)

  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [reviewError, setReviewError] = useState('')

  useEffect(() => {
    let active = true
    async function verify() {
      const res = await checkVerifiedPurchaseAction(productId)
      if (active) {
        setIsVerifiedBuyer(res.isVerified)
      }
    }
    verify()
    return () => {
      active = false
    }
  }, [productId])

  const myReview = reviews.find(r => r.profile_id === currentUserProfileId)

  useEffect(() => {
    if (myReview) {
      setRating(myReview.rating)
      setComment(myReview.comment || '')
    }
  }, [myReview])

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)
    setReviewError('')

    try {
      const res = await submitProductReviewAction({
        productId,
        rating,
        comment,
      })

      if (!res.success || !res.data) {
        const errorMsg = 'error' in res ? res.error : 'Error al guardar tu valoración'
        throw new Error(errorMsg)
      }

      setReviews(prev => {
        const filtered = prev.filter(r => r.profile_id !== currentUserProfileId)
        return [res.data as ProductReview, ...filtered]
      })
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Error al guardar tu valoración')
    } finally {
      setSubmitting(false)
    }
  }

  const handleReviewDelete = async () => {
    if (!confirm('¿Estás seguro de que deseas eliminar tu valoración?')) return
    setSubmitting(true)
    setReviewError('')

    try {
      const res = await deleteProductReviewAction({ productId })
      if (!res.success) {
        throw new Error(res.error || 'Error al eliminar la valoración')
      }

      setReviews(prev => prev.filter(r => r.profile_id !== currentUserProfileId))
      setRating(5)
      setComment('')
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Error al eliminar la valoración')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Formulario de Reseña */}
      <div className="p-4 sm:p-5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="text-xs font-extrabold text-slate-900">
            {myReview ? 'Modificar tu opinión' : 'Deja una valoración sobre este producto'}
          </h4>
          {isVerifiedBuyer && (
            <span className="text-[10px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 flex items-center gap-1">
              <Check size={10} /> Comprador Verificado
            </span>
          )}
        </div>

        <form onSubmit={handleReviewSubmit} className="space-y-3">
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="p-1 text-slate-300 hover:text-amber-400 transition-colors cursor-pointer bg-transparent border-none"
                aria-label={`Calificar con ${star} estrellas`}
              >
                <Star 
                  size={18} 
                  className={star <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'} 
                />
              </button>
            ))}
            <span className="text-xs font-bold text-slate-700 ml-2">{rating} de 5 estrellas</span>
          </div>

          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Comparte tu experiencia con este producto para ayudar a otros tutores de mascotas..."
            className="w-full p-3 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 focus:outline-none focus:border-vp-coral focus:ring-1 focus:ring-vp-coral resize-none h-20"
          />

          {reviewError && (
            <p className="text-xs text-rose-500 font-semibold">{reviewError}</p>
          )}

          <div className="flex gap-2 justify-end">
            {myReview && (
              <button
                type="button"
                onClick={handleReviewDelete}
                disabled={submitting}
                className="py-2 px-3 rounded-xl bg-slate-200 text-slate-700 text-xs font-bold hover:bg-rose-100 hover:text-rose-700 transition-all cursor-pointer flex items-center gap-1 border-none disabled:opacity-50"
              >
                <Trash2 size={13} />
                <span>Eliminar</span>
              </button>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="py-2 px-4 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-xs cursor-pointer flex items-center gap-1 border-none disabled:opacity-50"
            >
              {submitting && <Loader2 size={13} className="animate-spin" />}
              <span>{myReview ? 'Actualizar' : 'Publicar Reseña'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Lista de Reseñas */}
      <div className="space-y-3">
        <h4 className="text-xs font-extrabold text-slate-900">Opiniones de Clientes ({reviews.length})</h4>
        {reviews.length > 0 ? (
          reviews.map(rev => (
            <div key={rev.id} className="p-3.5 sm:p-4 rounded-2xl border border-slate-100 bg-white space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-slate-100 flex items-center justify-center font-bold text-xs text-slate-700">
                    {rev.profiles?.full_name?.charAt(0) || 'U'}
                  </div>
                  <div>
                    <span className="font-bold text-xs text-slate-900 block leading-tight">
                      {rev.profiles?.full_name || 'Tutor Verificado'}
                    </span>
                    <span className="text-[9px] text-emerald-600 font-semibold flex items-center gap-0.5">
                      <Check size={10} />
                      Comprador Verificado
                    </span>
                  </div>
                </div>
                <div className="flex">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star 
                      key={s} 
                      size={11} 
                      className={s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'} 
                    />
                  ))}
                </div>
              </div>
              {rev.comment && (
                <p className="text-xs text-slate-600 pt-0.5 leading-relaxed">{rev.comment}</p>
              )}
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-400 py-4 text-center">Sé el primero en valorar este producto.</p>
        )}
      </div>
    </div>
  )
}
