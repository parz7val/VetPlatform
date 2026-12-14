'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { connectVeterinarianAction, startColleagueChatAction } from '@/app/actions/team'
import { formatCurrency } from '@/lib/utils/currency'
import {
  ArrowLeft,
  Star,
  Clock,
  MapPin,
  Check,
  Loader2,
  ShieldCheck,
  UserPlus,
  MessageSquare
} from 'lucide-react'
import {
  type VetProfileData,
  type VetScheduleSlot,
  MODALITY_LABELS,
  getVetDisplayName
} from '../types'
import type { EnrichedMedicalService } from './VetServicesMarketplace'

interface VetColleagueProfileViewProps {
  vet: VetProfileData
  services: EnrichedMedicalService[]
  initialIsColleague?: boolean
  petsAttended?: number
  schedules?: VetScheduleSlot[]
}

export default function VetColleagueProfileView({
  vet,
  services,
  initialIsColleague = false,
  petsAttended = 0,
  schedules = []
}: VetColleagueProfileViewProps) {
  const router = useRouter()
  const [isColleague, setIsColleague] = useState(initialIsColleague)
  const [connecting, setConnecting] = useState(false)
  const [loadingChat, setLoadingChat] = useState(false)

  const handleConnectColleague = async () => {
    setConnecting(true)
    try {
      const res = await connectVeterinarianAction(vet.id)
      if (res.success) {
        setIsColleague(true)
      } else {
        alert(res.error ?? 'Error al conectar')
      }
    } catch (e) {
      console.error(e)
    } finally {
      setConnecting(false)
    }
  }

  const handleColleagueChat = async () => {
    setLoadingChat(true)
    try {
      const res = await startColleagueChatAction(vet.id)
      if (res.success && res.conversationId) {
        router.push(`/vet/messages/${res.conversationId}`)
      } else {
        alert(res.error ?? 'Error al iniciar chat')
      }
    } catch (e) {
      console.error(e)
    } finally {
      setLoadingChat(false)
    }
  }

  const hasRatings = vet.rating.count > 0
  const ratingText = hasRatings ? vet.rating.average.toFixed(1).replace('.', ',') : 'Sin valoraciones'
  const displayName = getVetDisplayName(vet)

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Back Button */}
      <button
        onClick={() => router.push('/vet/equipo')}
        className="flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors bg-transparent border-none cursor-pointer"
      >
        <ArrowLeft size={16} />
        <span>Volver a Mi Equipo</span>
      </button>

      {/* Facebook/LinkedIn-style Cover & Avatar Card */}
      <div style={{
        background: '#fff',
        borderRadius: 24,
        overflow: 'hidden',
        border: '1px solid var(--vp-border)',
        boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
      }}>
        {/* Cover photo banner */}
        <div style={{
          height: 180,
          background: 'linear-gradient(135deg, var(--vp-coral-soft, #fef2f2) 0%, var(--vp-coral, #ef564a) 100%)',
          position: 'relative',
        }} />

        {/* Profile Header Info */}
        <div style={{
          padding: '0 24px 24px',
          position: 'relative',
          marginTop: -60,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}>
          {/* Avatar overlapping cover */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16 }}>
            <div style={{ position: 'relative' }}>
              {vet.avatar_url ? (
                <img
                  src={vet.avatar_url}
                  alt={vet.full_name}
                  style={{
                    width: 120, height: 120,
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '4px solid #fff',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                    background: '#fff',
                  }}
                />
              ) : (
                <div style={{
                  width: 120, height: 120,
                  borderRadius: '50%',
                  background: 'var(--vp-coral-soft)',
                  color: 'var(--vp-coral)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontWeight: 700, fontSize: 40,
                  border: '4px solid #fff',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
                }}>
                  {vet.full_name[0].toUpperCase()}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div style={{ display: 'flex', gap: 10, alignSelf: 'flex-end', paddingBottom: 8 }}>
              {isColleague ? (
                <div
                  style={{
                    padding: '10px 18px', borderRadius: 12, border: 'none',
                    background: '#dcfce7', color: '#15803d',
                    fontWeight: 700, fontSize: 13,
                    display: 'flex', alignItems: 'center', gap: 6,
                  }}
                >
                  <Check size={14} /> En tu red
                </div>
              ) : (
                <button
                  onClick={handleConnectColleague}
                  disabled={connecting}
                  style={{
                    padding: '10px 18px', borderRadius: 12, border: 'none',
                    background: 'var(--vp-coral)', color: '#fff',
                    fontWeight: 700, fontSize: 13, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: 6,
                    boxShadow: '0 2px 8px rgba(239,86,74,0.25)',
                  }}
                >
                  {connecting ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />}
                  Agregar a la red
                </button>
              )}

              <button
                onClick={handleColleagueChat}
                disabled={loadingChat}
                style={{
                  padding: '10px 18px', borderRadius: 12,
                  border: '1.5px solid var(--vp-border)',
                  background: '#fff', color: 'var(--vp-ink)',
                  fontWeight: 700, fontSize: 13, cursor: 'pointer',
                  display: 'flex', alignItems: 'center', gap: 6,
                }}
              >
                {loadingChat ? <Loader2 size={14} className="animate-spin" /> : <MessageSquare size={14} />}
                Enviar mensaje
              </button>
            </div>
          </div>

          {/* Profile Text Details */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
              {displayName}
            </h1>
            <p style={{ margin: 0, fontSize: 14.5, color: 'var(--vp-muted)', fontWeight: 500 }}>
              Especialista en Medicina Veterinaria · Colega de VetPlatform
            </p>
            
            {/* Location & Contact Info */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: 13, color: 'var(--vp-muted)' }}>
              {vet.country && (
                <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <MapPin size={14} />
                  {vet.country}
                </span>
              )}
              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <Star size={14} fill="#ffb020" color="#ffb020" />
                {ratingText} {hasRatings ? `(${vet.rating.count} opiniones)` : ''}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Info Grid (Professional Metrics, Services, Pets Attended) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 20,
      }}>
        {/* Left Column: Stats & Services */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Pets Attended Widget */}
          <div style={{
            background: '#fff',
            border: '1px solid var(--vp-border)',
            borderRadius: 20,
            padding: 20,
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
          }}>
            <div style={{
              width: 48, height: 48, borderRadius: 14,
              background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
            }}>
              <ShieldCheck size={24} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 14.5, fontWeight: 700, color: 'var(--vp-ink)' }}>Pacientes Atendidos</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--vp-muted)', lineHeight: 1.4 }}>
                Ha atendido y tratado con éxito a <strong style={{ color: 'var(--vp-ink)' }}>{petsAttended}</strong> mascotas en la plataforma.
              </p>
            </div>
          </div>

          {/* Services Card */}
          <div style={{
            background: '#fff',
            border: '1px solid var(--vp-border)',
            borderRadius: 20,
            padding: 20,
            boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
          }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
              Servicios Clínicos Ofrecidos
            </h3>
            {services.length === 0 ? (
              <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>No hay servicios listados actualmente.</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {services.map(srv => {
                  const mod = MODALITY_LABELS[srv.modality] || MODALITY_LABELS.presencial
                  const ModeIcon = mod.Icon
                  return (
                    <div key={srv.id} style={{ padding: '10px 12px', border: '1px solid var(--vp-border)', borderRadius: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--vp-ink)' }}>{srv.name}</span>
                        <span style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--vp-coral)' }}>
                          {srv.price > 0 ? formatCurrency(srv.price) : 'Gratis'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999,
                          background: mod.bg, color: mod.color
                        }}>
                          <ModeIcon size={10} /> {mod.label}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--vp-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Clock size={10} /> {srv.duration_minutes} min
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Attention Hours & Experience/Ratings */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          {/* Horario de Atención Widget */}
          {schedules && schedules.length > 0 && (
            <div style={{
              background: '#fff',
              border: '1px solid var(--vp-border)',
              borderRadius: 20,
              padding: 20,
              boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
                Horario de Atención
              </h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: 10 }}>
                {schedules.map(day => (
                  <div
                    key={day.day}
                    style={{
                      padding: '10px 8px',
                      borderRadius: 12,
                      border: '1px solid var(--vp-border)',
                      background: day.status === 'available' ? 'rgba(5, 150, 105, 0.01)' : 'var(--vp-surface)',
                      textAlign: 'center',
                    }}
                  >
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: day.status === 'available' ? 'var(--vp-ink)' : 'var(--vp-muted)' }}>
                      {day.day}
                    </p>
                    {day.status === 'available' ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 6 }}>
                        {day.slots.map((slot, i) => (
                          <span key={i} style={{ fontSize: 11, color: '#059669', fontWeight: 600 }}>
                            {slot}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p style={{ margin: '6px 0 0', fontSize: 11, color: 'var(--vp-muted)', fontStyle: 'italic' }}>
                        No disponible
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Experiencia y Valoraciones */}
          <div style={{
            background: '#fff',
            border: '1px solid var(--vp-border)',
            borderRadius: 20,
            padding: 20,
            boxShadow: '0 2px 12px rgba(0,0,0,0.04)',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            maxHeight: 360,
          }}>
            <h3 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
              Experiencia y Valoraciones
            </h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, overflow: 'hidden' }}>
              <div style={{ padding: 14, background: 'var(--vp-surface)', borderRadius: 14, display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                <Star size={24} className="text-vp-coral fill-vp-coral" />
                <div>
                  <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--vp-ink)' }}>Puntuación del Profesional</h4>
                  <p style={{ margin: '2px 0 0', fontSize: 12.5, color: 'var(--vp-muted)' }}>
                    Promedio de <strong style={{ color: 'var(--vp-ink)' }}>{ratingText}</strong> basado en {vet.rating.count} opiniones.
                  </p>
                </div>
              </div>

              {/* Scrollable list of reviews */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 6, overflowY: 'auto', maxHeight: 180, paddingRight: 4 }}>
                <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em', margin: '4px 0 0', position: 'sticky', top: 0, background: '#fff', zIndex: 1 }}>
                  Opiniones destacadas
                </p>
                <div style={{ fontSize: 12.5, color: 'var(--vp-ink)', borderBottom: '1px solid var(--vp-border)', paddingBottom: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span>María Paz</span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={11} className="text-vp-coral fill-vp-coral" />
                      ))}
                    </div>
                  </div>
                  <p style={{ margin: '4px 0 0', color: 'var(--vp-muted)', fontStyle: 'italic' }}>"Excelente atención, el doctor fue muy paciente."</p>
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--vp-ink)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                    <span>Ignacio G.</span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star key={i} size={11} className="text-vp-coral fill-vp-coral" />
                      ))}
                    </div>
                  </div>
                  <p style={{ margin: '4px 0 0', color: 'var(--vp-muted)', fontStyle: 'italic' }}>"Muy profesional y puntual con los tiempos."</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
