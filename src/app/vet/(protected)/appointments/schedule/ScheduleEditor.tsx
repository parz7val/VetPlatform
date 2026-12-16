'use client'

import { useState, useRef } from 'react'
import { upsertScheduleBlockAction, toggleScheduleActiveAction, deleteScheduleBlockAction } from '@/app/actions/schedules'
import { Plus, CheckCircle2, Layers, AlertTriangle, EyeOff } from 'lucide-react'
import { validateScheduleBlock, type MedicalServiceInfo } from './schedule-logic'
import type { Schedule, MedicalServiceSimple, ScheduleFormState } from './components/ScheduleConstants'
import { ScheduleBlockForm } from './components/ScheduleBlockForm'
import { ScheduleDaysList } from './components/ScheduleDaysList'

export default function ScheduleEditor({
  schedules: initial,
  services,
  vetProfileId
}: {
  schedules: Schedule[]
  services: MedicalServiceSimple[]
  vetProfileId: string
}) {
  const [schedules, setSchedules] = useState(initial)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ScheduleFormState>({
    day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_duration: 15, buffer_minutes: 0
  })
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const formRef = useRef<HTMLDivElement>(null)

  const domainServices: MedicalServiceInfo[] = services.map(s => ({
    id: s.id,
    name: s.name,
    duration_minutes: s.duration_minutes ?? 30,
    rest_minutes: s.rest_minutes ?? 0,
    is_emergency: !!s.is_emergency,
  }))

  const startNewBlock = () => {
    setEditingId(null)
    setForm({ day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_duration: 15, buffer_minutes: 0 })
    setSelectedServiceIds([])
    setError('')
    setAdding(true)
  }

  const startEditing = (s: Schedule) => {
    setEditingId(s.id)
    setForm({
      day_of_week: s.day_of_week,
      start_time: s.start_time.slice(0, 5),
      end_time: s.end_time.slice(0, 5),
      slot_duration: s.slot_duration ?? 15,
      buffer_minutes: s.buffer_minutes ?? 0,
    })
    setSelectedServiceIds(s.allowed_service_ids ?? [])
    setError('')
    setAdding(true)
    setTimeout(() => { formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, 50)
  }

  const cancelForm = () => {
    setAdding(false)
    setEditingId(null)
    setError('')
    setSelectedServiceIds([])
  }

  const save = async () => {
    const allowedIds = selectedServiceIds.length > 0 ? selectedServiceIds : null
    const val = validateScheduleBlock(form, allowedIds, schedules, domainServices, editingId)
    if (!val.isValid) {
      setError(val.error || 'Error de validación de jornada.')
      return
    }

    setSaving(true)
    setError('')
    const res = await upsertScheduleBlockAction(
      {
        day_of_week: form.day_of_week,
        start_time: form.start_time,
        end_time: form.end_time,
        slot_duration: form.slot_duration,
        buffer_minutes: form.buffer_minutes,
        allowed_service_ids: allowedIds,
      },
      vetProfileId,
      editingId ?? undefined
    )

    if (!res.success) {
      setError(res.error)
      setSaving(false)
      return
    }

    const data = res.data
    const sortBlocks = (list: Schedule[]) =>
      list.sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time))

    setSchedules(prev =>
      editingId ? sortBlocks(prev.map(item => (item.id === editingId ? data : item))) : sortBlocks([...prev, data])
    )
    setAdding(false)
    setEditingId(null)
    setSelectedServiceIds([])
    setSaving(false)
  }

  const toggleActive = async (id: string) => {
    const res = await toggleScheduleActiveAction(id)
    if (res.success) {
      setSchedules(prev => prev.map(s => (s.id === id ? { ...s, is_active: res.isActive } : s)))
    }
  }

  const deleteSchedule = async (id: string) => {
    if (!confirm('¿Deseas eliminar este bloque de disponibilidad horaria?')) return
    const res = await deleteScheduleBlockAction(id)
    if (res.success) {
      setSchedules(prev => prev.filter(s => s.id !== id))
      if (editingId === id) cancelForm()
    }
  }

  const handleServiceToggle = (serviceId: string) => {
    setSelectedServiceIds(prev => {
      let next: string[]
      if (prev.length === 0) next = services.map(s => s.id).filter(id => id !== serviceId)
      else if (prev.includes(serviceId)) next = prev.filter(id => id !== serviceId)
      else next = [...prev, serviceId]
      if (services.length > 0 && next.length === services.length) return []
      return next
    })
  }

  const isAllSelected =
    selectedServiceIds.length === 0 || (services.length > 0 && selectedServiceIds.length === services.length)
  const activeSchedules = schedules.filter(s => s.is_active)
  const hasUnrestrictedBlock = activeSchedules.some(s => !s.allowed_service_ids || s.allowed_service_ids.length === 0)
  const globallyOmittedServices = hasUnrestrictedBlock
    ? []
    : services.filter(service => {
        if (activeSchedules.length === 0) return true
        return !activeSchedules.some(s => s.allowed_service_ids?.includes(service.id))
      })

  return (
    <div className="space-y-6">
      {services.length > 0 && globallyOmittedServices.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 sm:p-6 shadow-xs space-y-3 animate-in fade-in">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold shrink-0">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="font-extrabold text-sm sm:text-base text-amber-900 font-[family-name:var(--vp-font-display)]">
                  {globallyOmittedServices.length} servicio(s) sin disponibilidad en tu agenda global
                </h4>
                <p className="text-xs text-amber-700 leading-relaxed mt-0.5">
                  Estos servicios de tu catálogo no han sido asignados a ninguna jornada. Los tutores no podrán agendarlos hasta que los incluyas en algún bloque horario.
                </p>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 pt-1 sm:pl-12">
            {globallyOmittedServices.map(srv => (
              <span key={srv.id} className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-900 bg-white px-3 py-1.5 rounded-xl border border-amber-300 shadow-2xs">
                <EyeOff size={13} className="text-amber-600" />
                <span>{srv.name}</span>
                <span className="text-[10px] text-amber-700 font-mono">({srv.duration_minutes ?? 30} min)</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {services.length > 0 && activeSchedules.length > 0 && globallyOmittedServices.length === 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 px-5 flex items-center justify-between text-xs text-emerald-800 font-medium shadow-2xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <span>Todos tus servicios activos ({services.length}) están cubiertos en tu agenda.</span>
          </div>
        </div>
      )}

      {!adding && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-[var(--vp-border)] shadow-xs">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-[var(--vp-ink)] flex items-center gap-2">
              <Layers size={18} className="text-[var(--vp-coral)]" />
              <span>Bloques de Jornada Activos</span>
            </h3>
            <p className="text-xs text-[var(--vp-muted)] mt-0.5">
              {schedules.length === 0
                ? 'No tienes jornadas configuradas aún.'
                : `${schedules.length} bloque${schedules.length > 1 ? 's' : ''} de disponibilidad configurado${schedules.length > 1 ? 's' : ''}.`}
            </p>
          </div>
          <button
            onClick={startNewBlock}
            className="btn-vp px-5 py-3 text-xs sm:text-sm inline-flex items-center gap-2 font-bold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer shrink-0"
          >
            <Plus size={16} />
            <span>Añadir Bloque</span>
          </button>
        </div>
      )}

      {adding && (
        <ScheduleBlockForm
          formRef={formRef}
          editingId={editingId}
          form={form}
          setForm={setForm}
          services={services}
          domainServices={domainServices}
          schedules={schedules}
          selectedServiceIds={selectedServiceIds}
          setSelectedServiceIds={setSelectedServiceIds}
          isAllSelected={isAllSelected}
          onServiceToggle={handleServiceToggle}
          error={error}
          saving={saving}
          onCancel={cancelForm}
          onSave={save}
        />
      )}

      <ScheduleDaysList
        schedules={schedules}
        services={services}
        domainServices={domainServices}
        adding={adding}
        editingId={editingId}
        onEdit={startEditing}
        onToggleActive={toggleActive}
        onDelete={deleteSchedule}
        onStartNewBlock={startNewBlock}
      />
    </div>
  )
}
