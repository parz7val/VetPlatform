'use client'

import React, { useState, useEffect, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toggleVetAffiliationAction } from '@/app/actions/patients'
import {
  ArrowLeft,
  Star,
  MapPin,
  Check,
  Loader2,
  Calendar,
  ShieldCheck,
  UserPlus,
  RefreshCw,
  MessageSquare
} from 'lucide-react'
import { type VetProfileData, getVetDisplayName } from '../types'
import VetServicesMarketplace, { type EnrichedMedicalService } from './VetServicesMarketplace'
import ServiceDetailModal from './ServiceDetailModal'
import VetRatingModal from './VetRatingModal'

interface VetOwnerProfileViewProps {
  vet: VetProfileData
  services: EnrichedMedicalService[]
  initialIsPrimary: boolean
  ownerProfileId: string
}

export default function VetOwnerProfileView({
  vet,
  services,
  initialIsPrimary
}: VetOwnerProfileViewProps) {
  const router = useRouter()
  const [isPrimary, setIsPrimary] = useState(initialIsPrimary)
  const [loading, setLoading] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [loadingChat, setLoadingChat] = useState(false)
  const [selectedService, setSelectedService] = useState<any | null>(null)
  const [servicesMetrics, setServicesMetrics] = useState<Record<string, { average: number; count: number }>>({})
  const [currentRating, setCurrentRating] = useState(vet.rating)
  const [showRatingModal, setShowRatingModal] = useState(false)

  useEffect(() => {
    const metrics: Record<string, { average: number; count: number }> = {}
    services.forEach(srv => {
      const saved = localStorage.getItem(`service_reviews_${srv.id}`)
      if (saved) {
        try {
          const reviews = JSON.parse(saved)
          if (reviews.length > 0) {
            const sum = reviews.reduce((acc: number, r: any) => acc + r.rating, 0)
            metrics[srv.id] = {
              average: sum / reviews.length,
              count: reviews.length
            }
          }
        } catch {}
      } else {
        const defaultReviews = [
          { id: '1', author: 'María Paz', rating: 5, comment: 'Excelente atención, la doctora fue muy paciente.', date: '2026-06-15' },
          { id: '2', author: 'Ignacio G.', rating: 4, comment: 'Muy profesional y puntual con los tiempos.', date: '2026-06-12' },
          { id: '3', author: 'Camila R.', rating: 5, comment: 'Excelente trato, mi mascota estuvo súper tranquila.', date: '2026-06-10' }
        ]
        localStorage.setItem(`service_reviews_${srv.id}`, JSON.stringify(defaultReviews))
        metrics[srv.id] = { average: 4.7, count: 3 }
      }
    })
    setServicesMetrics(metrics)
  }, [services])

  const handleChat = async () => {
    setLoadingChat(true)
    try {
      const listRes = await fetch('/api/conversations?status=open')
      const listData = await listRes.json().catch(() => ({})) as { conversations?: any[] }

      // Check if conversation already exists with this vet
      const existing = (listData.conversations ?? []).find(c => 
        c.profiles?.id === vet.id || (c as any).vet_id === vet.id
      )

      if (existing) {
        router.push(`/owner/messages/${existing.id}`)
        return
      }

      // Create new conversation thread
      const prefix = vet.gender === 'male' ? 'Dr.' : vet.gender === 'female' ? 'Dra.' : 'Dr(a).'
      const subject = `Consulta: ${prefix} ${vet.full_name}`
      const body = `Hola ${prefix} ${vet.full_name}, me gustaría realizar una consulta.`
      
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vet_id: vet.id,
          subject,
          body,
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({})) as { error?: string }
        throw new Error(errData.error ?? 'Error al iniciar la conversación')
      }

      const data = await res.json() as { conversation: { id: string } }
      router.push(`/owner/messages/${data.conversation.id}`)
    } catch (err: any) {
      alert(err.message ?? 'No se pudo iniciar el chat')
    } finally {
      setLoadingChat(false)
    }
  }

  const handleToggleAffiliation = async () => {
    setLoading(true)
    try {
      const nextState = !isPrimary
      const res = await toggleVetAffiliationAction(vet.id, nextState)

      if (!res.success) {
        throw new Error(res.error || 'Error al cambiar la afiliación')
      }

      setIsPrimary(nextState)
      startTransition(() => {
        router.refresh()
      })
    } catch (err: any) {
      alert(err.message || 'Error al cambiar la afiliación del veterinario.')
    } finally {
      setLoading(false)
    }
  }

  const hasRatings = currentRating.count > 0
  const ratingText = hasRatings ? currentRating.average.toFixed(1).replace('.', ',') : 'Sin valoraciones'
  const displayName = getVetDisplayName(vet)

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 space-y-6">
      {/* Botón de Atrás */}
      <button
        onClick={() => router.push('/directorio')}
        className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors bg-transparent border-none cursor-pointer"
      >
        <ArrowLeft size={16} />
        <span>Volver a la Red Veterinaria</span>
      </button>

      {/* Tarjeta de Perfil Hero */}
      <div 
        className="rounded-3xl p-6 md:p-8 text-white relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, var(--vp-coral, #3ba99c) 0%, var(--vp-coral-dark, #21897e) 100%)',
          boxShadow: '0 10px 30px rgba(59, 169, 156, 0.15)'
        }}
      >
        <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
          {/* Avatar */}
          <div className="relative shrink-0">
            {vet.avatar_url ? (
              <img
                src={vet.avatar_url}
                alt={vet.full_name}
                className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-md"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-white text-vp-coral flex items-center justify-center font-bold text-3xl border-4 border-white shadow-md">
                {vet.full_name[0]}
              </div>
            )}
            {isPrimary && (
              <div 
                className="absolute bottom-0 right-0 bg-emerald-500 text-white rounded-full w-6 h-6 flex items-center justify-center border-2 border-white shadow-sm"
                title="Tu Veterinario de cabecera"
              >
                <Check size={12} strokeWidth={3} />
              </div>
            )}
          </div>

          {/* Detalles */}
          <div className="text-center md:text-left space-y-2 flex-1">
            <span className="inline-flex bg-white/20 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
              Veterinario
            </span>
            <h1 className="text-2xl font-extrabold" style={{ fontFamily: 'var(--vp-font-display)' }}>
              {displayName}
            </h1>
            <p className="text-sm text-white/90">
              {vet.clinic ? `Medicina Veterinaria General · ${vet.clinic.name}` : 'Medicina Veterinaria General'}
              {((vet.city || vet.state || vet.country)) && (
                <span className="block text-xs text-white/70 mt-1 flex items-center justify-center md:justify-start gap-1">
                  <MapPin size={12} className="shrink-0" />
                  <span>{[vet.city, vet.state, vet.country].filter(Boolean).join(', ')}</span>
                </span>
              )}
            </p>

            {/* Valoración */}
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 pt-0.5">
              <div
                onClick={() => setShowRatingModal(true)}
                className="flex items-center gap-1 cursor-pointer group"
                title="Calificar o ver valoración médica"
              >
                <div className="flex items-center gap-0.5">
                  {Array.from({ length: 5 }).map((_, index) => {
                    const starValue = index + 1
                    const isFilled = hasRatings && starValue <= Math.round(currentRating.average)
                    return (
                      <Star
                        key={index}
                        size={14}
                        fill={isFilled ? '#ffb020' : 'rgba(255, 255, 255, 0.35)'}
                        color={isFilled ? '#ffb020' : 'rgba(255, 255, 255, 0.35)'}
                        strokeWidth={0}
                      />
                    )
                  })}
                </div>
                <span className="text-xs font-bold ml-1">{ratingText}</span>
                {hasRatings && (
                  <span className="text-xs text-white/70">({currentRating.count} {currentRating.count === 1 ? 'valoración' : 'valoraciones'})</span>
                )}
              </div>

              {/* Botón interactivo para valorar */}
              <button
                type="button"
                onClick={() => setShowRatingModal(true)}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold text-white bg-white/20 hover:bg-white/30 transition-all cursor-pointer border-none shadow-xs hover:scale-105 active:scale-95"
              >
                <Star size={11} fill="#ffb020" color="#ffb020" strokeWidth={0} />
                <span>Valorar</span>
              </button>
            </div>
          </div>

          {/* Acciones */}
          <div className="w-full md:w-auto shrink-0 mt-4 md:mt-0 self-center md:self-center flex flex-col sm:flex-row gap-3">
            <button
              onClick={handleChat}
              disabled={loadingChat}
              className="w-full md:w-auto px-6 py-3.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md bg-white/20 text-white hover:bg-white/30 hover:scale-[1.02] active:scale-[0.98] border-none"
            >
              {loadingChat ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <MessageSquare size={15} strokeWidth={2.5} />
              )}
              <span>Enviar Mensaje</span>
            </button>
            <button
              onClick={() => router.push(`/owner/appointments/book?vet=${vet.id}`)}
              className="w-full md:w-auto px-6 py-3.5 rounded-2xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-all shadow-md bg-white text-vp-coral hover:bg-slate-50 hover:scale-[1.02] active:scale-[0.98] border-none"
              style={{
                color: 'var(--vp-coral, #3ba99c)',
              }}
            >
              <Calendar size={15} strokeWidth={2.5} />
              <span>Agendar Cita</span>
            </button>
          </div>
        </div>
      </div>

      {/* Caja de Afiliación (Veterinario de cabecera) */}
      <div className={`rounded-3xl p-5 border-2 transition-all flex flex-col md:flex-row items-center justify-between gap-4 ${
        isPrimary 
          ? 'border-emerald-200 bg-emerald-50/40 text-emerald-800' 
          : 'border-slate-100 bg-slate-50/50 text-slate-800'
      }`}>
        <div className="flex items-start gap-3 flex-1">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
            isPrimary ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
          }`}>
            <ShieldCheck size={18} />
          </div>
          <div>
            <span className="text-xs font-bold block">
              {isPrimary ? 'Este es tu Veterinario de cabecera' : 'Establece como Veterinario de cabecera'}
            </span>
            <span className="text-[11px] text-slate-500 block mt-0.5 leading-normal">
              {isPrimary 
                ? 'Este profesional tiene prioridad asignada para las videollamadas inmediatas y recibirás seguimiento personalizado para tus mascotas.' 
                : 'Al afiliar este veterinario, será Tu veterinario asignado por defecto para tus agendamientos de emergencia o consultas clínicas virtuales.'
              }
            </span>
          </div>
        </div>

        <button
          type="button"
          disabled={loading || isPending}
          onClick={handleToggleAffiliation}
          className={`group px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0 ${
            isPrimary
              ? 'border-rose-200 bg-white hover:bg-rose-50 text-rose-600 border'
              : 'btn-vp'
          }`}
        >
          {loading || isPending ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>Procesando...</span>
            </>
          ) : isPrimary ? (
            <>
              <RefreshCw size={14} className="transition-transform duration-700 group-hover:rotate-180" />
              <span>Otros VetPlatform Vet</span>
            </>
          ) : (
            <>
              <UserPlus size={14} className="transition-transform duration-300 group-hover:scale-110" />
              <span>Afiliar Veterinario</span>
            </>
          )}
        </button>
      </div>

      {/* Catálogo de Servicios Estilo Amazon con Filtros y Packs */}
      <VetServicesMarketplace
        vetId={vet.id}
        vetName={displayName}
        services={services}
        servicesMetrics={servicesMetrics}
        onSelectService={(srv) => setSelectedService(srv)}
      />

      {/* Modal de Detalle de Servicio */}
      {selectedService && (
        <ServiceDetailModal
          service={selectedService}
          vetId={vet.id}
          onClose={() => setSelectedService(null)}
          onUpdateMetrics={(id, average, count) => {
            setServicesMetrics(prev => ({
              ...prev,
              [id]: { average, count }
            }))
          }}
        />
      )}

      {/* Modal de Calificación del Veterinario */}
      <VetRatingModal
        vetId={vet.id}
        vetName={displayName}
        isOpen={showRatingModal}
        onClose={() => setShowRatingModal(false)}
        onRatingSuccess={(newSummary) => {
          setCurrentRating(newSummary)
          startTransition(() => {
            router.refresh()
          })
        }}
      />
    </div>
  )
}
