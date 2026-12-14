'use client'

import { useState, useRef, Fragment } from 'react'
import { upsertScheduleBlockAction, toggleScheduleActiveAction, deleteScheduleBlockAction } from '@/app/actions/schedules'
import { Calendar, Clock, Plus, Trash2, CheckCircle2, Sparkles, AlertCircle, Sun, Moon, Layers, Stethoscope, Check, Pencil, Home, Building2, AlertTriangle, EyeOff } from 'lucide-react'

import {
  formatBlockDurationText,
  calculateDayWorkdayMinutes,
  isEmergencyExempt,
  validateScheduleBlock,
  timeToMinutes,
  MedicalServiceInfo
} from './schedule-logic'

const DAYS = [
  { id: 1, name: 'Lunes', short: 'Lun' },
  { id: 2, name: 'Martes', short: 'Mar' },
  { id: 3, name: 'Miércoles', short: 'Mié' },
  { id: 4, name: 'Jueves', short: 'Jue' },
  { id: 5, name: 'Viernes', short: 'Vie' },
  { id: 6, name: 'Sábado', short: 'Sáb' },
  { id: 0, name: 'Domingo', short: 'Dom' },
]

type Schedule = {
  id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_duration: number
  buffer_minutes?: number | null
  is_active: boolean
  allowed_service_ids?: string[] | null
}

