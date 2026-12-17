'use client'

import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'
import { Star, Clock, X, Calendar } from 'lucide-react'
import type { ServiceReview } from '../types'

const DEFAULT_SERVICE_IMAGES = [
  'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?q=80&w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?q=80&w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1576091160550-2173dba999ef?q=80&w=600&auto=format&fit=crop'
]

interface ServiceDetailModalProps {
  service: any
  vetId: string
  onClose: () => void
  onUpdateMetrics: (id: string, average: number, count: number) => void
}

export default function ServiceDetailModal({
  service,
  vetId,
  onClose,
  onUpdateMetrics
}: ServiceDetailModalProps) {
  const router = useRouter()
  const [reviews, setReviews] = useState<ServiceReview[]>([])
  const [images, setImages] = useState<string[]>([])
  const [newAuthor, setNewAuthor] = useState('')
  const [newRating, setNewRating] = useState(5)
  const [newComment, setNewComment] = useState('')
  const [activeImageIndex, setActiveImageIndex] = useState(0)

  useEffect(() => {
    const savedReviews = localStorage.getItem(`service_reviews_${service.id}`)
    if (savedReviews) {
      try {
        setReviews(JSON.parse(savedReviews))
      } catch {
        setReviews([])
      }
    } else {
      const initialReviews: ServiceReview[] = [
        { id: '1', author: 'María Paz', rating: 5, comment: 'Excelente atención, la doctora fue muy paciente.', date: '15/06/2026' },
        { id: '2', author: 'Ignacio G.', rating: 4, comment: 'Muy profesional y puntual con los tiempos.', date: '12/06/2026' },
        { id: '3', author: 'Camila R.', rating: 5, comment: 'Excelente trato, mi mascota estuvo súper tranquila.', date: '10/06/2026' }
      ]
      setReviews(initialReviews)
      localStorage.setItem(`service_reviews_${service.id}`, JSON.stringify(initialReviews))
    }

    const savedImages = localStorage.getItem(`service_images_${service.id}`)
    if (savedImages) {
      try {
        setImages(JSON.parse(savedImages))
      } catch {
        setImages(DEFAULT_SERVICE_IMAGES)
      }
    } else {
      setImages(DEFAULT_SERVICE_IMAGES)
      localStorage.setItem(`service_images_${service.id}`, JSON.stringify(DEFAULT_SERVICE_IMAGES))
    }
  }, [service.id])

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    const newReview: ServiceReview = {
      id: Date.now().toString(),
      author: newAuthor.trim() || 'Tutor Anónimo',
      rating: newRating,
      comment: newComment.trim(),
      date: formatDate(new Date(), { preset: 'short', locale: 'es-CL' })
    }

    const updatedReviews = [newReview, ...reviews]
    setReviews(updatedReviews)
    localStorage.setItem(`service_reviews_${service.id}`, JSON.stringify(updatedReviews))

    const sum = updatedReviews.reduce((acc, r) => acc + r.rating, 0)
    const avg = sum / updatedReviews.length
    onUpdateMetrics(service.id, avg, updatedReviews.length)

    setNewAuthor('')
    setNewRating(5)
    setNewComment('')
  }

  const ratingAvg = reviews.length > 0 
    ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length 
    : 0

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[90vh]">
        
        <div className="p-4 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
          <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Detalles del Servicio</span>
          <button 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors flex items-center justify-center border-none cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1 p-6 space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-start gap-4">
            <div>
              <h2 className="text-xl font-extrabold text-slate-800" style={{ fontFamily: 'var(--vp-font-display)' }}>
                {service.name}
              </h2>
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <Clock size={11} className="text-slate-400" />
                  {service.duration_minutes} min
                </span>
                <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full capitalize">
                  {service.modality === 'ambas' ? 'Presencial u Online' : service.modality}
                </span>
                <div className="flex items-center gap-1 text-xs text-slate-500 font-bold ml-2">
                  <Star size={12} fill="#ffb020" color="#ffb020" strokeWidth={0} />
                  <span>{ratingAvg.toFixed(1)}</span>
                  <span className="text-slate-400 font-normal">({reviews.length} reseñas)</span>
                </div>
              </div>
            </div>
            <div className="text-2xl font-black text-slate-900 md:text-right shrink-0">
              {formatCurrency(service.price)}
            </div>
          </div>

          {service.description && (
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100/50">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1.5">Descripción</h4>
              <p className="text-xs text-slate-600 leading-relaxed">{service.description}</p>
            </div>
          )}

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Galería de Imágenes ({images.length})</h4>
            </div>

            {images.length > 0 && (
              <div className="space-y-2">
                <div className="relative aspect-video w-full rounded-2xl overflow-hidden border border-slate-100 bg-slate-50">
                  <img 
                    src={images[activeImageIndex]} 
                    alt="Imagen de servicio" 
                    className="w-full h-full object-cover transition-all duration-300"
                  />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto pb-1 max-w-full">
                  {images.map((img, idx) => (
                    <button
                      key={idx}
                      onClick={() => setActiveImageIndex(idx)}
                      className={`relative w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 p-0 cursor-pointer transition-all ${
                        activeImageIndex === idx ? 'border-vp-coral scale-[1.03] shadow-xs' : 'border-slate-100 hover:border-slate-200'
                      }`}
                    >
                      <img src={img} alt="Thumbnail" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <hr className="border-slate-100" />

          <div className="space-y-4">
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Reseñas de Tutores ({reviews.length})</h4>

            <form onSubmit={handleAddReview} className="bg-slate-50 border border-slate-100 rounded-2xl p-4 space-y-3">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">Escribir una reseña</span>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  placeholder="Tu Nombre (ej. María Paz)"
                  value={newAuthor}
                  onChange={e => setNewAuthor(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-vp-coral"
                />
                
                <div className="flex items-center gap-1.5 self-center">
                  <span className="text-xs text-slate-500 font-bold mr-1">Valoración:</span>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, idx) => {
                      const starVal = idx + 1
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setNewRating(starVal)}
                          className="p-0 border-none bg-transparent cursor-pointer"
                        >
                          <Star
                            size={16}
                            fill={starVal <= newRating ? '#ffb020' : 'none'}
                            color={starVal <= newRating ? '#ffb020' : '#cbd5e1'}
                            strokeWidth={starVal <= newRating ? 0 : 2}
                          />
                        </button>
                      )
                    })}
                  </div>
                </div>
              </div>

              <div className="flex gap-2">
                <textarea
                  placeholder="Comparte tu experiencia con este servicio clínico..."
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  rows={2}
                  required
                  className="flex-1 p-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-vp-coral resize-none"
                />
                <button
                  type="submit"
                  className="px-4 bg-vp-coral hover:bg-vp-coral-dark text-white rounded-xl text-xs font-bold transition-colors border-none cursor-pointer flex items-center justify-center shrink-0 self-end h-9"
                >
                  Publicar
                </button>
              </div>
            </form>

            <div className="space-y-3 max-h-[250px] overflow-y-auto pr-1">
              {reviews.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">Aún no hay opiniones para este servicio. ¡Sé el primero en dejar una!</p>
              ) : (
                reviews.map(rev => (
                  <div key={rev.id} className="p-3 bg-white border border-slate-100 rounded-xl space-y-1.5 shadow-2xs">
                    <div className="flex justify-between items-center">
                      <span className="font-bold text-xs text-slate-800">{rev.author}</span>
                      <span className="text-[10px] text-slate-400">{rev.date}</span>
                    </div>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star
                          key={idx}
                          size={11}
                          fill={idx < rev.rating ? '#ffb020' : 'none'}
                          color={idx < rev.rating ? '#ffb020' : '#cbd5e1'}
                          strokeWidth={idx < rev.rating ? 0 : 2}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-slate-600 leading-normal">{rev.comment}</p>
                  </div>
                ))
              )}
            </div>
          </div>

        </div>

        {/* Footer fijo con CTA de Agendamiento */}
        <div className="p-4 border-t border-slate-100 bg-white/95 backdrop-blur-xs flex items-center justify-between gap-4 shrink-0 shadow-lg">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 block">Precio del Servicio</span>
            <span className="text-xl font-black text-slate-900">{formatCurrency(service.price)}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              router.push(`/owner/appointments/book?vet=${vetId}&service=${service.id}`)
            }}
            className="flex-1 py-3 px-6 bg-vp-coral hover:bg-vp-coral-dark text-white font-extrabold rounded-2xl text-sm transition-all shadow-md hover:shadow-lg active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer border-none"
          >
            <Calendar size={18} />
            <span>Agendar este servicio</span>
          </button>
        </div>

      </div>
    </div>
  )
}
