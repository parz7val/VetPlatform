'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Calendar, Clock, MapPin, Video, MessageSquare, Edit3, Trash2, Loader2, AlertCircle, User } from 'lucide-react'
import { isEditable, type OwnerCalendarAppointment } from '@/lib/appointments/owner-calendar'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'
import LiveTrackingMap from '@/components/owner/LiveTrackingMap'
import VideoCallRoom from '@/components/video/VideoRoom'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { StatusBadge } from '@/components/ui/status-badge'
import { cancelAppointmentAction, rescheduleAppointmentAction, respondRescheduleAction } from '@/app/actions/appointments'

type Mode = 'view' | 'editing' | 'cancelling'

/** Per-appointment detail panel that mounts on top of DayDrawer when
 *  the owner picks a row. Owns three actions:
 *
 *    - Reschedule (PATCH /api/owner/appointments/[id]/reschedule)
 *      → only when isEditable() returns true.
 *    - Cancel    (POST /api/owner/appointments/[id]/cancel)
 *      → only when isEditable() returns true.
 *    - Open chat (Link)
 *      → only when conversationId is non-null. The accept route writes
 *        `conversations.metadata.appointment_id`, so this surfaces
 *        exactly when the vet has accepted. */
export default function AppointmentDetail({
  appointment,
  onBack,
  onClose,
  userRole = 'owner',
  isInline = false,
  messagesBaseRoute,
}: {
  appointment: OwnerCalendarAppointment
  onBack:      () => void
  onClose:     () => void
  userRole?:   'owner' | 'vet'
  isInline?:   boolean
  messagesBaseRoute?: string
}) {
  const router = useRouter()
  const editable = userRole === 'owner' ? isEditable(appointment) : false

  const [mode, setMode] = useState<Mode>('view')
  const [busy, setBusy] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [showWarningModal, setShowWarningModal] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [newDate, setNewDate] = useState(appointment.appointment_date)
  const [newTime, setNewTime] = useState((appointment.appointment_time || '').slice(0, 5))
  const [reason,  setReason]  = useState('')

  const cleanDate = (appointment.appointment_date || '').split('T')[0]
  const dateLabel = cleanDate ? formatDate(cleanDate, 'full') : ''

  async function reschedule() {
    setBusy(true); setError(null)
    try {
      const timeFormatted = newTime ? (newTime.length === 5 ? `${newTime}:00` : newTime) : '00:00:00'
      const res = await rescheduleAppointmentAction(appointment.id, newDate, timeFormatted)
      if (!res.success) throw new Error(res.error ?? 'Error al reprogramar')
      router.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al reprogramar')
    } finally { setBusy(false) }
  }

  async function cancel() {
    setIsSubmitting(true)
    setBusy(true); setError(null)
    try {
      const res = await cancelAppointmentAction(appointment.id, reason)
      if (!res.success) throw new Error(res.error ?? 'Error al cancelar')
      router.refresh()
      onClose()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error al cancelar')
    } finally {
      setBusy(false)
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <style>{`
        ${!isInline ? `
        .vp-appt-back   { position:fixed; inset:0; z-index:90; background:rgba(0,0,0,.5); animation:vp-fade .15s ease-out; }
        .vp-appt-panel  {
          position:fixed; z-index:91; background:var(--vp-white);
          display:flex; flex-direction:column; box-shadow:-8px 0 32px rgba(0,0,0,.22);
        }
        @media (max-width:767px) {
          .vp-appt-panel { left:0; right:0; bottom:0; max-height:92vh; border-radius:18px 18px 0 0; padding-bottom:env(safe-area-inset-bottom,0px); animation:vp-slide-up .22s cubic-bezier(.22,1,.36,1) both; }
        }
        @media (min-width:768px) {
          .vp-appt-panel { top:0; bottom:0; right:0; width:440px; animation:vp-slide-left .22s cubic-bezier(.22,1,.36,1) both; }
        }
        ` : `
        .vp-appt-panel {
          background:var(--vp-white);
          display:flex; flex-direction:column;
          border-radius:16px; border:1px solid var(--vp-border);
          overflow:hidden; width:100%; max-width:500px; margin:0 auto;
          box-shadow:0 4px 12px rgba(0,0,0,0.05);
        }
        `}
        .vp-appt-action { display:flex; align-items:center; justify-content:center; gap:6px; padding:11px 14px; border-radius:12px; font-family:inherit; font-size:13.5px; font-weight:700; cursor:pointer; transition:opacity .12s, background .12s; border:none; }
        .vp-appt-action:disabled { opacity:.55; cursor:not-allowed; }
        .vp-appt-input { width:100%; box-sizing:border-box; padding:10px 12px; border-radius:10px; border:1px solid var(--vp-border); background:var(--vp-white); font-size:14px; font-family:inherit; color:var(--vp-ink); }
        .vp-appt-input:focus { outline:none; border-color:var(--vp-coral); }
        @keyframes vp-appt-spin { to { transform: rotate(360deg) } }
        .vp-appt-spin { animation: vp-appt-spin 1s linear infinite; }
      `}</style>

      {!isInline && <div className="vp-appt-back" onClick={onBack} />}

      <div className="vp-appt-panel" style={{ height: isInline ? 'auto' : '100%' }} role="dialog" aria-label="Detalle de la cita">
        {/* Header */}
        <header style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '14px 14px 12px', borderBottom: '1px solid var(--vp-border)',
        }}>
          <button onClick={onBack}
            aria-label="Volver"
            style={{
              width: 32, height: 32, borderRadius: 10, border: '1px solid var(--vp-border)',
              background: 'var(--vp-white)', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-muted)',
            }}>
            <ArrowLeft size={16} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Detalle</p>
            <h2 style={{ margin: '1px 0 0', fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.pets?.name ?? 'Mascota'}
            </h2>
          </div>
        </header>

        <div style={{ flex: 1, overflowY: 'auto', padding: '14px 16px 20px' }}>
          {/* Pet & Vet Cards */}
          <div style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 12,
            marginBottom: 16,
          }}>
            {/* Pet Card */}
            <div style={{
              background: 'var(--vp-surface)',
              borderRadius: 14,
              padding: 12,
              border: '1px solid var(--vp-border)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 8,
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Mascota</span>
              <div style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                background: 'var(--vp-coral-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                border: '2px solid var(--vp-border)',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
              }}>
                {appointment.pets?.photo_url ? (
                  <img src={appointment.pets.photo_url} alt={appointment.pets.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <PetSpeciesSVG species={appointment.pets?.species ?? 'cat'} size={32} />
                )}
              </div>
              <div style={{ minWidth: 0, width: '100%' }}>
                <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {appointment.pets?.name}
                </h4>
                <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--vp-muted)', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {appointment.pets?.breed || appointment.pets?.species || 'Mascota'}
                </p>
              </div>
            </div>

            {/* Vet Card */}
            <div style={{
              background: 'var(--vp-surface)',
              borderRadius: 14,
              padding: 12,
              border: '1px solid var(--vp-border)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              textAlign: 'center',
              gap: 8,
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>Atendido por</span>
              <div style={{
                width: 60,
                height: 60,
                borderRadius: '50%',
                background: 'var(--vp-brand-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                border: '2px solid var(--vp-border)',
                boxShadow: '0 2px 8px rgba(0,0,0,0.05)',
              }}>
                {appointment.vet_profile?.avatar_url ? (
                  <img src={appointment.vet_profile.avatar_url} alt={appointment.vet_profile.full_name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ fontSize: 22, fontWeight: 'bold', color: 'var(--vp-brand)' }}>
                    {appointment.vet_profile?.full_name?.[0]?.toUpperCase() || <User size={24} strokeWidth={2} />}
                  </span>
                )}
              </div>
              <div style={{ minWidth: 0, width: '100%' }}>
                <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 700, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {appointment.vet_profile?.full_name || 'Sin asignar'}
                </h4>
                <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--vp-muted)', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {appointment.vet_profile?.role === 'veterinarian' ? 'Veterinario' : 'Clínica'}
                </p>
              </div>
            </div>
          </div>

          {/* Appointment details card */}
          <div style={{
            background: 'var(--vp-white)',
            borderRadius: 14,
            border: '1px solid var(--vp-border)',
            padding: 16,
            marginBottom: 16,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                Detalles del Horario
              </span>
              <StatusBadge status={appointment.status} size="xs" />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Row Icon={Calendar}>{dateLabel}</Row>
              <Row Icon={Clock}>
                {(appointment.appointment_time || '').slice(0, 5)}
                {appointment.duration && ` (${appointment.duration} min)`}
              </Row>
              <Row Icon={appointment.is_virtual ? Video : MapPin}>
                {appointment.is_virtual ? 'Videollamada' : 'Presencial'}
              </Row>
            </div>

            {/* Services details inside the schedule card */}
            {appointment.services && appointment.services.length > 0 && (
              <div style={{ borderTop: '1px solid var(--vp-border)', paddingTop: 12, marginTop: 4 }}>
                <p style={{ margin: '0 0 8px', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                  Servicios Incluidos
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {appointment.services.map((svc, idx) => (
                    <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, color: 'var(--vp-ink)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span style={{ fontWeight: 600 }}>{svc.name}</span>
                        <span style={{ fontSize: 11, color: 'var(--vp-muted)' }}>({svc.duration_minutes} min)</span>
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
          {/* Proposed Reschedule Card */}
            {appointment.status === 'reschedule_pending' && (
              <div style={{
                background: '#fffbe3',
                border: '1.5px solid #fde047',
                borderRadius: 14,
                padding: 16,
                marginBottom: 16,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                color: '#854d0e',
                fontSize: 13
              }}>
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, fontSize: 14 }}>
                  <Clock size={16} /> Propuesta de Reprogramación del Veterinario
                </div>
                <p style={{ margin: 0, lineHeight: 1.4 }}>
                  El veterinario ha solicitado cambiar el horario de tu cita a la siguiente fecha:
                </p>
                {appointment.proposed_appointment_time && (
                  <div style={{ background: '#ffffff', borderRadius: 10, padding: '10px 12px', border: '1px solid #fef08a', fontWeight: 700, color: '#713f12' }}>
                    {new Date(appointment.proposed_appointment_time).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} a las {new Date(appointment.proposed_appointment_time).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
                  </div>
                )}
                {appointment.reschedule_reason && (
                  <p style={{ margin: 0, fontSize: 12, opacity: 0.9 }}>
                    <strong>Nota del veterinario:</strong> {appointment.reschedule_reason}
                  </p>
                )}
                <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                  <button
                    onClick={async () => {
                      setBusy(true)
                      setError(null)
                      const res = await respondRescheduleAction(appointment.id, true)
                      if (!res.success) setError(res.error ?? 'Error al aceptar la reprogramación')
                      else { router.refresh(); onClose() }
                      setBusy(false)
                    }}
                    disabled={busy}
                    className="vp-appt-action"
                    style={{ flex: 1, background: '#16a34a', color: '#fff' }}
                  >
                    {busy ? <Loader2 size={14} className="vp-appt-spin" /> : '✓ Aceptar nuevo horario'}
                  </button>
                  <button
                    onClick={async () => {
                      setBusy(true)
                      setError(null)
                      const res = await respondRescheduleAction(appointment.id, false)
                      if (!res.success) setError(res.error ?? 'Error al rechazar la propuesta')
                      else { router.refresh(); onClose() }
                      setBusy(false)
                    }}
                    disabled={busy}
                    className="vp-appt-action"
                    style={{ flex: 1, background: '#fff', color: '#dc2626', border: '1px solid #fecaca' }}
                  >
                    {busy ? <Loader2 size={14} className="vp-appt-spin" /> : '✕ Mantener horario original'}
                  </button>
                </div>
              </div>
            )}

          {appointment.reason && (
            <div style={{
              background: 'var(--vp-surface)',
              borderRadius: 12,
              padding: 12,
              border: '1px solid var(--vp-border)',
              marginBottom: 16,
            }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                Motivo de Consulta
              </p>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--vp-ink)', lineHeight: 1.5 }}>
                {appointment.reason}
              </p>
            </div>
          )}

          {appointment.notes && (
            <div style={{
              background: 'var(--vp-success)',
              borderRadius: 12,
              padding: 12,
              border: '1px solid var(--vp-success-fg)',
              marginBottom: 16,
            }}>
              <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 700, color: 'var(--vp-success-fg)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
                Resumen de atención
              </p>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--vp-ink)', lineHeight: 1.5 }}>
                {appointment.notes}
              </p>
            </div>
          )}

          {appointment.cancellation_reason && (
            <div style={{
              background: 'rgba(239, 68, 68, 0.08)',
              borderRadius: 12,
              padding: 12,
              border: '1px solid #fee2e2',
              color: '#b91c1c',
              fontSize: 13,
              marginBottom: 16,
            }}>
              <span style={{ display: 'block', fontSize: 11, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 4 }}>
                Cita Cancelada
              </span>
              Motivo: {appointment.cancellation_reason}
            </div>
          )}

          {appointment.status === 'confirmed' && !appointment.is_virtual && (
            <LiveTrackingMap appointmentId={appointment.id} />
          )}

          {/* Edit form */}
          {mode === 'editing' && editable && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <p style={{ margin: 0, fontSize: 12, color: 'var(--vp-muted)' }}>
                Tras cambiar la fecha, la clínica deberá reconfirmar.
              </p>
              <div style={{ display: 'flex', gap: 10 }}>
                <label style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Fecha</span>
                  <input type="date" className="vp-appt-input" value={newDate}
                    min={(() => {
                      const d = new Date()
                      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                    })()}
                    onChange={e => setNewDate(e.target.value)} />
                </label>
                <label style={{ flex: 1 }}>
                  <span style={{ display: 'block', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', marginBottom: 4 }}>Hora</span>
                  <input type="time" className="vp-appt-input" value={newTime}
                    onChange={e => setNewTime(e.target.value)} />
                </label>
              </div>
            </div>
          )}

          {/* Cancel form */}
          {mode === 'cancelling' && editable && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--vp-ink)', fontWeight: 600 }}>
                ¿Seguro que deseas cancelar esta cita?
              </p>
              <input type="text" className="vp-appt-input"
                placeholder="Motivo (opcional)"
                value={reason} onChange={e => setReason(e.target.value)}
                maxLength={500}
                disabled={isSubmitting} />
            </div>
          )}

          {error && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '9px 12px', borderRadius: 10, marginBottom: 12,
              background: '#fef2f2', border: '1px solid #fecaca', color: '#b91c1c', fontSize: 12.5,
            }}>
              <AlertCircle size={14} /> {error}
            </div>
          )}

          {/* Action buttons */}
          {mode === 'view' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {userRole === 'owner' && (appointment.is_virtual || appointment.modality === 'videollamada') && appointment.status === 'confirmed' && (
                <VideoCallRoom
                  appointmentId={appointment.id}
                  petName={appointment.pets?.name ?? 'Mascota'}
                  dateLabel={`${dateLabel} · ${(appointment.appointment_time || '').slice(0, 5)}`}
                  appointmentTitle={appointment.services?.[0]?.name || 'Consulta Médica Virtual'}
                  isVideo={appointment.is_virtual || appointment.modality === 'videollamada'}
                />
              )}
              {appointment.conversationId ? (
                <Link
                  href={messagesBaseRoute ? `${messagesBaseRoute}/${appointment.conversationId}` : userRole === 'vet' ? `/vet/messages` : `/owner/messages/${appointment.conversationId}`}
                  className="vp-appt-action"
                  style={{ background: 'var(--vp-coral)', color: '#fff', textDecoration: 'none' }}
                  onClick={onClose}
                >
                  <MessageSquare size={15} strokeWidth={2.5} /> Ir al chat
                </Link>
              ) : (
                <button type="button" className="vp-appt-action" disabled
                  style={{ background: 'var(--vp-surface)', color: 'var(--vp-muted)' }}
                  title="El chat se habilitará cuando la clínica acepte la cita.">
                  <MessageSquare size={15} strokeWidth={2.5} /> Chat (esperando aceptación)
                </button>
              )}
              {editable && (
                <>
                  <button type="button" className="vp-appt-action"
                    onClick={() => setMode('editing')}
                    disabled={isSubmitting}
                    style={{ background: 'var(--vp-white)', color: 'var(--vp-ink)', border: '1px solid var(--vp-border)' }}>
                    <Edit3 size={15} strokeWidth={2.25} /> Reprogramar
                  </button>
                  <button type="button" className="vp-appt-action"
                    onClick={() => setMode('cancelling')}
                    disabled={isSubmitting}
                    style={{ background: 'var(--vp-white)', color: 'var(--vp-danger-fg, #b91c1c)', border: '1px solid var(--vp-danger-border, #fecaca)' }}>
                    <Trash2 size={15} strokeWidth={2.25} /> Cancelar cita
                  </button>
                </>
              )}
              {!editable && (
                <p style={{ fontSize: 12, color: 'var(--vp-muted)', textAlign: 'center', margin: '8px 0 0' }}>
                  Esta cita ya no se puede editar ni cancelar.
                </p>
              )}
            </div>
          )}

          {mode === 'editing' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="vp-appt-action"
                onClick={() => setMode('view')}
                style={{ flex: 1, background: 'var(--vp-white)', color: 'var(--vp-muted)', border: '1px solid var(--vp-border)' }}
                disabled={busy || isSubmitting}>
                Volver
              </button>
              <button type="button" className="vp-appt-action"
                onClick={reschedule} disabled={busy || isSubmitting}
                style={{ flex: 2, background: 'var(--vp-coral)', color: '#fff' }}>
                {busy ? <><Loader2 size={14} className="vp-appt-spin" /> Guardando…</> : 'Confirmar nueva fecha'}
              </button>
            </div>
          )}

          {mode === 'cancelling' && (
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="vp-appt-action"
                onClick={() => setMode('view')}
                style={{ flex: 1, background: 'var(--vp-white)', color: 'var(--vp-muted)', border: '1px solid var(--vp-border)' }}
                disabled={busy || isSubmitting}>
                Volver
              </button>
              <button type="button" className="vp-appt-action"
                onClick={() => setShowWarningModal(true)} disabled={busy || isSubmitting}
                style={{ flex: 2, background: 'var(--vp-danger-fg, #b91c1c)', color: '#fff' }}>
                Sí, cancelar
              </button>
            </div>
          )}
        </div>
      </div>

      {showWarningModal && (
        <div style={{
          position: 'fixed', inset: 0, zIndex: 10000,
          background: 'rgba(0,0,0,.55)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          backdropFilter: 'blur(3px)', padding: 20
        }}>
          <div style={{
            background: '#fff', borderRadius: 16, padding: '24px 20px',
            maxWidth: 360, width: '100%', boxShadow: '0 20px 25px -5px rgba(0,0,0,0.1)',
            textAlign: 'left'
          }}>
            <h3 style={{ margin: '0 0 12px', fontSize: 17, fontWeight: 700, color: '#111827' }}>
              Confirmar Cancelación
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: '#4b5563', lineHeight: 1.5 }}>
              ¿Estás seguro de que deseas cancelar esta cita? Esta acción liberará el horario de atención.
            </p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="vp-appt-action"
                onClick={() => setShowWarningModal(false)}
                disabled={busy || isSubmitting}
                style={{ flex: 1, background: 'var(--vp-white)', color: 'var(--vp-muted)', border: '1px solid var(--vp-border)' }}
              >
                Volver
              </button>
              <button
                type="button"
                className="vp-appt-action"
                onClick={async () => {
                  await cancel()
                  setShowWarningModal(false)
                }}
                disabled={busy || isSubmitting}
                style={{ flex: 1.5, background: 'var(--vp-danger-fg, #b91c1c)', color: '#fff' }}
              >
                {isSubmitting ? <><Loader2 size={14} className="vp-appt-spin" style={{ animation: 'vp-appt-spin 1s linear infinite' }} /> Cancelando…</> : 'Sí, cancelar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function Row({ Icon, children }: { Icon: typeof Calendar; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--vp-ink)' }}>
      <Icon size={13} strokeWidth={2} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
      <span style={{ textTransform: 'capitalize' }}>{children}</span>
    </div>
  )
}
