'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import PageHeader from '@/components/shared/PageHeader'


import PetSearch from '@/components/shared/PetSearch'
import { ClipboardList, Stethoscope, FileText, Pill, Syringe, StickyNote, AlertTriangle, Video, type LucideIcon } from 'lucide-react'
import type { Medication, Vaccine, PhysicalExam } from '@/types'
import { VetVideoJoinButton } from '@/components/video/VideoRoom'
import { useVetData } from '@/components/vet/providers/VetDataContext'
import { parseSafeDate, formatDate } from '@/lib/utils/date'

type ClinicSchedule = {
  id: string; day_of_week: number; start_time: string; end_time: string
  slot_duration: number; is_active: boolean
}

const DAY_NAMES = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado']

function isOutsideSchedule(date: string, time: string, schedules: ClinicSchedule[]): boolean {
  if (!date || !time || schedules.length === 0) return false
  const cleanDate = (date || '').split('T')[0]
  const parsed = parseSafeDate(cleanDate)
  if (!parsed) return false
  const dayOfWeek = parsed.getDay()
  const daySchedules = schedules.filter(s => s.day_of_week === dayOfWeek && s.is_active)
  if (daySchedules.length === 0) return true
  return !daySchedules.some(s => time >= s.start_time.slice(0, 5) && time <= s.end_time.slice(0, 5))
}




const VISIT_TYPES = [
  { value: 'consultation', label: 'Consulta',    color: '#2563eb' },
  { value: 'inmediata',    label: 'Inmediata',    color: '#dc2626' },
  { value: 'surgery',      label: 'Cirugía',     color: '#7c3aed' },
  { value: 'followup',     label: 'Seguimiento', color: '#0891b2' },
  { value: 'vaccination',  label: 'Vacunación',  color: '#16a34a' },
  { value: 'checkup',      label: 'Control',     color: '#d97706' },
]

const GENERAL_STATES   = ['Bueno', 'Regular', 'Malo', 'Crítico']
const MUCOUS_OPTIONS   = ['Normales', 'Pálidas', 'Ictéricas', 'Cianóticas', 'Congestionadas']
const HYDRATION_OPTIONS= ['Normal', 'Deshidratación leve (<5%)', 'Deshidratación moderada (5-8%)', 'Deshidratación grave (>8%)']
const ROUTES           = ['Oral', 'IV', 'IM', 'SC', 'Tópica', 'Oftálmica', 'Ótica']

const VACCINE_SUGGESTIONS: Record<string, string[]> = {
  dog: ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa', 'Leptospirosis', 'Tos de las perreras', 'Leishmaniasis'],
  cat: ['Triple felina', 'Rabia', 'Leucemia felina', 'Clamidia']
}

const DOSE_TYPES = [
  { value: '1', label: '1ª Dosis' },
  { value: '2', label: '2ª Dosis' },
  { value: 'refuerzo', label: 'Refuerzo' },
  { value: 'unica', label: 'Dosis Única' },
]

const emptyExam: PhysicalExam = {
  weight: '', temperature: '', heart_rate: '', respiratory_rate: '',
  general_state: '', mucous: '', hydration: '', lymph_nodes: '',
  cardiovascular: '', respiratory: '', digestive: '', musculoskeletal: '', skin: '', other: '',
}

