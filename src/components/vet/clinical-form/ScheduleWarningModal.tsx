'use client'

import React from 'react'
import { AlertTriangle } from 'lucide-react'
import { parseSafeDate, formatDate } from '@/lib/utils/date'
import { DAY_NAMES, type ClinicSchedule } from './constants'

export function ScheduleWarningModal({
  date,
  time,
  schedules,
  onCancel,
  onConfirm,
  loading,
  title = 'Consulta fuera de horario',
  recordNoun = 'una consulta',
  scheduleScopeText = ' para tu clínica',
  closedDayText = 'La clínica no opera este día.',
}: {
  date: string
  time: string
  schedules: ClinicSchedule[]
  onCancel: () => void
  onConfirm: () => void
  loading: boolean
  title?: string
  recordNoun?: string
  scheduleScopeText?: string
  closedDayText?: string
}) {
  const cleanDate = (date || '').split('T')[0]
  const parsedDate = parseSafeDate(cleanDate)
  const dow = parsedDate ? parsedDate.getDay() : 0
  const dayName = DAY_NAMES[dow]
  const daySchedules = schedules.filter(s => s.day_of_week === dow && s.is_active)
  const dateLabel = formatDate(cleanDate, {
    customOptions: { weekday: 'long', day: 'numeric', month: 'long' }
  })

  return (
    <div
      onClick={onCancel}
      style={{
        position: 'fixed', inset: 0, zIndex: 60,
        background: 'rgba(0,0,0,0.45)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--vp-white)', borderRadius: 'var(--vp-r-lg)',
          width: '100%', maxWidth: 440,
          boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '20px 24px 16px', display: 'flex', gap: 14, alignItems: 'flex-start' }}>
          <div style={{
            width: 40, height: 40, borderRadius: 12, flexShrink: 0,
            background: 'var(--vp-warning)', color: 'var(--vp-warning-fg)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <AlertTriangle size={20} strokeWidth={2} />
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', margin: 0 }}>
              {title}
            </h3>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '4px 0 0' }}>
              Estás registrando {recordNoun} el <strong style={{ color: 'var(--vp-ink)' }}>{dateLabel}</strong> a las <strong style={{ color: 'var(--vp-ink)' }}>{time}</strong>, que cae fuera del horario configurado{scheduleScopeText}.
            </p>
          </div>
        </div>

        <div style={{ padding: '0 24px 16px' }}>
          <div style={{ background: 'var(--vp-bg)', borderRadius: 'var(--vp-r-sm)', padding: '12px 14px' }}>
            <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 6px' }}>
              Horario para {dayName}
            </p>
            {daySchedules.length === 0 ? (
              <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-ink)', margin: 0 }}>
                {closedDayText}
              </p>
            ) : (
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {daySchedules.map(s => (
                  <li key={s.id} style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-ink)' }}>
                    {s.start_time.slice(0, 5)} – {s.end_time.slice(0, 5)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div style={{ padding: '14px 24px 18px', borderTop: '0.5px solid var(--vp-border)', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            style={{
              padding: '9px 18px', borderRadius: 'var(--vp-r-sm)',
              border: '1px solid var(--vp-border)',
              background: 'var(--vp-white)', color: 'var(--vp-ink)',
              font: 'var(--vp-text-sm)', fontWeight: 500, cursor: 'pointer',
            }}
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="btn-vp"
            style={{ padding: '9px 18px', fontSize: 13.5 }}
          >
            {loading ? 'Guardando…' : 'Guardar de todos modos'}
          </button>
        </div>
      </div>
    </div>
  )
}
