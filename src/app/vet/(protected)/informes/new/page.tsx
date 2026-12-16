'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import PetSearch from '@/components/shared/PetSearch'
import PageHeader from '@/components/shared/PageHeader'
import BackLink from '@/components/shared/BackLink'
import { ClipboardList, FileText, StickyNote } from 'lucide-react'
import type { Medication, Vaccine, PhysicalExam } from '@/types'
import { useVetData } from '@/components/vet/providers/VetDataContext'
import { emptyExam, type RecordForm } from '@/components/vet/clinical-form/constants'
import {
  CLINICAL_FORM_CSS,
  Section,
  Field,
  recInputClass,
  recInputStyle,
  recFocusHandlers,
} from '@/components/vet/clinical-form/ClinicalFormShared'
import { PhysicalExamSection } from '@/components/vet/clinical-form/PhysicalExamSection'
import { MedicationsAndVaccinesSection } from '@/components/vet/clinical-form/MedicationsAndVaccinesSection'
import { ScheduleWarningModal } from '@/components/vet/clinical-form/ScheduleWarningModal'
import { REPORT_TYPE_TEMPLATES, REPORT_VISIT_TYPES } from './constants'

function NewReportForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const petId = searchParams.get('pet')
  const appointmentId = searchParams.get('appointment')
  const typeParam = searchParams.get('type')

  const { pets, schedules } = useVetData()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showScheduleWarning, setShowScheduleWarning] = useState(false)

  const now = new Date()
  const localDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const [form, setForm] = useState<RecordForm>({
    pet_id:     petId ?? '',
    visit_date: localDateStr,
    visit_time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    visit_type: 'consultation',
    reason:     '',
    diagnosis:  '',
    prognosis:  '',
    treatment:  '',
    notes:      '',
    next_visit: '',
  })

  const [exam, setExam] = useState<PhysicalExam>(emptyExam)
  const [meds, setMeds] = useState<Medication[]>([])
  const [vaccines, setVaccines] = useState<Vaccine[]>([])

  useEffect(() => {
    if (petId && pets.length > 0) {
      const pet = pets.find(p => p.id === petId)
      if (pet?.weight) setExam(e => ({ ...e, weight: String(pet.weight) }))
    }
  }, [petId, pets])

  useEffect(() => {
    if (typeParam && REPORT_TYPE_TEMPLATES[typeParam]) {
      setForm(prev => ({ ...prev, ...REPORT_TYPE_TEMPLATES[typeParam] }))
    }
  }, [typeParam])

  const set = <K extends keyof RecordForm>(k: K, v: RecordForm[K]) => setForm(p => ({ ...p, [k]: v }))
  const setE = (k: keyof PhysicalExam, v: string) => setExam(e => ({ ...e, [k]: v }))

  const addMed     = () => setMeds(m => [...m, { name: '', dose: '', route: 'Oral', frequency: '', duration: '' }])
  const updateMed  = (i: number, k: keyof Medication, v: string) => setMeds(m => m.map((x, idx) => idx === i ? { ...x, [k]: v } : x))
  const removeMed  = (i: number) => setMeds(m => m.filter((_, idx) => idx !== i))

  const addVaccine    = () => setVaccines(v => [...v, { name: '', lot: '', next_date: '', expiration_date: '', dose_type: '' }])
  const updateVaccine = (i: number, k: keyof Vaccine, v: string) => setVaccines(vs => vs.map((x, idx) => idx === i ? { ...x, [k]: v } : x))
  const removeVaccine = (i: number) => setVaccines(v => v.filter((_, idx) => idx !== i))

  const saveReport = async (): Promise<boolean> => {
    setLoading(true); setError('')

    const selectedPetInfo = pets.find(p => p.id === form.pet_id)
    if (!selectedPetInfo) { setError('Paciente no encontrado'); setLoading(false); return false }

    try {
      const res = await fetch('/api/vet/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id:         form.pet_id,
          appointment_id: appointmentId || null,
          visit_date:     form.visit_date,
          visit_type:     form.visit_type,
          reason:         form.reason,
          diagnosis:      form.diagnosis || null,
          prognosis:      form.prognosis || null,
          treatment:      form.treatment || null,
          notes:          form.notes || null,
          next_visit:     form.next_visit || null,
          medications:    meds.filter(m => m.name),
          vaccines:       vaccines.filter(v => v.name),
          physical_exam:  exam,
        })
      })

      const json = await res.json()
      if (!res.ok) { setError(json.error || 'Error al guardar el informe'); setLoading(false); return false }
      const record = json.record
      if (!record) { setError('Error: El servidor no devolvió el ID del informe.'); setLoading(false); return false }

      router.push(`/vet/informes/${record.id}?created=true`)
      setTimeout(() => {
        window.location.href = `/vet/informes/${record.id}?created=true`
      }, 1000)

      return true
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : String(e))
      setLoading(false)
      return false
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await saveReport()
  }

  const confirmAndSave = async () => {
    const success = await saveReport()
    if (!success) setShowScheduleWarning(false)
  }

  const selectedPet = pets.find(p => p.id === form.pet_id)

  return (
    <form onSubmit={handleSubmit}>
      <style>{CLINICAL_FORM_CSS}</style>
      <div className="flex items-center gap-2 mb-2">
        <Link href="/vet/pets" className="text-xs" style={{ color: 'var(--vp-muted)' }}>Pacientes</Link>
        {form.pet_id && (
          <>
            <span style={{ color: 'var(--vp-border)' }}>/</span>
            <Link href={`/vet/pets/${form.pet_id}`} className="text-xs" style={{ color: 'var(--vp-muted)' }}>
              {selectedPet?.name ?? '…'}
            </Link>
          </>
        )}
        <span style={{ color: 'var(--vp-border)' }}>/</span>
        <span className="text-xs" style={{ color: 'var(--vp-ink)' }}>Nuevo Informe</span>
      </div>

      <PageHeader
        title="Nuevo Informe"
        actions={
          <button type="submit" disabled={loading} className="btn-vp px-6 py-2.5 text-sm font-semibold">
            {loading ? 'Guardando…' : '✓ Guardar Informe'}
          </button>
        }
      />

      {error && (
        <div className="mb-4 p-3 rounded-xl text-sm" style={{ background: '#fee2e2', color: '#dc2626' }}>{error}</div>
      )}

      <div className="space-y-4">
        <Section title="Identificación" Icon={ClipboardList} overflowVisible>
          <div className="rec-id-grid">
            <Field label="Paciente" required>
              <PetSearch pets={pets} value={form.pet_id} onChange={v => set('pet_id', v)} />
            </Field>
            <Field label="Fecha" required>
              <input type="date" value={form.visit_date} onChange={e => set('visit_date', e.target.value)} required className={recInputClass} style={recInputStyle} {...recFocusHandlers} />
            </Field>
            <Field label="Hora" required>
              <input type="time" value={form.visit_time} onChange={e => set('visit_time', e.target.value)} required className={recInputClass} style={recInputStyle} {...recFocusHandlers} />
            </Field>
            <Field label="Próxima visita">
              <input type="date" value={form.next_visit} onChange={e => set('next_visit', e.target.value)} className={recInputClass} style={recInputStyle} {...recFocusHandlers} />
            </Field>
          </div>

          <Field label="Tipo de informe">
            <div className="flex gap-2 flex-wrap mt-1">
              {REPORT_VISIT_TYPES.map(t => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => set('visit_type', t.value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition"
                  style={{
                    background: form.visit_type === t.value ? t.color + '18' : '#fff',
                    borderColor: form.visit_type === t.value ? t.color : 'var(--vp-border)',
                    color: form.visit_type === t.value ? t.color : 'var(--vp-muted)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </Field>
        </Section>

        <PhysicalExamSection exam={exam} defaultWeight={selectedPet?.weight} onChange={setE} />

        <Section title="Anamnesis y diagnóstico" Icon={FileText}>
          <div className="space-y-3">
            <Field label="Motivo de informe" required>
              <input
                value={form.reason}
                onChange={e => set('reason', e.target.value)}
                required
                placeholder="Describe el motivo de la visita…"
                className={recInputClass}
                style={recInputStyle}
                {...recFocusHandlers}
              />
            </Field>
            <div className="rec-diag-grid">
              <Field label="Diagnóstico">
                <textarea
                  value={form.diagnosis}
                  onChange={e => set('diagnosis', e.target.value)}
                  rows={3}
                  placeholder="Diagnóstico principal…"
                  className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none"
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
              <Field label="Pronóstico">
                <textarea
                  value={form.prognosis}
                  onChange={e => set('prognosis', e.target.value)}
                  rows={3}
                  placeholder="Pronóstico…"
                  className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none"
                  style={recInputStyle}
                  {...recFocusHandlers}
                />
              </Field>
            </div>
          </div>
        </Section>

        <MedicationsAndVaccinesSection
          treatment={form.treatment}
          onTreatmentChange={val => set('treatment', val)}
          meds={meds}
          onAddMed={addMed}
          onUpdateMed={updateMed}
          onRemoveMed={removeMed}
          vaccines={vaccines}
          petSpecies={selectedPet?.species}
          emptyVaccinesMessage="Ninguna vacuna en este informe"
          onAddVaccine={addVaccine}
          onUpdateVaccine={updateVaccine}
          onRemoveVaccine={removeVaccine}
        />

        <Section title="Notas y observaciones" Icon={StickyNote}>
          <textarea
            value={form.notes}
            onChange={e => set('notes', e.target.value)}
            rows={3}
            placeholder="Observaciones adicionales, instrucciones para el tutor…"
            className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none"
            style={recInputStyle}
            {...recFocusHandlers}
          />
        </Section>

        <div className="flex flex-col sm:flex-row gap-3 pb-8">
          <BackLink
            fallbackHref={form.pet_id ? `/vet/pets/${form.pet_id}` : '/vet/pets'}
            fallbackLabel="Cancelar"
            hideIcon={true}
            className="flex-1 py-3 text-sm font-semibold rounded-xl border text-center"
            style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}
          />
          <button type="submit" disabled={loading} className="btn-vp flex-2 px-8 py-3 text-sm">
            {loading ? 'Guardando…' : '✓ Guardar Informe'}
          </button>
        </div>
      </div>

      {showScheduleWarning && (
        <ScheduleWarningModal
          date={form.visit_date}
          time={form.visit_time}
          schedules={schedules}
          onCancel={() => setShowScheduleWarning(false)}
          onConfirm={confirmAndSave}
          loading={loading}
          title="Informe fuera de horario"
          recordNoun="un informe"
          scheduleScopeText=""
          closedDayText="No hay operaciones este día."
        />
      )}
    </form>
  )
}

export default function NewReportPage() {
  return <Suspense><NewReportForm /></Suspense>
}