type MedicalServiceSimple = {
  id: string
  name: string
  duration_minutes?: number | null
  rest_minutes?: number | null
  is_home_service?: boolean | null
  is_emergency?: boolean | null
  is_active: boolean
}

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
  const [form, setForm] = useState({ day_of_week: 1, start_time: '09:00', end_time: '13:00', slot_duration: 15, buffer_minutes: 0 })
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]) // Arreglo vacío = Todos los servicios
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const formRef = useRef<HTMLDivElement>(null)

  // Map services to domain info
  const domainServices: MedicalServiceInfo[] = services.map(s => ({
    id: s.id,
    name: s.name,
    duration_minutes: s.duration_minutes ?? 30,
    rest_minutes: s.rest_minutes ?? 0,
    is_emergency: !!s.is_emergency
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
    setTimeout(() => {
      formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 50)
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
    if (editingId) {
      setSchedules(prev => prev.map(item => item.id === editingId ? data : item).sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)))
    } else {
      setSchedules(prev => [...prev, data].sort((a, b) => a.day_of_week - b.day_of_week || a.start_time.localeCompare(b.start_time)))
    }

    setAdding(false)
    setEditingId(null)
    setSelectedServiceIds([])
    setSaving(false)
  }

  const toggleActive = async (id: string) => {
    const res = await toggleScheduleActiveAction(id)
    if (res.success) {
      setSchedules(prev => prev.map(s => s.id === id ? { ...s, is_active: res.isActive } : s))
    }
  }

  const deleteSchedule = async (id: string) => {
    if (!confirm('¿Deseas eliminar este bloque de disponibilidad horaria?')) return
    const res = await deleteScheduleBlockAction(id)
    if (res.success) {
      setSchedules(prev => prev.filter(s => s.id !== id))
      if (editingId === id) {
        cancelForm()
      }
    }
  }

  const handleServiceToggle = (serviceId: string) => {
    setSelectedServiceIds(prev => {
      let next: string[]
      if (prev.length === 0) {
        next = services.map(s => s.id).filter(id => id !== serviceId)
      } else if (prev.includes(serviceId)) {
        next = prev.filter(id => id !== serviceId)
      } else {
        next = [...prev, serviceId]
      }
      if (services.length > 0 && next.length === services.length) return []
      return next
    })
  }

  const isAllSelected = selectedServiceIds.length === 0 || (services.length > 0 && selectedServiceIds.length === services.length)

  const activeSchedules = schedules.filter(s => s.is_active)
  const hasUnrestrictedBlock = activeSchedules.some(s => !s.allowed_service_ids || s.allowed_service_ids.length === 0)

  const globallyOmittedServices = hasUnrestrictedBlock
    ? []
    : services.filter(service => {
        if (activeSchedules.length === 0) return true
        const isIncludedInAnyBlock = activeSchedules.some(s => s.allowed_service_ids?.includes(service.id))
        return !isIncludedInAnyBlock
      })

  const byDay: Record<number, Schedule[]> = {}
  schedules.forEach(s => {
    if (!byDay[s.day_of_week]) byDay[s.day_of_week] = []
    byDay[s.day_of_week].push(s)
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
        <div ref={formRef} className="bg-white rounded-3xl border-2 border-[var(--vp-coral)] p-5 sm:p-8 shadow-lg space-y-6 animate-in fade-in zoom-in-95">
          <div className="flex items-center justify-between pb-4 border-b border-[var(--vp-border)]">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)] flex items-center justify-center font-bold">
                {editingId ? <Pencil size={20} /> : <Sparkles size={20} />}
              </div>
              <div>
                <h3 className="font-extrabold text-base sm:text-lg text-[var(--vp-ink)] font-[family-name:var(--vp-font-display)]">
                  {editingId ? 'Editar Bloque Horario' : 'Nuevo Bloque Horario'}
                </h3>
                <p className="text-xs text-[var(--vp-muted)]">
                  {editingId ? 'Modifica el horario y los servicios autorizados para este bloque' : 'Configura la disponibilidad y organiza tus servicios autorizados'}
                </p>
              </div>
            </div>
            <button
              onClick={cancelForm}
              className="text-xs font-bold text-[var(--vp-muted)] hover:text-[var(--vp-ink)] px-3.5 py-2 rounded-xl hover:bg-[var(--vp-surface)] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
          </div>

          <div className="space-y-5">
            <div className="space-y-1.5">
              <label className="text-xs font-bold uppercase tracking-wider text-[var(--vp-ink)] flex items-center gap-1.5">
                <Calendar size={14} className="text-[var(--vp-coral)]" />
                <span>Día de la semana</span>
              </label>
              <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
                {DAYS.map(day => {
                  const isSelected = form.day_of_week === day.id
                  return (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, day_of_week: day.id }))}
                      className={`p-3 rounded-xl border text-xs font-bold transition-all text-center flex items-center justify-center gap-1.5 cursor-pointer ${
                        isSelected
                          ? 'border-[var(--vp-coral)] bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)] shadow-2xs scale-[1.02]'
                          : 'border-[var(--vp-border)] bg-white text-[var(--vp-ink)] hover:bg-[var(--vp-bg)]'
                      }`}
                    >
                      <span>{day.short}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--vp-ink)] flex items-center gap-1.5">
                  <Sun size={14} className="text-amber-500" />
                  <span>Hora de Inicio</span>
                </label>
                <input
                  type="time"
                  value={form.start_time}
                  onChange={e => setForm(f => ({ ...f, start_time: e.target.value }))}
                  className="w-full px-4 py-3 text-sm font-semibold border border-[var(--vp-border-md)] rounded-xl outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)] transition-all bg-white text-[var(--vp-ink)] font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--vp-ink)] flex items-center gap-1.5">
                  <Moon size={14} className="text-indigo-500" />
                  <span>Hora de Fin</span>
                </label>
                <input
                  type="time"
                  value={form.end_time}
                  onChange={e => setForm(f => ({ ...f, end_time: e.target.value }))}
                  className="w-full px-4 py-3 text-sm font-semibold border border-[var(--vp-border-md)] rounded-xl outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)] transition-all bg-white text-[var(--vp-ink)] font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--vp-ink)] flex items-center gap-1.5">
                  <Clock size={14} className="text-emerald-500" />
                  <span>Descanso post-cita</span>
                </label>
                <select
                  value={form.buffer_minutes}
                  onChange={e => setForm(f => ({ ...f, buffer_minutes: Number(e.target.value) }))}
                  className="w-full px-4 py-3 text-sm font-semibold border border-[var(--vp-border-md)] rounded-xl outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)] transition-all bg-white text-[var(--vp-ink)]"
                >
                  <option value={0}>Sin descanso (0 min)</option>
                  <option value={5}>5 minutos</option>
                  <option value={10}>10 minutos</option>
                  <option value={15}>15 minutos</option>
                  <option value={20}>20 minutos</option>
                  <option value={30}>30 minutos (máximo)</option>
                </select>
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[var(--vp-border)]">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-[var(--vp-ink)] flex items-center gap-1.5">
                  <Stethoscope size={15} className="text-[var(--vp-coral)]" />
                  <span>Servicios Autorizados en esta Jornada</span>
                </label>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[var(--vp-coral-dark)] bg-[var(--vp-coral-soft)] px-3 py-1 rounded-full border border-[var(--vp-coral-mid)]">
                    {isAllSelected ? 'Sin restricción (Todos)' : `${selectedServiceIds.length} de ${services.length} seleccionado(s)`}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedServiceIds([])}
                className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                  isAllSelected
                    ? 'border-[var(--vp-coral)] bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)] ring-2 ring-[var(--vp-coral)]/20 shadow-xs'
                    : 'border-[var(--vp-border)] bg-[var(--vp-bg)] text-[var(--vp-ink)] hover:bg-white hover:border-[var(--vp-border-md)]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className={`w-5 h-5 rounded-md flex items-center justify-center border transition-colors ${
                    isAllSelected ? 'bg-[var(--vp-coral)] border-[var(--vp-coral)] text-white' : 'border-slate-300 bg-white'
                  }`}>
                    {isAllSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-extrabold">Todos mis servicios activos (Sin restricción)</p>
                    <p className="text-[11px] text-[var(--vp-muted)]">Cualquier servicio del catálogo podrá reservarse en este bloque horario</p>
                  </div>
                </div>
              </button>

              {services.length > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--vp-muted)]">
                    O selecciona únicamente los servicios específicos:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1">
                    {services.map(service => {
                      const isChecked = isAllSelected || selectedServiceIds.includes(service.id)
                      const isHome = service.is_home_service
                      const duration = service.duration_minutes ?? 30
                      const restMin = service.rest_minutes ?? 0

                      return (
                        <div
                          key={service.id}
                          onClick={() => handleServiceToggle(service.id)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                            isChecked
                              ? 'border-[var(--vp-coral)] bg-gradient-to-br from-rose-50/80 via-white to-white text-[var(--vp-ink)] shadow-xs ring-1 ring-[var(--vp-coral)]'
                              : 'border-[var(--vp-border)] bg-white hover:border-[var(--vp-border-md)] text-[var(--vp-ink)] opacity-85 hover:opacity-100'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 mt-0.5 transition-colors ${
                              isChecked ? 'bg-[var(--vp-coral)] border-[var(--vp-coral)] text-white' : 'border-slate-300 bg-white'
                            }`}>
                              {isChecked && <Check size={14} strokeWidth={3} />}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold leading-snug break-words">
                                {service.name}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between gap-1.5 pt-2 border-t border-slate-100 flex-wrap">
                            <div className="flex items-center gap-1 flex-wrap">
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                                <Clock size={11} className="text-slate-400" />
                                <span>{duration} min</span>
                              </span>
                              {restMin > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded-md">
                                  {restMin}m descanso
                                </span>
                              )}
                            </div>

                            <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md ${
                              isHome
                                ? 'bg-amber-50 text-amber-700 border border-amber-200/60'
                                : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
                            }`}>
                              {isHome ? <Home size={11} /> : <Building2 size={11} />}
                              <span>{isHome ? 'A Domicilio' : 'Presencial'}</span>
                            </span>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {(() => {
              const allowedIds = isAllSelected ? null : selectedServiceIds
              const val = validateScheduleBlock(form, allowedIds, schedules, domainServices, editingId)
              const blockText = formatBlockDurationText(form.start_time, form.end_time)

              return (
                <div className="rounded-2xl p-4 border bg-gradient-to-r from-rose-50/70 via-orange-50/50 to-amber-50/40 border-[var(--vp-coral-mid)] text-[var(--vp-ink)] space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs font-bold text-[var(--vp-coral-dark)] flex-wrap">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={16} />
                      <span>Jornada de {DAYS.find(d => d.id === form.day_of_week)?.name}: {form.start_time} a {form.end_time}</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {val.effectiveRestMin > 0 && (
                        <span className="text-[10.5px] px-2 py-0.5 rounded-full border bg-amber-100 text-amber-800 border-amber-300 font-bold">
                          Descanso efectivo: {val.effectiveRestMin} min
                        </span>
                      )}
                      <span className={`text-[10.5px] px-2.5 py-0.5 rounded-full border font-bold ${
                        val.isExempt
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : val.totalDayHours > 12
                          ? 'bg-red-100 text-red-800 border-red-300 font-extrabold'
                          : 'bg-amber-100 text-amber-800 border-amber-300'
                      }`}>
                        Jornada total día: {val.totalDayHours.toFixed(1)}h {val.isExempt ? '(Urgencias 24/7 Exento)' : '/ 12h máx'}
                      </span>
                    </div>
                  </div>
                  <p className="text-xs text-[var(--vp-muted)] leading-relaxed pl-6">
                    Duración de este bloque: <strong className="text-[var(--vp-ink)]">{blockText}</strong>.
                    {isAllSelected ? (
                      <span> Permitirá reservar <strong className="text-[var(--vp-ink)]">cualquiera</strong> de tus {services.length} servicios activos.</span>
                    ) : (
                      <span> Permitirá reservar únicamente los <strong className="text-[var(--vp-ink)]">{selectedServiceIds.length} servicios específicos</strong> seleccionados.</span>
                    )}
                  </p>
                </div>
              )
            })()}

            {error && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-600 flex items-center gap-2">
                <AlertCircle size={15} />
                <span>{error}</span>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--vp-border)]">
            <button
              onClick={cancelForm}
              className="px-5 py-2.5 text-xs font-bold rounded-xl border border-[var(--vp-border-md)] text-[var(--vp-muted)] hover:bg-[var(--vp-bg)] hover:text-[var(--vp-ink)] transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={save}
              disabled={saving}
              className="btn-vp px-6 py-2.5 text-xs font-bold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
            >
              {saving ? 'Guardando...' : editingId ? 'Guardar Cambios' : 'Añadir Bloque'}
            </button>
          </div>
        </div>
      )}

      {/* ── LISTADO PRO DE DÍAS Y HORARIOS EXISTENTES ── */}
      <div className="space-y-4">
        {[1, 2, 3, 4, 5, 6, 0].map(dayId => {
          const daySchedules = byDay[dayId] ?? []
          if (!daySchedules.length) return null
          const dayObj = DAYS.find(d => d.id === dayId)

          return (
            <div
              key={dayId}
              className="bg-white rounded-3xl border border-[var(--vp-border)] overflow-hidden shadow-xs hover:border-[var(--vp-border-md)] transition-all"
            >
              <div className="px-5 sm:px-6 py-3.5 bg-[var(--vp-bg)] border-b border-[var(--vp-border)] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[var(--vp-coral)]" />
                  <h4 className="font-extrabold text-sm text-[var(--vp-ink)] font-[family-name:var(--vp-font-display)]">
                    {dayObj?.name}
                  </h4>
                </div>
                {(() => {
                  const dayTotalMin = calculateDayWorkdayMinutes(dayId, schedules)
                  const dayHasEmergency = daySchedules.some(b => isEmergencyExempt(b.allowed_service_ids ?? null, domainServices))
                  const hours = (dayTotalMin / 60).toFixed(1)
                  return (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                        dayHasEmergency
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : dayTotalMin > 12 * 60
                          ? 'bg-red-50 text-red-700 border-red-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}>
                        Jornada: {hours}h {dayHasEmergency ? '(Urgencias 24/7 Exento)' : '/ 12h máx'}
                      </span>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--vp-muted)] bg-white px-2.5 py-1 rounded-full border border-[var(--vp-border)]">
                        {daySchedules.length} bloque{daySchedules.length > 1 ? 's' : ''}
                      </span>
                    </div>
                  )
                })()}
              </div>

              <div className="divide-y divide-[var(--vp-border)]">
                {daySchedules.map((s, idx) => {
                  const allowedIds = s.allowed_service_ids ?? []
                  const allowedServiceObjs = allowedIds.length === 0
                    ? []
                    : services.filter(srv => allowedIds.includes(srv.id))
                  const unselectedCount = allowedIds.length === 0 ? 0 : services.length - allowedServiceObjs.length
                  const isCurrentlyEditing = editingId === s.id

                  const prevBlock = idx > 0 ? daySchedules[idx - 1] : null
                  const hasGap = prevBlock && timeToMinutes(s.start_time) > timeToMinutes(prevBlock.end_time)
                  const gapStart = prevBlock ? prevBlock.end_time.slice(0, 5) : ''
                  const gapEnd = s.start_time.slice(0, 5)

                  return (
                    <Fragment key={s.id}>
                      {hasGap && (
                        <div className="px-5 sm:px-6 py-3 bg-amber-50/70 border-y border-amber-200/60 flex items-center justify-between text-xs text-amber-900 font-semibold">
                          <div className="flex items-center gap-2">
                            <Clock size={14} className="text-amber-700" />
                            <span>Pausa / Descanso: <strong>{gapStart}</strong> a <strong>{gapEnd}</strong></span>
                          </div>
                          <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                            {formatBlockDurationText(gapStart, gapEnd)} libre
                          </span>
                        </div>
                      )}
                      <div
                        className={`px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                          isCurrentlyEditing ? 'bg-[var(--vp-coral-soft)]/40 border-l-4 border-l-[var(--vp-coral)]' : 'hover:bg-[var(--vp-surface)]/50'
                        }`}
                      >
                      <div className="flex items-start sm:items-center gap-3.5 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-2xl bg-[var(--vp-brand-soft)] text-[var(--vp-coral-dark)] flex items-center justify-center shrink-0 font-bold mt-0.5 sm:mt-0">
                          <Clock size={18} />
                        </div>
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm sm:text-base font-extrabold text-[var(--vp-ink)] tracking-tight">
                              {s.start_time.slice(0, 5)} <span className="text-[var(--vp-muted)] font-normal">a</span> {s.end_time.slice(0, 5)}
                            </p>
                            {s.buffer_minutes && s.buffer_minutes > 0 ? (
                              <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                                {s.buffer_minutes} min descanso
                              </span>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap gap-1.5 items-center">
                            {allowedServiceObjs.length === 0 ? (
                              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-full">
                                Todos los servicios permitidos
                              </span>
                            ) : (
                              <>
                                {allowedServiceObjs.map(srv => (
                                  <span
                                    key={srv.id}
                                    className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[var(--vp-coral-dark)] bg-[var(--vp-coral-soft)] px-2.5 py-1 rounded-lg border border-[var(--vp-coral-mid)]"
                                  >
                                    <span>{srv.name}</span>
                                    <span className="opacity-60 font-mono">({srv.duration_minutes ?? 30} min · {srv.is_home_service ? 'Domicilio' : 'Presencial'})</span>
                                  </span>
                                ))}
                                {unselectedCount > 0 && (
                                  <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                                    +{unselectedCount} excluidos
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                        {/* Edit Button */}
                        <button
                          type="button"
                          onClick={() => startEditing(s)}
                          className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[var(--vp-ink)] transition-colors cursor-pointer"
                          title="Editar bloque"
                        >
                          <Pencil size={16} />
                        </button>

                        {/* Toggle Active Switch */}
                        <button
                          type="button"
                          onClick={() => toggleActive(s.id)}
                          className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${
                            s.is_active ? 'bg-[var(--vp-coral)]' : 'bg-slate-300'
                          }`}
                          title={s.is_active ? 'Desactivar bloque' : 'Activar bloque'}
                        >
                          <span
                            className={`absolute top-1 left-1 bg-white w-4 h-4 rounded-full transition-transform shadow-xs ${
                              s.is_active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>

                        {/* Delete Button */}
                        <button
                          type="button"
                          onClick={() => deleteSchedule(s.id)}
                          className="p-2 rounded-xl text-red-500 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                          title="Eliminar bloque"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      </div>
                    </Fragment>
                  )
                })}
              </div>
            </div>
          )
        })}
      </div>

      {/* ── ESTADO VACÍO PRO ── */}
      {schedules.length === 0 && !adding && (
        <div className="bg-white rounded-3xl border border-[var(--vp-border)] p-8 sm:p-12 text-center shadow-xs space-y-4">
          <div className="w-16 h-16 rounded-3xl bg-[var(--vp-brand-soft)] text-[var(--vp-coral-dark)] flex items-center justify-center mx-auto shadow-inner">
            <Calendar size={32} strokeWidth={1.5} />
          </div>
          <div className="space-y-1 max-w-sm mx-auto">
            <h3 className="text-base font-extrabold text-[var(--vp-ink)] font-[family-name:var(--vp-font-display)]">
              Sin Horario Configurado
            </h3>
            <p className="text-xs text-[var(--vp-muted)] leading-relaxed">
              Añade tus primeros bloques de disponibilidad para organizar qué servicios atenderás en cada jornada.
            </p>
          </div>
          <button
            onClick={startNewBlock}
            className="btn-vp px-6 py-3 text-xs sm:text-sm inline-flex items-center gap-2 font-bold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
          >
            <Plus size={16} />
            <span>Configurar Primer Bloque</span>
          </button>
        </div>
      )}
    </div>
  )
}
