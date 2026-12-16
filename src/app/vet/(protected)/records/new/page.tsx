'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import PageHeader from '@/components/shared/PageHeader'
import PetSearch from '@/components/shared/PetSearch'
import { ClipboardList, FileText, StickyNote, Video } from 'lucide-react'
import type { Medication, Vaccine, PhysicalExam } from '@/types'
import { VetVideoJoinButton } from '@/components/video/VideoRoom'
import { useVetData } from '@/components/vet/providers/VetDataContext'
import { VISIT_TYPES, emptyExam, isOutsideSchedule, type RecordForm } from './constants'
import { Section, Field, recInputClass, recInputStyle, recFocusHandlers } from './components/RecordFormShared'
import { PhysicalExamSection } from './components/PhysicalExamSection'
import { MedicationsAndVaccinesSection } from './components/MedicationsAndVaccinesSection'
import { ScheduleWarningModal } from './components/ScheduleWarningModal'

function NewRecordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const petId = searchParams.get('pet')
  const appointmentId = searchParams.get('appointment')
  const typeParam = searchParams.get('type')
  const [isVirtualAppt, setIsVirtualAppt] = useState(false)
  const [apptModality, setApptModality] = useState<string | null>(null)
  const [apptPetName, setApptPetName] = useState('')

  useEffect(() => {
    if (!appointmentId) return
    const controller = new AbortController()
    const fetchAppt = async () => {
      try {
        const res = await fetch(`/api/vet/appointments/${appointmentId}`, { signal: controller.signal })
        if (res.ok) {
          const json = await res.json()
          const data = json.appointment
          if (data) {
            const isTerminal = ['completed', 'cancelled', 'expired'].includes(data.status)
            setIsVirtualAppt(!isTerminal && !!data.is_virtual)
            setApptModality(data.modality ?? null)
            if (data.pets) setApptPetName((data.pets as { name?: string }).name || '')
          }
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        console.error('Error loading appointment details:', err)
      }
    }
    fetchAppt()
    return () => controller.abort()
  }, [appointmentId])

  const { pets, schedules } = useVetData()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showScheduleWarning, setShowScheduleWarning] = useState(false)
  const [pendingPublish, setPendingPublish] = useState(false)

  const now = new Date()
  const localDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const [form, setForm] = useState<RecordForm>({
    pet_id:     petId ?? '',
    visit_date: localDateStr,
    visit_time: `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`,
    visit_type: typeParam || 'consultation',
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

  const set = <K extends keyof RecordForm>(k: K, v: RecordForm[K]) => setForm(p => ({ ...p, [k]: v }))
  const setE = (k: keyof PhysicalExam, v: string) => setExam(e => ({ ...e, [k]: v }))
  const addMed = () => setMeds(m => [...m, { name: '', dose: '', route: 'Oral', frequency: '', duration: '' }])
  const updateMed = (i: number, k: keyof Medication, v: string) => setMeds(m => m.map((x, idx) => idx === i ? { ...x, [k]: v } : x))
  const removeMed = (i: number) => setMeds(m => m.filter((_, idx) => idx !== i))
  const addVaccine = () => setVaccines(v => [...v, { name: '', lot: '', next_date: '', expiration_date: '', dose_type: '' }])
  const updateVaccine = (i: number, k: keyof Vaccine, v: string) => setVaccines(vs => vs.map((x, idx) => idx === i ? { ...x, [k]: v } : x))
  const removeVaccine = (i: number) => setVaccines(v => v.filter((_, idx) => idx !== i))

  const saveRecord = async (isPublished: boolean): Promise<boolean> => {
    setLoading(true); setError('')
    const selectedPetInfo = pets.find(p => p.id === form.pet_id)
    if (!selectedPetInfo) { setError('Mascota no encontrada'); setLoading(false); return false }

    try {
      const res = await fetch('/api/vet/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: form.pet_id,
          appointment_id: appointmentId || null,
          visit_date: form.visit_date,
          visit_type: form.visit_type,
          reason: form.reason,
          diagnosis: form.diagnosis || null,
          prognosis: form.prognosis || null,
          treatment: form.treatment || null,
          notes: form.notes || null,
          next_visit: form.next_visit || null,
          medications: meds.filter(m => m.name),
          vaccines: vaccines.filter(v => v.name),
          physical_exam: exam,
          is_published: isPublished,
        }),
      })
      const json = await res.json()
      if (!res.ok) { setError(json.error || 'Error al guardar el registro'); setLoading(false); return false }
      const record = json.record
      if (!record) { setError('Error: El servidor no devolvió el ID del registro.'); setLoading(false); return false }

      router.push(`/vet/informes/${record.id}?created=true`)
      setTimeout(() => { window.location.href = `/vet/informes/${record.id}?created=true` }, 1000)
      return true
    } catch (e: any) {
      setError(e.message || String(e))
      setLoading(false)
      return false
    }
  }

  const handleSaveClick = async (isPublished: boolean) => {
    if (isOutsideSchedule(form.visit_date, form.visit_time, schedules)) {
      setPendingPublish(isPublished)
      setShowScheduleWarning(true)
      return
    }
    await saveRecord(isPublished)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await handleSaveClick(true)
  }

  const confirmAndSave = async () => {
    await saveRecord(pendingPublish)
    setShowScheduleWarning(false)
  }

  const selectedPet = pets.find(p => p.id === form.pet_id)

  return (
    <form onSubmit={handleSubmit}>
      <style>{`
        .rec-hdr { display:flex; align-items:center; justify-content:space-between; margin-bottom:24px; }
        .rec-id-grid { display:grid; grid-template-columns:1.4fr 1fr 0.9fr 1fr; gap:16px; margin-bottom:16px; }
        .rec-vitals-grid { display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:16px; }
        .rec-state-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:16px; }
        .rec-systems-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
        .rec-obs-span { grid-column: span 2; }
        .rec-diag-grid { display:grid; grid-template-columns:repeat(2,1fr); gap:12px; }
        .rec-form-row-card { border: 1px solid var(--vp-border); border-radius: 16px; padding: 14px 16px; margin-bottom: 12px; background: #fff; position: relative; }
        .rec-form-row-header { display: flex; gap: 8px; margin-bottom: 10px; }
        .rec-form-row-body { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 10px; }
        @media (max-width:767px) {
          .rec-hdr { flex-direction:column; align-items:flex-start; gap:12px; }
          .rec-hdr button[type="submit"] { width:100%; }
          .rec-id-grid { grid-template-columns:1fr; }
          .rec-vitals-grid { grid-template-columns:repeat(2,1fr); }
          .rec-state-grid { grid-template-columns:1fr; }
          .rec-systems-grid { grid-template-columns:1fr; }
          .rec-obs-span { grid-column: span 1; }
          .rec-diag-grid { grid-template-columns:1fr; }
        }
        @media (max-width: 480px) {
          .rec-form-row-body { grid-template-columns: 1fr; }
        }
      `}</style>
      <div style={{ marginBottom: 16 }}>
        <div className="flex items-center gap-2">
          <Link href="/vet/pets" className="text-xs" style={{ color: 'var(--vp-muted)' }}>Mascotas</Link>
          {form.pet_id && (
            <>
              <span style={{ color: 'var(--vp-border)' }}>/</span>
              <Link href={`/vet/pets/${form.pet_id}`} className="text-xs" style={{ color: 'var(--vp-muted)' }}>{selectedPet?.name ?? '…'}</Link>
            </>
          )}
          <span style={{ color: 'var(--vp-border)' }}>/</span>
          <span className="text-xs" style={{ color: 'var(--vp-ink)' }}>Nueva consulta</span>
        </div>
      </div>

      <PageHeader
        title="Nueva consulta"
        actions={
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={() => handleSaveClick(false)} disabled={loading} className="px-4 py-2.5 text-sm font-semibold rounded-xl border cursor-pointer hover:bg-slate-50 transition active:scale-[0.98]" style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }}>
              Guardar Borrador
            </button>
            <button type="button" onClick={() => handleSaveClick(true)} disabled={loading} className="btn-vp px-6 py-2.5 text-sm font-semibold cursor-pointer active:scale-[0.98]">
              {loading ? 'Guardando…' : '✓ Guardar y Publicar'}
            </button>
          </div>
        }
      />

      {error && <div className="mb-4 p-3 rounded-xl text-sm" style={{ background: '#fee2e2', color: '#dc2626' }}>{error}</div>}

      <div className="space-y-4">
        {isVirtualAppt && appointmentId && (
          <div style={{ background: 'linear-gradient(135deg, rgba(99,102,241,.08), rgba(129,140,248,.08))', border: '1.5px solid rgba(99,102,241,.25)', borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: 'linear-gradient(135deg, #6366f1, #818cf8)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff' }}>
                <Video size={18} strokeWidth={2.5} />
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1c1c1e' }}>Consulta Virtual Activa</p>
                <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--vp-muted)' }}>Puedes atender y mantener activa la videollamada con {apptPetName || 'el paciente'} mientras registras la ficha médica.</p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <VetVideoJoinButton appointmentId={appointmentId} petName={apptPetName} isVideo={isVirtualAppt || apptModality === 'videollamada'} />
            </div>
          </div>
        )}

        <Section title="Identificación" Icon={ClipboardList} overflowVisible>
          <div className="rec-id-grid">
            <Field label="Paciente" required><PetSearch pets={pets} value={form.pet_id} onChange={v => set('pet_id', v)} /></Field>
            <Field label="Fecha" required><input type="date" value={form.visit_date} onChange={e => set('visit_date', e.target.value)} required className={recInputClass} style={recInputStyle} {...recFocusHandlers} /></Field>
            <Field label="Hora" required><input type="time" value={form.visit_time} onChange={e => set('visit_time', e.target.value)} required className={recInputClass} style={recInputStyle} {...recFocusHandlers} /></Field>
            <Field label="Próxima visita"><input type="date" value={form.next_visit} onChange={e => set('next_visit', e.target.value)} className={recInputClass} style={recInputStyle} {...recFocusHandlers} /></Field>
          </div>
          <Field label="Tipo de consulta">
            <div className="flex gap-2 flex-wrap mt-1">
              {VISIT_TYPES.map(t => (
                <button key={t.value} type="button" onClick={() => set('visit_type', t.value)} className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition" style={{ background: form.visit_type === t.value ? t.color + '18' : '#fff', borderColor: form.visit_type === t.value ? t.color : 'var(--vp-border)', color: form.visit_type === t.value ? t.color : 'var(--vp-muted)' }}>
                  {t.label}
                </button>
              ))}
            </div>
          </Field>
        </Section>

        <PhysicalExamSection exam={exam} defaultWeight={selectedPet?.weight} onChange={setE} />

        <Section title="Anamnesis y diagnóstico" Icon={FileText}>
          <div className="space-y-3">
            <Field label="Motivo de consulta" required>
              <input value={form.reason} onChange={e => set('reason', e.target.value)} required placeholder="Describe el motivo de la visita…" className={recInputClass} style={recInputStyle} {...recFocusHandlers} />
            </Field>
            <div className="rec-diag-grid">
              <Field label="Diagnóstico">
                <textarea value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)} rows={3} placeholder="Diagnóstico principal…" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none" style={recInputStyle} {...recFocusHandlers} />
              </Field>
              <Field label="Pronóstico">
                <textarea value={form.prognosis} onChange={e => set('prognosis', e.target.value)} rows={3} placeholder="Pronóstico…" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none" style={recInputStyle} {...recFocusHandlers} />
              </Field>
            </div>
          </div>
        </Section>

        <MedicationsAndVaccinesSection
          treatment={form.treatment}
          onTreatmentChange={v => set('treatment', v)}
          meds={meds}
          onAddMed={addMed}
          onUpdateMed={updateMed}
          onRemoveMed={removeMed}
          vaccines={vaccines}
          petSpecies={selectedPet?.species}
          onAddVaccine={addVaccine}
          onUpdateVaccine={updateVaccine}
          onRemoveVaccine={removeVaccine}
        />

        <Section title="Notas y observaciones" Icon={StickyNote}>
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)} rows={3} placeholder="Observaciones adicionales, instrucciones para el tutor…" className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none" style={recInputStyle} {...recFocusHandlers} />
        </Section>

        <div className="flex flex-col sm:flex-row gap-3 pb-8">
          <Link href={form.pet_id ? `/vet/pets/${form.pet_id}` : '/vet/pets'} className="flex-1 py-3 text-sm font-semibold rounded-xl border text-center no-underline transition active:scale-[0.98]" style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}>Cancelar</Link>
          <button type="button" onClick={() => handleSaveClick(false)} disabled={loading} className="flex-1 py-3 text-sm font-semibold rounded-xl border text-center cursor-pointer transition active:scale-[0.98]" style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }}>Guardar Borrador</button>
          <button type="button" onClick={() => handleSaveClick(true)} disabled={loading} className="btn-vp flex-2 py-3 text-sm font-semibold cursor-pointer transition active:scale-[0.98]">{loading ? 'Guardando…' : '✓ Guardar y Publicar'}</button>
        </div>
      </div>

      {showScheduleWarning && (
        <ScheduleWarningModal date={form.visit_date} time={form.visit_time} schedules={schedules} onCancel={() => setShowScheduleWarning(false)} onConfirm={confirmAndSave} loading={loading} />
      )}
    </form>
  )
}

export default function NewRecordPage() {
  return <Suspense><NewRecordForm /></Suspense>
}
