'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Calendar, MessageSquare, Star, Loader2, ShieldAlert } from 'lucide-react'

interface PrimaryVetWidgetProps {
  vet: {
    id: string
    full_name: string
    avatar_url: string | null
    email: string
    clinic: {
      id: string
      name: string
      slug: string
    } | null
    rating: {
      average: number
      count: number
    }
  } | null
  upcomingAppointment: {
    date: string
    time: string
  } | null
  ownerProfileId: string
}

export default function PrimaryVetWidget({ vet, upcomingAppointment }: PrimaryVetWidgetProps) {
  const router = useRouter()
  const [loadingChat, setLoadingChat] = useState(false)

  if (!vet) {
    return (
      <div 
        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 p-6 sm:p-7 rounded-3xl transition-all"
        style={{
          boxShadow: '0 8px 32px rgba(59, 169, 156, 0.2)',
          background: 'linear-gradient(135deg, var(--vp-coral, #3ba99c) 0%, var(--vp-coral-dark, #21897e) 100%)',
          border: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flex: 1, flexWrap: 'wrap' }}>
          <div style={{ width: 68, height: 68, borderRadius: '50%', background: '#ffffff', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-coral, #3ba99c)', flexShrink: 0, boxShadow: '0 4px 10px rgba(0,0,0,0.05)' }}>
            <ShieldAlert size={28} />
          </div>
          <div>
            <span style={{ display: 'inline-flex', background: 'rgba(255, 255, 255, 0.25)', color: '#ffffff', fontSize: 10, fontWeight: 700, padding: '4px 12px', borderRadius: 100, letterSpacing: '0.04em', marginBottom: 6, textTransform: 'uppercase' }}>
              Veterinario de cabecera
            </span>
            <h2 style={{ margin: '0 0 4px', fontSize: 18, fontWeight: 800, color: '#ffffff', fontFamily: 'var(--vp-font-display)' }}>
              Sin veterinario de cabecera
            </h2>
            <p style={{ margin: 0, fontSize: 12.5, color: 'rgba(255, 255, 255, 0.9)', lineHeight: 1.4 }}>
              Asigna Un veterinario del listado de abajo para recibir seguimiento personalizado.
            </p>
          </div>
        </div>
        <button
          onClick={() => {
            const listHeader = document.getElementById('vet-list-title')
            if (listHeader) {
              listHeader.scrollIntoView({ behavior: 'smooth' })
            } else {
              window.scrollTo({ top: 400, behavior: 'smooth' })
            }
          }}
          style={{
            padding: '11px 24px',
            borderRadius: 100,
            border: 'none',
            background: '#ffffff',
            color: 'var(--vp-coral, #3ba99c)',
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.08)',
            whiteSpace: 'nowrap',
            textAlign: 'center',
            transition: 'all 0.2s',
          }}
          onMouseEnter={e => {
            const btn = e.currentTarget
            btn.style.background = '#ffebeb'
            btn.style.boxShadow = '0 6px 15px rgba(0, 0, 0, 0.12)'
          }}
          onMouseLeave={e => {
            const btn = e.currentTarget
            btn.style.background = '#ffffff'
            btn.style.boxShadow = '0 4px 10px rgba(0, 0, 0, 0.08)'
          }}
          className="w-full sm:w-auto hover:scale-[1.02] active:scale-[0.98] transition-all duration-100"
          type="button"
        >
          Otros VetPlatform Vet
        </button>
      </div>
    )
  }

  // format appointment date and time to spanish e.g. "27 may, 11:30"
  const getAppointmentText = () => {
    if (!upcomingAppointment) return 'Sin citas próximas'
    try {
      const [year, month, day] = upcomingAppointment.date.split('-').map(Number)
      const [hour, minute] = upcomingAppointment.time.split(':').map(Number)
      const date = new Date(year, month - 1, day, hour, minute)
      
      const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
      const formattedMonth = months[date.getMonth()]
      const formattedTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
      
      return `Próxima cita: ${day} ${formattedMonth}, ${formattedTime}`
    } catch {
      return `Próxima cita: ${upcomingAppointment.date} ${upcomingAppointment.time.slice(0, 5)}`
    }
  }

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
      const subject = `Consulta: Dr(a). ${vet.full_name}`
      const body = `Hola Dr(a). ${vet.full_name}, me gustaría realizar una consulta.`
      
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

  const hasRatings = vet.rating.count > 0
  const ratingAverageText = hasRatings ? vet.rating.average.toFixed(1).replace('.', ',') : 'Sin valoraciones'

  const initial = vet.full_name?.[0]?.toUpperCase() ?? '👤'

  return (
    <div 
      className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 p-6 sm:p-7 rounded-3xl transition-all"
      style={{
        border: 'none',
        boxShadow: '0 8px 32px rgba(59, 169, 156, 0.2)',
        background: 'linear-gradient(135deg, var(--vp-coral, #3ba99c) 0%, var(--vp-coral-dark, #21897e) 100%)',
      }}
    >
      <div className="flex items-center gap-5 min-w-0 flex-1">
        {/* Avatar Container with Verification Badge */}
        <div style={{ position: 'relative', flexShrink: 0 }}>
          {vet.avatar_url ? (
            <img
              src={vet.avatar_url}
              alt={vet.full_name}
              style={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '3.5px solid #fff',
                boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
              }}
            />
          ) : (
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #ffffff 0%, #ffebeb 100%)',
                color: 'var(--vp-coral)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: 28,
                border: '3.5px solid #fff',
                boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
              }}
            >
              {initial}
            </div>
          )}
          {/* White verification checkmark badge with coral icon */}
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              right: 0,
              background: '#ffffff',
              color: 'var(--vp-coral, #3ba99c)',
              borderRadius: '50%',
              width: 22,
              height: 22,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '2px solid #fff',
              boxShadow: '0 2px 5px rgba(0,0,0,0.15)',
            }}
            title="Verificado"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" style={{ width: 11, height: 11 }}>
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
        </div>

        {/* Vet details */}
        <div className="min-w-0">
          {/* Tu Veterinario de cabecera pill badge */}
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              background: 'rgba(255, 255, 255, 0.25)',
              color: '#ffffff',
              fontSize: 10,
              fontWeight: 700,
              padding: '4px 12px',
              borderRadius: 100,
              letterSpacing: '0.04em',
              marginBottom: 6,
              textTransform: 'uppercase',
            }}
          >
            Tu Veterinario de cabecera
          </span>

          {/* Name */}
          <h2 
            style={{ 
              margin: '0 0 3px', 
              fontSize: 20, 
              fontWeight: 800, 
              color: '#ffffff', 
              letterSpacing: '-0.02em',
              fontFamily: 'var(--vp-font-display)' 
            }}
          >
            {vet.full_name}
          </h2>

          {/* Specialty or Clinic */}
          <p 
            style={{ 
              margin: '0 0 6px', 
              fontSize: 13.5, 
              color: 'rgba(255, 255, 255, 0.9)', 
              fontWeight: 500 
            }}
          >
            {vet.clinic ? `Medicina Veterinaria · ${vet.clinic.name}` : 'Medicina Veterinaria General'}
          </p>

          {/* Rating */}
          <Link
            href={`/directorio/vets/${vet.id}`}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 8,
              textDecoration: 'none',
              cursor: 'pointer',
            }}
            className="hover:opacity-90 transition-opacity"
            title="Ver perfil y valoraciones del veterinario"
          >
            <div style={{ display: 'flex', gap: 2 }}>
              {[1, 2, 3, 4, 5].map((star) => {
                const isFilled = hasRatings && star <= Math.round(vet.rating.average)
                return (
                  <Star
                    key={star}
                    size={14}
                    fill={isFilled ? "#ffb020" : "rgba(255, 255, 255, 0.35)"}
                    color={isFilled ? "#ffb020" : "rgba(255, 255, 255, 0.35)"}
                    strokeWidth={0}
                  />
                )
              })}
            </div>
            <span style={{ fontSize: 13, color: '#ffffff', fontWeight: 600 }}>
              {hasRatings ? (
                <>
                  {ratingAverageText} <span style={{ fontWeight: 400, color: 'rgba(255, 255, 255, 0.85)' }}>({vet.rating.count} {vet.rating.count === 1 ? 'valoración' : 'valoraciones'})</span>
                </>
              ) : (
                <span style={{ fontSize: 12.5, color: 'rgba(255, 255, 255, 0.85)', fontWeight: 500 }}>
                  0,0 <span style={{ fontWeight: 400, color: 'rgba(255, 255, 255, 0.75)' }}>(0 valoraciones)</span>
                </span>
              )}
            </span>
          </Link>

          {/* Upcoming Appointment */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255, 255, 255, 0.9)' }}>
            <Calendar size={14} style={{ color: 'rgba(255, 255, 255, 0.9)' }} />
            <span style={{ fontSize: 12.5, fontWeight: 500, color: '#ffffff' }}>
              {getAppointmentText()}
            </span>
          </div>
        </div>
      </div>

      {/* Action Buttons Container */}
      <div className="flex flex-row sm:flex-col items-center gap-3 w-full sm:w-auto mt-2 sm:mt-0">
        {/* Chat button */}
        <button
          onClick={handleChat}
          disabled={loadingChat}
          style={{
            flex: 1,
            width: '100%',
            minWidth: 145,
            padding: '12px 24px',
            borderRadius: 100,
            border: 'none',
            background: '#ffffff',
            color: 'var(--vp-coral, #3ba99c)',
            fontSize: 13.5,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            transition: 'all 0.2s',
            boxShadow: '0 4px 10px rgba(0, 0, 0, 0.08)',
          }}
          onMouseEnter={e => {
            const btn = e.currentTarget
            btn.style.background = '#ffebeb'
            btn.style.boxShadow = '0 6px 15px rgba(0, 0, 0, 0.12)'
          }}
          onMouseLeave={e => {
            const btn = e.currentTarget
            btn.style.background = '#ffffff'
            btn.style.boxShadow = '0 4px 10px rgba(0, 0, 0, 0.08)'
          }}
        >
          {loadingChat ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <MessageSquare size={15} strokeWidth={2.5} />
          )}
          <span>Chat</span>
        </button>

        {/* View Profile button */}
        {vet.id && (
          <button
            onClick={() => router.push(`/directorio/vets/${vet.id}`)}
            style={{
              flex: 1,
              width: '100%',
              minWidth: 145,
              padding: '12px 24px',
              borderRadius: 100,
              border: '1.5px solid #ffffff',
              background: 'transparent',
              color: '#ffffff',
              fontSize: 13.5,
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(255, 255, 255, 0.12)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'transparent'
            }}
          >
            Ver perfil
          </button>
        )}
      </div>
    </div>
  )
}
