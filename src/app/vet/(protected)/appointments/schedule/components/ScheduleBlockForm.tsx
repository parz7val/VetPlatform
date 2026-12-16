'use client'

import React from 'react'
import {
  Calendar, Clock, CheckCircle2, Sparkles, AlertCircle, Sun, Moon,
  Stethoscope, Check, Pencil, Home, Building2
} from 'lucide-react'
import {
  formatBlockDurationText,
  validateScheduleBlock,
  type MedicalServiceInfo
} from '../schedule-logic'
import {
  DAYS,
  type Schedule,
  type MedicalServiceSimple,
  type ScheduleFormState
} from './ScheduleConstants'

interface ScheduleBlockFormProps {
  formRef: React.RefObject<HTMLDivElement | null>
  editingId: string | null
  form: ScheduleFormState
  setForm: React.Dispatch<React.SetStateAction<ScheduleFormState>>
  services: MedicalServiceSimple[]
  domainServices: MedicalServiceInfo[]
  schedules: Schedule[]
  selectedServiceIds: string[]
  setSelectedServiceIds: React.Dispatch<React.SetStateAction<string[]>>
  isAllSelected: boolean
  onServiceToggle: (serviceId: string) => void
  error: string
  saving: boolean
  onCancel: () => void
  onSave: () => void
}

export function ScheduleBlockForm({
  formRef,
  editingId,
  form,
  setForm,
  services,
  domainServices,
  schedules,
  selectedServiceIds,
  setSelectedServiceIds,
  isAllSelected,
  onServiceToggle,
  error,
  saving,
  onCancel,
  onSave,
}: ScheduleBlockFormProps) {
  const allowedIds = isAllSelected ? null : selectedServiceIds
  const val = validateScheduleBlock(form, allowedIds, schedules, domainServices, editingId)
  const blockText = formatBlockDurationText(form.start_time, form.end_time)

  return (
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
          onClick={onCancel}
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
            <span className="text-xs font-bold text-[var(--vp-coral-dark)] bg-[var(--vp-coral-soft)] px-3 py-1 rounded-full border border-[var(--vp-coral-mid)]">
              {isAllSelected ? 'Sin restricción (Todos)' : `${selectedServiceIds.length} de ${services.length} seleccionado(s)`}
            </span>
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
                      onClick={() => onServiceToggle(service.id)}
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
                          <p className="text-xs font-bold leading-snug break-words">{service.name}</p>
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
                          isHome ? 'bg-amber-50 text-amber-700 border border-amber-200/60' : 'bg-emerald-50 text-emerald-700 border border-emerald-200/60'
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

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-600 flex items-center gap-2">
            <AlertCircle size={15} />
            <span>{error}</span>
          </div>
        )}
      </div>

      <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--vp-border)]">
        <button
          onClick={onCancel}
          className="px-5 py-2.5 text-xs font-bold rounded-xl border border-[var(--vp-border-md)] text-[var(--vp-muted)] hover:bg-[var(--vp-bg)] hover:text-[var(--vp-ink)] transition-colors cursor-pointer"
        >
          Cancelar
        </button>
        <button
          onClick={onSave}
          disabled={saving}
          className="btn-vp px-6 py-2.5 text-xs font-bold shadow-sm hover:scale-[1.02] active:scale-[0.98] transition-all cursor-pointer"
        >
          {saving ? 'Guardando...' : editingId ? 'Guardar Cambios' : 'Añadir Bloque'}
        </button>
      </div>
    </div>
  )
}
