import React from 'react'
import { Video, User, Calendar, Clock, PhoneOff } from 'lucide-react'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { formatCurrency } from '@/lib/utils/currency'

interface IncomingCallModalProps {
  incomingCallAppt: any
  vetInRoom: boolean
  onReject: () => Promise<void>
  onAccept: () => Promise<void>
}

export default function IncomingCallModal({
  incomingCallAppt,
  vetInRoom,
  onReject,
  onAccept,
}: IncomingCallModalProps) {
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'rgba(10,10,30,0.85)', display: 'flex',
      alignItems: 'center', justifyContent: 'center',
      backdropFilter: 'blur(8px)', padding: 20,
      animation: 'fadeIn 0.2s ease-out'
    }}>
      <div style={{
        background: 'var(--vp-white, #fff)',
        borderRadius: 24,
        padding: '24px 20px',
        maxWidth: 460,
        width: '100%',
        boxShadow: '0 24px 48px rgba(0,0,0,0.3)',
        maxHeight: '90vh',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        gap: 16,
        position: 'relative',
        animation: 'scaleUp 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)'
      }}>
        {/* Pulsing Call Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="vp-call-pulse-ring" style={{
            width: 44, height: 44, borderRadius: '50%',
            background: 'linear-gradient(135deg, #6366f1, #818cf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Video size={20} color="#fff" strokeWidth={2.5} />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--vp-coral, #f56d62)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              Llamada Entrante...
            </p>
            <h3 style={{ margin: '1px 0 0', fontSize: 16, fontWeight: 700, color: 'var(--vp-ink, #1c1c1e)' }}>
              Consulta virtual de {incomingCallAppt.pets?.name}
            </h3>
          </div>
          {vetInRoom && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 4, background: '#dcfce7',
              border: '1px solid #86efac', borderRadius: 20, padding: '4px 10px',
              flexShrink: 0,
            }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#16a34a', display: 'inline-block', animation: 'pulse 2s infinite' }} />
              <span style={{ fontSize: 11, fontWeight: 700, color: '#15803d' }}>Vet en sala</span>
            </div>
          )}
        </div>

        {/* Pet & Vet Grid Cards */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {/* Pet Card */}
          <div style={{
            background: 'var(--vp-surface, #f2f2f7)', borderRadius: 14, padding: 12,
            border: '1px solid var(--vp-border, #e5e5ea)', display: 'flex',
            flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8
          }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--vp-muted, #8e8e93)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Mascota</span>
            <div style={{
              width: 52, height: 52, borderRadius: '50%', background: 'var(--vp-coral-soft, #fdf1f0)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
              border: '2px solid var(--vp-border, #e5e5ea)'
            }}>
              {incomingCallAppt.pets?.photo_url ? (
                <img src={incomingCallAppt.pets.photo_url} alt={incomingCallAppt.pets.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <PetSpeciesSVG species={incomingCallAppt.pets?.species ?? 'cat'} size={28} />
              )}
            </div>
            <div style={{ minWidth: 0, width: '100%' }}>
              <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--vp-ink, #1c1c1e)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {incomingCallAppt.pets?.name}
              </h4>
              <p style={{ margin: '1px 0 0', fontSize: 11, color: 'var(--vp-muted, #8e8e93)', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {incomingCallAppt.pets?.breed || incomingCallAppt.pets?.species}
              </p>
            </div>
          </div>

          {/* Vet Card */}
          <div style={{
            background: 'var(--vp-surface, #f2f2f7)', borderRadius: 14, padding: 12,
            border: '1px solid var(--vp-border, #e5e5ea)', display: 'flex',
            flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8
          }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--vp-muted, #8e8e93)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Atendido por</span>
            <div style={{
              width: 52, height: 52, borderRadius: '50%', background: 'var(--vp-brand-soft, #eef2ff)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden',
              border: '2px solid var(--vp-border, #e5e5ea)'
            }}>
              {incomingCallAppt.vet_profile?.avatar_url ? (
                <img src={incomingCallAppt.vet_profile.avatar_url} alt={incomingCallAppt.vet_profile.full_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span style={{ fontSize: 20, fontWeight: 'bold', color: 'var(--vp-brand, #6366f1)' }}>
                  {incomingCallAppt.vet_profile?.full_name?.[0]?.toUpperCase() || <User size={20} />}
                </span>
              )}
            </div>
            <div style={{ minWidth: 0, width: '100%' }}>
              <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: 'var(--vp-ink, #1c1c1e)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {incomingCallAppt.vet_profile?.full_name || 'Veterinario'}
              </h4>
              <p style={{ margin: '1px 0 0', fontSize: 11, color: 'var(--vp-muted, #8e8e93)', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {incomingCallAppt.vet_profile?.role === 'veterinarian' ? 'Veterinario' : 'Clínica'}
              </p>
            </div>
          </div>
        </div>

        {/* Schedule details */}
        <div style={{
          background: 'var(--vp-white, #fff)', border: '1px solid var(--vp-border, #e5e5ea)',
          borderRadius: 14, padding: 14, display: 'flex', flexDirection: 'column', gap: 10
        }}>
          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--vp-muted, #8e8e93)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
            Detalles del Horario
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--vp-ink, #1c1c1e)' }}>
              <Calendar size={13} style={{ color: 'var(--vp-muted, #8e8e93)' }} />
              <span>{incomingCallAppt.appointment_date ? new Date(`${incomingCallAppt.appointment_date.split('T')[0]}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--vp-ink, #1c1c1e)' }}>
              <Clock size={13} style={{ color: 'var(--vp-muted, #8e8e93)' }} />
              <span>{(incomingCallAppt.appointment_time || '').slice(0, 5)}{incomingCallAppt.duration && ` (${incomingCallAppt.duration} min)`}</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: 'var(--vp-ink, #1c1c1e)' }}>
              <Video size={13} style={{ color: 'var(--vp-muted, #8e8e93)' }} />
              <span>Videollamada</span>
            </div>
          </div>

          {incomingCallAppt.services && incomingCallAppt.services.length > 0 && (
            <div style={{ borderTop: '1px solid var(--vp-border, #e5e5ea)', paddingTop: 10, marginTop: 4 }}>
              <p style={{ margin: '0 0 6px', fontSize: 10.5, fontWeight: 700, color: 'var(--vp-muted, #8e8e93)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                Servicios Incluidos
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {incomingCallAppt.services.map((svc: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--vp-ink, #1c1c1e)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span style={{ fontWeight: 600 }}>{svc.name}</span>
                      <span style={{ fontSize: 10.5, color: 'var(--vp-muted, #8e8e93)' }}>({svc.duration_minutes} min)</span>
                    </div>
                    <span style={{ fontWeight: 700, color: 'var(--vp-coral-dark, #C9504B)' }}>
                      {formatCurrency(svc.price)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Motivo de consulta */}
        {incomingCallAppt.reason && (
          <div style={{
            background: 'var(--vp-surface, #f2f2f7)', borderRadius: 12, padding: 12,
            border: '1px solid var(--vp-border, #e5e5ea)'
          }}>
            <p style={{ margin: '0 0 2px', fontSize: 10.5, fontWeight: 700, color: 'var(--vp-muted, #8e8e93)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
              Motivo de Consulta
            </p>
            <p style={{ margin: 0, fontSize: 12.5, color: 'var(--vp-ink, #1c1c1e)', lineHeight: 1.4 }}>
              {incomingCallAppt.reason}
            </p>
          </div>
        )}

        {/* Actions: Cancelar y Atender */}
        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button
            type="button"
            onClick={onReject}
            style={{
              flex: 1, padding: '13px', borderRadius: 14, border: '1px solid var(--vp-danger-border, #fecaca)',
              background: 'var(--vp-white, #fff)', color: 'var(--vp-danger-fg, #b91c1c)',
              fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6
            }}
          >
            <PhoneOff size={15} /> Rechazar
          </button>
          <button
            type="button"
            onClick={() => onAccept()}
            className="vp-call-pulse-green-btn"
            style={{
              flex: 1.5, padding: '13px', borderRadius: 14, border: 'none',
              background: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)', color: '#fff',
              fontFamily: 'inherit', fontSize: 14, fontWeight: 700, cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              boxShadow: '0 4px 12px rgba(34,197,94,0.3)',
            }}
          >
            <Video size={15} strokeWidth={2.5} /> Atender
          </button>
        </div>
      </div>
    </div>
  )
}
