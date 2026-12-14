'use client'

import { useState, useEffect } from 'react'
import { X, Calendar as CalendarIcon, Clock, MapPin, Video, Stethoscope } from 'lucide-react'
import { AppointmentModality, ALLOWED_MODALITIES } from '@/types/appointment-flow'

import { useVetPets } from '@/components/vet/providers/VetDataContext'

interface NewAppointmentModalProps {
  onClose: () => void
  onSuccess?: () => void
}

/** In-page modal that posts to the existing /api/vet/appointments/new endpoint */
export default function NewAppointmentModal({ onClose, onSuccess }: NewAppointmentModalProps) {
  const { pets: contextPets, loading: fetchingPatients } = useVetPets()
  const [date,     setDate]     = useState('')
  const [time,     setTime]     = useState('')
  const [reason,   setReason]   = useState('')
  const [modality, setModality] = useState<AppointmentModality>('presencial')
  const [loading,  setLoading]  = useState(false)
  const [error,    setError]    = useState<string | null>(null)

  const [patients, setPatients] = useState<any[]>([])
  const [selectedPetId, setSelectedPetId] = useState('')

  useEffect(() => {
    if (contextPets) {
      setPatients(contextPets)
    }
  }, [contextPets])

  const minDate = (() => {
    const d = new Date()
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  })()

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!selectedPetId || !date || !time || !reason.trim()) {
      setError('Por favor completa todos los campos obligatorios.')
      return
    }
    if (!ALLOWED_MODALITIES['programada'].includes(modality)) {
      setError('Modalidad seleccionada no permitida.')
      return
    }

    const pet = patients.find(p => p.id === selectedPetId)
    if (!pet || !pet.owner_id) {
      setError('Paciente inválido o sin tutor asignado.')
      return
    }

    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/vet/appointments/new', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          pet_id: selectedPetId,
          owner_id: pet.owner_id,
          appointment_date: date, 
          appointment_time: time, 
          reason: reason.trim(), 
          modality 
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error ?? `Error ${res.status}`)
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Error de conexión.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="nam-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label="Nueva cita">
      <div className="nam-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="nam-modal-hdr">
          <div>
            <h2 className="nam-modal-title">Nueva cita</h2>
            <p className="nam-modal-sub">Agenda una cita saliente para un paciente</p>
          </div>
          <button className="nam-close-btn" onClick={onClose} aria-label="Cerrar modal">
            <X size={18} strokeWidth={2} />
          </button>
        </div>

        {/* Body */}
        <form id="nam-form" onSubmit={handleSubmit} className="nam-body">

          {/* Patient Selector */}
          <label className="nam-label">
            <span className="nam-label-text">Paciente *</span>
            <select
              value={selectedPetId}
              onChange={e => setSelectedPetId(e.target.value)}
              className="vp-input"
              required
              disabled={fetchingPatients}
            >
              <option value="">
                {fetchingPatients ? 'Cargando pacientes...' : 'Selecciona un paciente'}
              </option>
              {patients.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} {p.profiles?.full_name ? `(Tutor: ${p.profiles.full_name})` : ''}
                </option>
              ))}
            </select>
          </label>

          {/* Date + Time row */}
          <div className="nam-field-row">
            <label className="nam-label">
              <span className="nam-label-text">
                <CalendarIcon size={13} strokeWidth={2} /> Fecha *
              </span>
              <input
                type="date"
                value={date}
                min={minDate}
                onChange={e => setDate(e.target.value)}
                className="vp-input"
                required
              />
            </label>
            <label className="nam-label">
              <span className="nam-label-text">
                <Clock size={13} strokeWidth={2} /> Hora *
              </span>
              <input
                type="time"
                value={time}
                onChange={e => setTime(e.target.value)}
                className="vp-input"
                required
              />
            </label>
          </div>

          {/* Reason */}
          <label className="nam-label">
            <span className="nam-label-text">
              <Stethoscope size={13} strokeWidth={2} /> Motivo *
            </span>
            <textarea
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Ej: Control general, Vacunación anual…"
              rows={3}
              className="vp-input"
              style={{ resize: 'vertical' }}
              required
            />
          </label>

          {/* Modality */}
          <div>
            <span className="nam-label-text" style={{ display: 'block', marginBottom: 8 }}>
              Modalidad
            </span>
            <div className="nam-modality-row">
              {([ ['presencial', <MapPin key="map" size={15} />, 'Presencial'], ['videollamada', <Video key="vid" size={15} />, 'Virtual'] ] as const).map(([val, icon, lbl]) => (
                <button
                  key={val}
                  type="button"
                  className={`nam-modality-btn${modality === val ? ' nam-modality-btn--active' : ''}`}
                  onClick={() => setModality(val)}
                >
                  {icon} {lbl}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="nam-error" role="alert">{error}</div>
          )}
        </form>

        {/* Footer */}
        <div className="nam-footer">
          <button type="button" onClick={onClose} className="nam-cancel-btn" disabled={loading}>
            Cancelar
          </button>
          <button type="submit" form="nam-form" className="nam-submit-btn" disabled={loading}>
            {loading ? 'Guardando…' : 'Guardar cita'}
          </button>
        </div>
      </div>

      <style>{`
        .nam-overlay {
          position: fixed;
          inset: 0;
          z-index: 80;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          background: rgba(0, 0, 0, 0.5);
          backdrop-filter: blur(4px);
          animation: nam-fade-in 0.18s ease;
        }
        @keyframes nam-fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }

        .nam-modal {
          background: var(--vp-white);
          border-radius: 20px;
          width: 100%;
          max-width: 460px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.18);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          max-height: 90vh;
          animation: nam-slide-up 0.22s ease;
        }
        @keyframes nam-slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }

        .nam-modal-hdr {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          padding: 22px 22px 14px;
          border-bottom: 1px solid var(--vp-border);
        }

        .nam-modal-title {
          font-family: var(--vp-font-display);
          font-size: 18px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0 0 2px;
        }

        .nam-modal-sub {
          font-family: var(--vp-font-body);
          font-size: 12.5px;
          color: var(--vp-muted);
          margin: 0;
        }

        .nam-close-btn {
          width: 32px;
          height: 32px;
          border-radius: 10px;
          border: 1px solid var(--vp-border);
          background: var(--vp-bg);
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: var(--vp-muted);
          flex-shrink: 0;
          transition: border-color var(--vp-t-fast), color var(--vp-t-fast);
        }
        .nam-close-btn:hover { border-color: var(--vp-brand); color: var(--vp-brand); }

        .nam-body {
          padding: 20px 22px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          overflow-y: auto;
        }

        .nam-field-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px;
        }

        .nam-label {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .nam-label-text {
          display: flex;
          align-items: center;
          gap: 5px;
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 700;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }

        .nam-modality-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
        }

        .nam-modality-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 10px;
          border-radius: 10px;
          border: 1.5px solid var(--vp-border-md);
          background: var(--vp-white);
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-ink);
          cursor: pointer;
          transition: border-color var(--vp-t-fast), background var(--vp-t-fast), color var(--vp-t-fast);
        }
        .nam-modality-btn--active {
          border-color: var(--vp-brand);
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          font-weight: 600;
        }

        .nam-error {
          padding: 10px 13px;
          border-radius: 9px;
          background: var(--vp-danger);
          color: var(--vp-danger-fg);
          font-family: var(--vp-font-body);
          font-size: 12.5px;
          font-weight: 500;
        }

        .nam-footer {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
          padding: 14px 22px;
          border-top: 1px solid var(--vp-border);
          background: var(--vp-bg);
        }

        .nam-cancel-btn {
          padding: 9px 18px;
          border-radius: 10px;
          border: none;
          background: transparent;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-muted);
          cursor: pointer;
          transition: color var(--vp-t-fast);
        }
        .nam-cancel-btn:hover { color: var(--vp-ink); }
        .nam-cancel-btn:disabled { opacity: 0.5; cursor: not-allowed; }

        .nam-submit-btn {
          padding: 9px 22px;
          border-radius: 10px;
          border: none;
          background: var(--vp-brand);
          color: #fff;
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          transition: background var(--vp-t-fast), transform 0.1s;
          box-shadow: 0 2px 8px rgba(59, 169, 156,0.3);
        }
        .nam-submit-btn:hover { background: var(--vp-brand-dark); }
        .nam-submit-btn:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }

        @media (max-width: 400px) {
          .nam-field-row,
          .nam-modality-row {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  )
}