// ── Componentes auxiliares ─────────────────────────────────────────────
function Section({ title, Icon, children, overflowVisible = false }: { title: string; Icon: LucideIcon; children: React.ReactNode, overflowVisible?: boolean }) {
  return (
    <div className={`bg-white rounded-2xl border ${overflowVisible ? '' : 'overflow-hidden'}`} style={{ borderColor: 'var(--vp-border)' }}>
      <div className={`px-5 py-3 border-b flex items-center gap-2 ${overflowVisible ? 'rounded-t-[15px]' : ''}`} style={{ borderColor: 'var(--vp-border)', background: 'var(--vp-bg)' }}>
        <Icon size={14} strokeWidth={2} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
        <h2 className="font-semibold text-sm" style={{ color: 'var(--vp-ink)' }}>{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>
        {label}{required && <span style={{ color: 'var(--vp-coral)' }}> *</span>}
      </label>
      {children}
    </div>
  )
}

// ── Formulario principal ───────────────────────────────────────────────
function NewRecordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const petId = searchParams.get('pet')
  const appointmentId = searchParams.get('appointment')
  const typeParam = searchParams.get('type')
  const [isVirtualAppt, setIsVirtualAppt] = useState(false)
  // modality can be null on legacy rows even when is_virtual is true, so the
  // isVideo prop must fall back to is_virtual (see AppointmentsRightSidebar.tsx
  // and AppointmentsClientLayout.tsx for the same convention).
  const [apptModality, setApptModality] = useState<string | null>(null)
  const [apptPetName, setApptPetName] = useState('')

  useEffect(() => {
    if (!appointmentId) return
    const fetchAppt = async () => {
      try {
        const res = await fetch(`/api/vet/appointments/${appointmentId}`)
        if (res.ok) {
          const json = await res.json()
          const data = json.appointment
          if (data) {
            const isTerminal = ['completed', 'cancelled', 'expired'].includes(data.status)
            setIsVirtualAppt(!isTerminal && !!data.is_virtual)
            setApptModality(data.modality ?? null)
            if (data.pets) {
              setApptPetName((data.pets as any).name || '')
            }
          }
        }
      } catch (err) {
        console.error('Error loading appointment details:', err)
      }
    }
    fetchAppt()
  }, [appointmentId])

  const { pets, schedules } = useVetData()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [showScheduleWarning, setShowScheduleWarning] = useState(false)

  type RecordForm = {
    pet_id: string; visit_date: string; visit_time: string; visit_type: string
    reason: string; diagnosis: string; prognosis: string
    treatment: string; notes: string; next_visit: string
  }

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

  const addMed     = () => setMeds(m => [...m, { name: '', dose: '', route: 'Oral', frequency: '', duration: '' }])
  const updateMed  = (i: number, k: keyof Medication, v: string) => setMeds(m => m.map((x, idx) => idx === i ? { ...x, [k]: v } : x))
  const removeMed  = (i: number) => setMeds(m => m.filter((_, idx) => idx !== i))

  const addVaccine    = () => setVaccines(v => [...v, { name: '', lot: '', next_date: '', expiration_date: '', dose_type: '' }])
  const updateVaccine = (i: number, k: keyof Vaccine, v: string) => setVaccines(vs => vs.map((x, idx) => idx === i ? { ...x, [k]: v } : x))
  const removeVaccine = (i: number) => setVaccines(v => v.filter((_, idx) => idx !== i))

  const [pendingPublish, setPendingPublish] = useState(false)

  const saveRecord = async (isPublished: boolean): Promise<boolean> => {
    setLoading(true); setError('')

    const selectedPetInfo = pets.find(p => p.id === form.pet_id)
    if (!selectedPetInfo) { setError('Mascota no encontrada'); setLoading(false); return false }

    try {
      const res = await fetch('/api/vet/informes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id:       form.pet_id,
          appointment_id: appointmentId || null,
          visit_date:   form.visit_date,
          visit_type:   form.visit_type,
          reason:       form.reason,
          diagnosis:    form.diagnosis || null,
          prognosis:    form.prognosis || null,
          treatment:    form.treatment || null,
          notes:        form.notes || null,
          next_visit:   form.next_visit || null,
          medications:  meds.filter(m => m.name),
          vaccines:     vaccines.filter(v => v.name),
          physical_exam: exam,
          is_published: isPublished,
        })
      })

      const json = await res.json()
      if (!res.ok) { setError(json.error || 'Error al guardar el registro'); setLoading(false); return false }
      const record = json.record
      if (!record) { setError('Error: El servidor no devolvió el ID del registro.'); setLoading(false); return false }

      // Intentar navegación suave con Next.js
      router.push(`/vet/informes/${record.id}?created=true`)
      
      // Fallback nativo: si el enrutador de Next.js se congela (bug de dev server), forzamos la navegación
      setTimeout(() => {
        window.location.href = `/vet/informes/${record.id}?created=true`
      }, 1000)
      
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
    // Por defecto (ej. enter en inputs), guardamos y publicamos
    await handleSaveClick(true)
  }

  const confirmAndSave = async () => {
    await saveRecord(pendingPublish)
    setShowScheduleWarning(false)
  }

  const inp = "w-full px-3 py-2.5 rounded-xl border outline-none transition"
  const inpS = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff', fontSize: 16 as const }
  const f = {
    onFocus: (e: React.FocusEvent<HTMLElement>) => { e.currentTarget.style.borderColor = 'var(--vp-coral)' },
    onBlur:  (e: React.FocusEvent<HTMLElement>) => { e.currentTarget.style.borderColor = 'var(--vp-border)' },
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
        
        .rec-form-row-card {
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 14px 16px;
          margin-bottom: 12px;
          background: #fff;
          position: relative;
        }
        .rec-form-row-header {
          display: flex;
          gap: 8px;
          margin-bottom: 10px;
        }
        .rec-form-row-body {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 12px 10px;
        }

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
          .rec-form-row-body {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
        {/* Breadcrumbs */}
        <div style={{ marginBottom: 16 }}>
          <div className="flex items-center gap-2">
            <Link href="/vet/pets" className="text-xs" style={{ color: 'var(--vp-muted)' }}>Mascotas</Link>
            {form.pet_id && (
              <>
                <span style={{ color: 'var(--vp-border)' }}>/</span>
                <Link href={`/vet/pets/${form.pet_id}`} className="text-xs" style={{ color: 'var(--vp-muted)' }}>
                  {selectedPet?.name ?? '…'}
                </Link>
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
              <button
                type="button"
                onClick={() => handleSaveClick(false)}
                disabled={loading}
                className="px-4 py-2.5 text-sm font-semibold rounded-xl border cursor-pointer hover:bg-slate-50 transition active:scale-[0.98]"
                style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }}
              >
                Guardar Borrador
              </button>
              <button
                type="button"
                onClick={() => handleSaveClick(true)}
                disabled={loading}
                className="btn-vp px-6 py-2.5 text-sm font-semibold cursor-pointer active:scale-[0.98]"
              >
                {loading ? 'Guardando…' : '✓ Guardar y Publicar'}
              </button>
            </div>
          }
        />

        {error && (
          <div className="mb-4 p-3 rounded-xl text-sm" style={{ background: '#fee2e2', color: '#dc2626' }}>{error}</div>
        )}

        <div className="space-y-4">

          {/* Banner de Videollamada */}
          {isVirtualAppt && appointmentId && (
            <div style={{
              background: 'linear-gradient(135deg, rgba(99,102,241,.08), rgba(129,140,248,.08))',
              border: '1.5px solid rgba(99,102,241,.25)',
              borderRadius: 16,
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{
                  width: 36, height: 36, borderRadius: 10,
                  background: 'linear-gradient(135deg, #6366f1, #818cf8)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  color: '#fff',
                }}>
                  <Video size={18} strokeWidth={2.5} />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: '#1c1c1e' }}>
                    Consulta Virtual Activa
                  </p>
                  <p style={{ margin: '2px 0 0', fontSize: 12, color: 'var(--vp-muted)' }}>
                    Puedes atender y mantener activa la videollamada con {apptPetName || 'el paciente'} mientras registras la ficha médica.
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <VetVideoJoinButton
                  appointmentId={appointmentId}
                  petName={apptPetName}
                  isVideo={isVirtualAppt || apptModality === 'videollamada'}
                />
              </div>
            </div>
          )}

          {/* ── 1. IDENTIFICACIÓN ── */}
          <Section title="Identificación" Icon={ClipboardList} overflowVisible>
            <div className="rec-id-grid">
              <Field label="Paciente" required>
                <PetSearch pets={pets} value={form.pet_id} onChange={v => set('pet_id', v)} />
              </Field>
              <Field label="Fecha" required>
                <input type="date" value={form.visit_date} onChange={e => set('visit_date', e.target.value)} required className={inp} style={inpS} {...f} />
              </Field>
              <Field label="Hora" required>
                <input type="time" value={form.visit_time} onChange={e => set('visit_time', e.target.value)} required className={inp} style={inpS} {...f} />
              </Field>
              <Field label="Próxima visita">
                <input type="date" value={form.next_visit} onChange={e => set('next_visit', e.target.value)} className={inp} style={inpS} {...f} />
              </Field>
            </div>

            {/* Tipo de visita */}
            <Field label="Tipo de consulta">
              <div className="flex gap-2 flex-wrap mt-1">
                {VISIT_TYPES.map(t => (
                  <button key={t.value} type="button" onClick={() => set('visit_type', t.value)}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition"
                    style={{
                      background: form.visit_type === t.value ? t.color + '18' : '#fff',
                      borderColor: form.visit_type === t.value ? t.color : 'var(--vp-border)',
                      color: form.visit_type === t.value ? t.color : 'var(--vp-muted)',
                    }}>
                    {t.label}
                  </button>
                ))}
              </div>
            </Field>
          </Section>

          {/* ── 2. EXPLORACIÓN FÍSICA ── */}
          <Section title="Exploración física" Icon={Stethoscope}>
            {/* Constantes vitales */}
            <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--vp-muted)' }}>Constantes vitales</p>
            <div className="rec-vitals-grid">
              {[
                { k: 'weight',           label: 'Peso (kg)',   ph: selectedPet?.weight ? String(selectedPet.weight) : '0.0' },
                { k: 'temperature',      label: 'Temp. (°C)',  ph: '38.5' },
                { k: 'heart_rate',       label: 'FC (lpm)',    ph: '80' },
                { k: 'respiratory_rate', label: 'FR (rpm)',    ph: '20' },
              ].map(({ k, label, ph }) => (
                <Field key={k} label={label}>
                  <input type="number" step="0.1" value={exam[k as keyof PhysicalExam]}
                    onChange={e => setE(k as keyof PhysicalExam, e.target.value)}
                    placeholder={ph} className={inp} style={inpS} {...f} />
                </Field>
              ))}
            </div>

            {/* Estado general */}
            <div className="rec-state-grid" style={{ marginBottom: 16 }}>
              <Field label="Estado general">
                <select value={exam.general_state} onChange={e => setE('general_state', e.target.value)} className={inp} style={inpS}>
                  <option value="">—</option>
                  {GENERAL_STATES.map(s => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Mucosas">
                <select value={exam.mucous} onChange={e => setE('mucous', e.target.value)} className={inp} style={inpS}>
                  <option value="">—</option>
                  {MUCOUS_OPTIONS.map(s => <option key={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Hidratación">
                <select value={exam.hydration} onChange={e => setE('hydration', e.target.value)} className={inp} style={inpS}>
                  <option value="">—</option>
                  {HYDRATION_OPTIONS.map(s => <option key={s}>{s}</option>)}
                </select>
              </Field>
            </div>

            {/* Exploración por sistemas */}
            <p className="text-xs font-bold uppercase tracking-wide mb-2" style={{ color: 'var(--vp-muted)' }}>Exploración por sistemas</p>
            <div className="rec-systems-grid">
              {[
                ['cardiovascular',  'Cardiovascular'],
                ['respiratory',     'Respiratorio'],
                ['digestive',       'Digestivo'],
                ['musculoskeletal', 'Locomotor'],
                ['skin',            'Piel y anejos'],
                ['lymph_nodes',     'Nódulos linfáticos'],
              ].map(([k, label]) => (
                <div key={k}>
                  <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--vp-muted)' }}>{label}</label>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' as const }}>
                    {['Normal', 'Leve', 'Moderado', 'Grave', 'N/E'].map(opt => {
                      const colors: Record<string, string> = { Normal: '#16a34a', Leve: '#d97706', Moderado: '#ea580c', Grave: '#dc2626', 'N/E': '#64748b' }
                      const active = exam[k as keyof PhysicalExam] === opt
                      return (
                        <button key={opt} type="button" onClick={() => setE(k as keyof PhysicalExam, active ? '' : opt)}
                          style={{
                            padding: '4px 10px', borderRadius: 20, border: 'none',
                            fontSize: 11, fontWeight: 600, cursor: 'pointer',
                            background: active ? colors[opt] : 'var(--vp-surface)',
                            color: active ? '#fff' : 'var(--vp-muted)',
                            transition: 'all .15s',
                          }}>{opt}</button>
                      )
                    })}
                  </div>
                </div>
              ))}
              <div className="rec-obs-span">
                <Field label="Observaciones adicionales">
                  <input value={exam.other} onChange={e => setE('other', e.target.value)}
                    placeholder="Otras observaciones…" className={inp} style={inpS} {...f} />
                </Field>
              </div>
            </div>
          </Section>

          {/* ── 3. ANAMNESIS Y DIAGNÓSTICO ── */}
          <Section title="Anamnesis y diagnóstico" Icon={FileText}>
            <div className="space-y-3">
              <Field label="Motivo de consulta" required>
                <input value={form.reason} onChange={e => set('reason', e.target.value)} required
                  placeholder="Describe el motivo de la visita…" className={inp} style={inpS} {...f} />
              </Field>
              <div className="rec-diag-grid">
                <Field label="Diagnóstico">
                  <textarea value={form.diagnosis} onChange={e => set('diagnosis', e.target.value)}
                    rows={3} placeholder="Diagnóstico principal…"
                    className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none"
                    style={inpS}
                    onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
                    onBlur={e => e.target.style.borderColor = 'var(--vp-border)'} />
                </Field>
                <Field label="Pronóstico">
                  <textarea value={form.prognosis} onChange={e => set('prognosis', e.target.value)}
                    rows={3} placeholder="Pronóstico…"
                    className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none"
                    style={inpS}
                    onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
                    onBlur={e => e.target.style.borderColor = 'var(--vp-border)'} />
                </Field>
              </div>
            </div>
          </Section>

          {/* ── 4. RECETA ── */}
          <Section title="Receta" Icon={Pill}>
            <Field label="Tratamiento indicado">
              <textarea value={form.treatment} onChange={e => set('treatment', e.target.value)}
                rows={2} placeholder="Descripción del tratamiento…"
                className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none mb-4"
                style={inpS}
                onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
                onBlur={e => e.target.style.borderColor = 'var(--vp-border)'} />
            </Field>

            {/* Medicamentos */}
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold uppercase tracking-wide" style={{ color: 'var(--vp-muted)' }}>Medicamentos</p>
              <button type="button" onClick={addMed}
                className="text-xs font-semibold px-3 py-1 rounded-lg cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
                style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}>
                + Añadir Fármaco
              </button>
            </div>

            {meds.length === 0 && (
              <p className="text-xs text-center py-3" style={{ color: 'var(--vp-muted)' }}>Sin medicamentos añadidos</p>
            )}

            {meds.map((med, i) => (
              <div key={i} className="rec-form-row-card">
                {/* Header: Name and Delete button */}
                <div className="rec-form-row-header">
                  <div style={{ flex: 1 }}>
                    <input value={med.name} onChange={e => updateMed(i, 'name', e.target.value)}
                      placeholder="Nombre del medicamento" className={inp} style={inpS} {...f} />
                  </div>
                  <button type="button" onClick={() => removeMed(i)}
                    className="flex items-center justify-center px-3 rounded-xl border cursor-pointer hover:bg-rose-50 transition-colors"
                    style={{ borderColor: '#fecaca', color: '#dc2626', background: '#fee2e2' }}>
                    ✕
                  </button>
                </div>
                {/* Body: Dose, Route, Frecuencia, Duracion */}
                <div className="rec-form-row-body">
                  <Field label="Cantidad / Dosis">
                    <input value={med.dose} onChange={e => updateMed(i, 'dose', e.target.value)}
                      placeholder="Cantidad / Dosis (ej: 2mg)" className={inp} style={inpS} {...f} />
                  </Field>
                  <Field label="Vía de administración">
                    <select value={med.route} onChange={e => updateMed(i, 'route', e.target.value)} className={inp} style={inpS}>
                      {ROUTES.map(r => <option key={r}>{r}</option>)}
                    </select>
                  </Field>
                  <Field label="Frecuencia">
                    <input value={med.frequency} onChange={e => updateMed(i, 'frequency', e.target.value)}
                      placeholder="Frecuencia (ej: cada 12h)" className={inp} style={inpS} {...f} />
                  </Field>
                  <Field label="Duración">
                    <input value={med.duration} onChange={e => updateMed(i, 'duration', e.target.value)}
                      placeholder="Duración (ej: 7 días)" className={inp} style={inpS} {...f} />
                  </Field>
                </div>
              </div>
            ))}
          </Section>

          {/* ── 5. VACUNAS ── */}
          <Section title="Vacunación / Desparasitación" Icon={Syringe}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs" style={{ color: 'var(--vp-muted)' }}>Registra las vacunas o desparasitaciones administradas hoy</p>
              <button type="button" onClick={addVaccine}
                className="text-xs font-semibold px-3 py-1 rounded-lg flex-shrink-0 cursor-pointer hover:opacity-90 active:scale-[0.98] transition-all"
                style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}>
                + Añadir Vacuna
              </button>
            </div>

            {vaccines.length === 0 && (
              <p className="text-xs text-center py-3" style={{ color: 'var(--vp-muted)' }}>Ninguna vacuna en esta consulta</p>
            )}

            {vaccines.map((v, i) => (
              <div key={i} className="rec-form-row-card">
                {/* Header: Name and Delete button */}
                <div className="rec-form-row-header">
                  <div style={{ flex: 1 }}>
                    <input list={`vaccines-list-${i}`} value={v.name} onChange={e => updateVaccine(i, 'name', e.target.value)}
                      placeholder="Nombre vacuna / producto" className={inp} style={inpS} {...f} />
                    <datalist id={`vaccines-list-${i}`}>
                      {selectedPet?.species && (VACCINE_SUGGESTIONS[selectedPet.species.toLowerCase()] || []).map(name => (
                        <option key={name} value={name} />
                      ))}
                    </datalist>
                  </div>
                  <button type="button" onClick={() => removeVaccine(i)}
                    className="flex items-center justify-center px-3 rounded-xl border cursor-pointer hover:bg-rose-50 transition-colors"
                    style={{ borderColor: '#fecaca', color: '#dc2626', background: '#fee2e2' }}>
                    ✕
                  </button>
                </div>
                {/* Body: Lot, Expiration Date, Dose Type, Next Date */}
                <div className="rec-form-row-body">
                  <Field label="Lote">
                    <input value={v.lot} onChange={e => updateVaccine(i, 'lot', e.target.value)}
                      placeholder="Lote de la dosis" className={inp} style={inpS} {...f} />
                  </Field>
                  <Field label="Fecha de vencimiento">
                    <input type="date" value={v.expiration_date || ''} onChange={e => updateVaccine(i, 'expiration_date', e.target.value)}
                      className={inp} style={inpS} {...f} />
                  </Field>
                  <Field label="Tipo de dosis / Refuerzo">
                    <select value={v.dose_type || ''} onChange={e => updateVaccine(i, 'dose_type', e.target.value)} className={inp} style={inpS}>
                      <option value="">Seleccionar...</option>
                      {DOSE_TYPES.map(dt => <option key={dt.value} value={dt.value}>{dt.label}</option>)}
                    </select>
                  </Field>
                  <Field label="Próxima dosis (opcional)">
                    <input type="date" value={v.next_date} onChange={e => updateVaccine(i, 'next_date', e.target.value)}
                      className={inp} style={inpS} {...f} />
                  </Field>
                </div>
              </div>
            ))}
          </Section>

          {/* ── 6. NOTAS ── */}
          <Section title="Notas y observaciones" Icon={StickyNote}>
            <textarea value={form.notes} onChange={e => set('notes', e.target.value)}
              rows={3} placeholder="Observaciones adicionales, instrucciones para el tutor…"
              className="w-full px-3 py-2.5 rounded-xl border text-sm outline-none transition resize-none"
              style={inpS}
              onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
              onBlur={e => e.target.style.borderColor = 'var(--vp-border)'} />
          </Section>

          {/* ── GUARDAR ── */}
          <div className="flex flex-col sm:flex-row gap-3 pb-8">
            <Link href={form.pet_id ? `/vet/pets/${form.pet_id}` : '/vet/pets'}
              className="flex-1 py-3 text-sm font-semibold rounded-xl border text-center no-underline transition active:scale-[0.98]"
              style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}>
              Cancelar
            </Link>
            <button
              type="button"
              onClick={() => handleSaveClick(false)}
              disabled={loading}
              className="flex-1 py-3 text-sm font-semibold rounded-xl border text-center cursor-pointer transition active:scale-[0.98]"
              style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', background: '#fff' }}
            >
              Guardar Borrador
            </button>
            <button
              type="button"
              onClick={() => handleSaveClick(true)}
              disabled={loading}
              className="btn-vp flex-2 py-3 text-sm font-semibold cursor-pointer transition active:scale-[0.98]"
            >
              {loading ? 'Guardando…' : '✓ Guardar y Publicar'}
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
          />
        )}
      </form>
  )
}

