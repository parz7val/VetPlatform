'use client'

import React from 'react'
import { Stethoscope } from 'lucide-react'
import type { PhysicalExam } from '@/types'
import { GENERAL_STATES, MUCOUS_OPTIONS, HYDRATION_OPTIONS } from './constants'
import { Section, Field, recInputClass, recInputStyle, recFocusHandlers } from './ClinicalFormShared'

const SYSTEM_FIELDS: Array<[keyof PhysicalExam, string]> = [
  ['cardiovascular', 'Cardiovascular'],
  ['respiratory', 'Respiratorio'],
  ['digestive', 'Digestivo'],
  ['musculoskeletal', 'Locomotor'],
  ['skin', 'Piel y anejos'],
  ['lymph_nodes', 'Nódulos linfáticos'],
]

const SEVERITY_COLORS: Record<string, string> = {
  Normal: '#16a34a',
  Leve: '#d97706',
  Moderado: '#ea580c',
  Grave: '#dc2626',
  'N/E': '#64748b',
}

interface PhysicalExamSectionProps {
  exam: PhysicalExam
  defaultWeight?: number | null
  onChange: (key: keyof PhysicalExam, value: string) => void
}

export function PhysicalExamSection({ exam, defaultWeight, onChange }: PhysicalExamSectionProps) {
  return (
    <Section title="Exploración física" Icon={Stethoscope}>
      <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--vp-muted)' }}>
        Constantes vitales
      </p>
      <div className="rec-vitals-grid">
        {[
          { k: 'weight',           label: 'Peso (kg)',  ph: defaultWeight ? String(defaultWeight) : '0.0' },
          { k: 'temperature',      label: 'Temp. (°C)', ph: '38.5' },
          { k: 'heart_rate',       label: 'FC (lpm)',   ph: '80' },
          { k: 'respiratory_rate', label: 'FR (rpm)',   ph: '20' },
        ].map(({ k, label, ph }) => (
          <Field key={k} label={label}>
            <input
              type="number"
              step="0.1"
              value={exam[k as keyof PhysicalExam]}
              onChange={e => onChange(k as keyof PhysicalExam, e.target.value)}
              placeholder={ph}
              className={recInputClass}
              style={recInputStyle}
              {...recFocusHandlers}
            />
          </Field>
        ))}
      </div>

      <div className="rec-state-grid" style={{ marginBottom: 16 }}>
        <Field label="Estado general">
          <select value={exam.general_state} onChange={e => onChange('general_state', e.target.value)} className={recInputClass} style={recInputStyle}>
            <option value="">—</option>
            {GENERAL_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Mucosas">
          <select value={exam.mucous} onChange={e => onChange('mucous', e.target.value)} className={recInputClass} style={recInputStyle}>
            <option value="">—</option>
            {MUCOUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Hidratación">
          <select value={exam.hydration} onChange={e => onChange('hydration', e.target.value)} className={recInputClass} style={recInputStyle}>
            <option value="">—</option>
            {HYDRATION_OPTIONS.map(s => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>

      <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--vp-muted)' }}>
        Exploración por sistemas
      </p>
      <div className="rec-systems-grid">
        {SYSTEM_FIELDS.map(([k, label]) => (
          <div key={k}>
            <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>{label}</label>
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' as const }}>
              {['Normal', 'Leve', 'Moderado', 'Grave', 'N/E'].map(opt => {
                const active = exam[k] === opt
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onChange(k, active ? '' : opt)}
                    style={{
                      padding: '4px 10px', borderRadius: 20, border: 'none',
                      fontSize: 11, fontWeight: 600, cursor: 'pointer',
                      background: active ? SEVERITY_COLORS[opt] : 'var(--vp-surface)',
                      color: active ? '#fff' : 'var(--vp-muted)',
                      transition: 'all .15s',
                    }}
                  >
                    {opt}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
        <div className="rec-obs-span">
          <Field label="Observaciones adicionales">
            <input
              value={exam.other}
              onChange={e => onChange('other', e.target.value)}
              placeholder="Otras observaciones…"
              className={recInputClass}
              style={recInputStyle}
              {...recFocusHandlers}
            />
          </Field>
        </div>
      </div>
    </Section>
  )
}
