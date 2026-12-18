'use client'

import React from 'react'
import { Pill, Syringe } from 'lucide-react'
import type { Medication, Vaccine } from '@/types'
import { ROUTES, VACCINE_SUGGESTIONS, DOSE_TYPES } from './constants'
import { Section, Field, recInputClass, recInputStyle, recFocusHandlers } from './ClinicalFormShared'
import { VpSelect } from '@/components/shared/VpSelect'

interface MedicationsAndVaccinesSectionProps {
  treatment: string
  onTreatmentChange: (val: string) => void
  meds: Medication[]
  onAddMed: () => void
  onUpdateMed: (i: number, k: keyof Medication, v: string) => void
  onRemoveMed: (i: number) => void
  vaccines: Vaccine[]
  petSpecies?: string | null
  emptyVaccinesMessage?: string
  onAddVaccine: () => void
  onUpdateVaccine: (i: number, k: keyof Vaccine, v: string) => void
  onRemoveVaccine: (i: number) => void
}

export function MedicationsAndVaccinesSection({
  treatment,
  onTreatmentChange,
  meds,
  onAddMed,
  onUpdateMed,
  onRemoveMed,
  vaccines,
  petSpecies,
  emptyVaccinesMessage = 'Ninguna vacuna en esta consulta',
  onAddVaccine,
  onUpdateVaccine,
  onRemoveVaccine,
}: MedicationsAndVaccinesSectionProps) {
  return (
    <>
      <Section title="Receta" Icon={Pill}>
        <Field label="Tratamiento indicado">
          <textarea
            value={treatment}
            onChange={e => onTreatmentChange(e.target.value)}
            rows={2}
            placeholder="Descripción del tratamiento…"
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none mb-4"
            style={recInputStyle}
            {...recFocusHandlers}
          />
        </Field>

        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--vp-muted)' }}>Medicamentos</p>
          <button
            type="button"
            onClick={onAddMed}
            className="text-xs font-semibold px-3 py-1 rounded-lg cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
            style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}
          >
            + Añadir Fármaco
          </button>
        </div>

        {meds.length === 0 && (
          <p className="text-xs text-center py-3" style={{ color: 'var(--vp-muted)' }}>Sin medicamentos añadidos</p>
        )}

        {meds.map((med, i) => (
          <div key={i} className="rec-form-row-card">
            <div className="rec-form-row-header">
              <div style={{ flex: 1 }}>
                <input
                  value={med.name}
                  onChange={e => onUpdateMed(i, 'name', e.target.value)}
                  placeholder="Nombre del medicamento"
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </div>
              <button
                type="button"
                onClick={() => onRemoveMed(i)}
                className="flex items-center justify-center px-3 rounded-xl border cursor-pointer hover:bg-rose-50 transition-colors"
                style={{ borderColor: '#fecaca', color: '#dc2626', background: '#fee2e2' }}
              >
                ✕
              </button>
            </div>
            <div className="rec-form-row-body">
              <Field label="Cantidad / Dosis">
                <input
                  value={med.dose}
                  onChange={e => onUpdateMed(i, 'dose', e.target.value)}
                  placeholder="Cantidad / Dosis (ej: 2mg)"
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
              <Field label="Vía de administración">
                <VpSelect
                  value={med.route}
                  onChange={v => onUpdateMed(i, 'route', v)}
                  options={ROUTES.map(r => ({ value: r, label: r }))}
                />
              </Field>
              <Field label="Frecuencia">
                <input
                  value={med.frequency}
                  onChange={e => onUpdateMed(i, 'frequency', e.target.value)}
                  placeholder="Frecuencia (ej: cada 12h)"
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
              <Field label="Duración">
                <input
                  value={med.duration}
                  onChange={e => onUpdateMed(i, 'duration', e.target.value)}
                  placeholder="Duración (ej: 7 días)"
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
            </div>
          </div>
        ))}
      </Section>

      <Section title="Vacunación / Desparasitación" Icon={Syringe}>
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs" style={{ color: 'var(--vp-muted)' }}>Registra las vacunas o desparasitaciones administradas hoy</p>
          <button
            type="button"
            onClick={onAddVaccine}
            className="text-xs font-semibold px-3 py-1 rounded-lg flex-shrink-0 cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
            style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}
          >
            + Añadir Vacuna
          </button>
        </div>

        {vaccines.length === 0 && (
          <p className="text-xs text-center py-3" style={{ color: 'var(--vp-muted)' }}>{emptyVaccinesMessage}</p>
        )}

        {vaccines.map((v, i) => (
          <div key={i} className="rec-form-row-card">
            <div className="rec-form-row-header">
              <div style={{ flex: 1 }}>
                <input
                  list={`vaccines-list-${i}`}
                  value={v.name}
                  onChange={e => onUpdateVaccine(i, 'name', e.target.value)}
                  placeholder="Nombre vacuna / producto"
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
                <datalist id={`vaccines-list-${i}`}>
                  {petSpecies && (VACCINE_SUGGESTIONS[petSpecies.toLowerCase()] || []).map(name => (
                    <option key={name} value={name} />
                  ))}
                </datalist>
              </div>
              <button
                type="button"
                onClick={() => onRemoveVaccine(i)}
                className="flex items-center justify-center px-3 rounded-xl border cursor-pointer hover:bg-rose-50 transition-colors"
                style={{ borderColor: '#fecaca', color: '#dc2626', background: '#fee2e2' }}
              >
                ✕
              </button>
            </div>
            <div className="rec-form-row-body">
              <Field label="Lote">
                <input
                  value={v.lot}
                  onChange={e => onUpdateVaccine(i, 'lot', e.target.value)}
                  placeholder="Lote de la dosis"
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
              <Field label="Fecha de vencimiento">
                <input
                  type="date"
                  value={v.expiration_date || ''}
                  onChange={e => onUpdateVaccine(i, 'expiration_date', e.target.value)}
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
              <Field label="Tipo de dosis / Refuerzo">
                <VpSelect
                  value={v.dose_type || ''}
                  onChange={val => onUpdateVaccine(i, 'dose_type', val)}
                  placeholder="Seleccionar..."
                  options={[
                    { value: '', label: 'Seleccionar...' },
                    ...DOSE_TYPES.map(dt => ({ value: dt.value, label: dt.label })),
                  ]}
                />
              </Field>
              <Field label="Próxima dosis (opcional)">
                <input
                  type="date"
                  value={v.next_date}
                  onChange={e => onUpdateVaccine(i, 'next_date', e.target.value)}
                  className={recInputClass}
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
            </div>
          </div>
        ))}
      </Section>
    </>
  )
}