function ScheduleWarningModal({
  date, time, schedules, onCancel, onConfirm, loading,
}: {
  date: string; time: string; schedules: ClinicSchedule[]
  onCancel: () => void; onConfirm: () => void; loading: boolean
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
      }}>
      <div
        onClick={e => e.stopPropagation()}
        style={{
          background: 'var(--vp-white)', borderRadius: 'var(--vp-r-lg)',
          width: '100%', maxWidth: 440,
          boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
          overflow: 'hidden',
        }}>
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
              Consulta fuera de horario
            </h3>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '4px 0 0' }}>
              Estás registrando una consulta el <strong style={{ color: 'var(--vp-ink)' }}>{dateLabel}</strong> a las <strong style={{ color: 'var(--vp-ink)' }}>{time}</strong>, que cae fuera del horario configurado para tu clínica.
            </p>
          </div>
        </div>

        <div style={{ padding: '0 24px 16px' }}>
          <div style={{
            background: 'var(--vp-bg)', borderRadius: 'var(--vp-r-sm)',
            padding: '12px 14px',
          }}>
            <p style={{ font: 'var(--vp-text-label)', color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 6px' }}>
              Horario para {dayName}
            </p>
            {daySchedules.length === 0 ? (
              <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-ink)', margin: 0 }}>
                La clínica no opera este día.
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

        <div style={{
          padding: '14px 24px 18px',
          borderTop: '0.5px solid var(--vp-border)',
          display: 'flex', gap: 10, justifyContent: 'flex-end',
        }}>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            style={{
              padding: '9px 18px', borderRadius: 'var(--vp-r-sm)',
              border: '1px solid var(--vp-border)',
              background: 'var(--vp-white)', color: 'var(--vp-ink)',
              font: 'var(--vp-text-sm)', fontWeight: 500, cursor: 'pointer',
            }}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="btn-vp"
            style={{ padding: '9px 18px', fontSize: 13.5 }}>
            {loading ? 'Guardando…' : 'Guardar de todos modos'}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function NewRecordPage() {
  return <Suspense><NewRecordForm /></Suspense>
}
