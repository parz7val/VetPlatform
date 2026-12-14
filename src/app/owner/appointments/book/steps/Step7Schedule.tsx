import React, { useState } from 'react'
import { ChevronLeft, ChevronRight, AlertCircle, Loader2 } from 'lucide-react'
import { getFilteredSlots, type Slot, type ClinicSchedule, type MedicalService } from '../booking-logic'
import type { VetProfile } from '../hooks/useVetData'

interface Step7ScheduleProps {
  vetProfile: VetProfile | null
  vetSchedules: ClinicSchedule[]
  selectedDate: string | null
  selectedTime: string | null
  slots: Slot[]
  loadingSlots: boolean
  totalDuration: number
  selectedServices: MedicalService[]
  onSelectDate: (date: string) => void
  onSelectTime: (time: string) => void
}

const DAY_LABELS_SHORT = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá']
const DAY_LABELS_FULL  = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre']

const getMondayOf = (d: Date): Date => {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  date.setHours(0, 0, 0, 0)
  return date
}

export function Step7Schedule({
  vetProfile,
  vetSchedules,
  selectedDate,
  selectedTime,
  slots,
  loadingSlots,
  totalDuration,
  selectedServices,
  onSelectDate,
  onSelectTime,
}: Step7ScheduleProps) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const maxDate = new Date(today)
  maxDate.setMonth(maxDate.getMonth() + 1)

  const [visibleWeekStart, setVisibleWeekStart] = useState<Date>(() => {
    return getMondayOf(selectedDate ? new Date(selectedDate + 'T00:00:00') : today)
  })

  const baseMonday = getMondayOf(today)

  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(visibleWeekStart)
    d.setDate(visibleWeekStart.getDate() + i)
    return d
  })

  const isSameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

  const isPast = (d: Date) => d < today
  const isBeyondMax = (d: Date) => d > maxDate
  const isDisabled = (d: Date) => isPast(d) || isBeyondMax(d)

  const isVetAvailable = (d: Date) => {
    const dow = d.getDay()
    return vetSchedules.some(s => {
      if (s.day_of_week !== dow) return false
      if (!s.allowed_service_ids || s.allowed_service_ids.length === 0) return true
      if (selectedServices.length === 0) return true
      return selectedServices.every(srv => s.allowed_service_ids?.includes(srv.id))
    })
  }

  const prevWeekStart = new Date(visibleWeekStart)
  prevWeekStart.setDate(visibleWeekStart.getDate() - 7)
  const nextWeekStart = new Date(visibleWeekStart)
  nextWeekStart.setDate(visibleWeekStart.getDate() + 7)

  const canGoPrev = prevWeekStart >= baseMonday
  const canGoNext = nextWeekStart <= maxDate

  const handleWeekNav = (dir: 'prev' | 'next') => {
    if (dir === 'prev' && canGoPrev) {
      setVisibleWeekStart(prevWeekStart)
    } else if (dir === 'next' && canGoNext) {
      setVisibleWeekStart(nextWeekStart)
    }
  }

  const handleDayClick = (d: Date) => {
    if (isDisabled(d)) return
    const yyyy = d.getFullYear()
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    onSelectDate(`${yyyy}-${mm}-${dd}`)
  }

  const monthLabel = MONTHS_ES[visibleWeekStart.getMonth()] + ' ' + visibleWeekStart.getFullYear()
  const filteredSlots = getFilteredSlots(slots, totalDuration, vetSchedules, selectedDate, selectedServices)

  return (
    <div className="space-y-4 animate-in fade-in">
      <div>
        <h2 className="text-sm font-bold text-slate-800">Fecha y Hora</h2>
        <p className="text-xs text-slate-500 mt-0.5">Elige cuándo asistirás a la cita con {vetProfile?.full_name}.</p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-100">
          <button
            type="button"
            onClick={() => handleWeekNav('prev')}
            disabled={!canGoPrev}
            className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
              canGoPrev
                ? 'hover:bg-white border border-slate-200 text-slate-600 cursor-pointer'
                : 'opacity-30 cursor-not-allowed text-slate-300'
            }`}
          >
            <ChevronLeft size={15} />
          </button>
          <span className="text-xs font-bold text-slate-700 tracking-wide">{monthLabel}</span>
          <button
            type="button"
            onClick={() => handleWeekNav('next')}
            disabled={!canGoNext}
            className={`w-8 h-8 flex items-center justify-center rounded-lg transition-colors ${
              canGoNext
                ? 'hover:bg-white border border-slate-200 text-slate-600 cursor-pointer'
                : 'opacity-30 cursor-not-allowed text-slate-300'
            }`}
          >
            <ChevronRight size={15} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-0 p-3">
          {DAY_LABELS_SHORT.map(l => (
            <div key={l} className="text-center text-[10px] font-bold text-slate-400 pb-2">{l}</div>
          ))}

          {weekDays.map((d, i) => {
            const available = !isDisabled(d) && isVetAvailable(d)
            const past = isPast(d)
            const beyond = isBeyondMax(d)
            const isSelected = selectedDate ? isSameDay(d, new Date(selectedDate + 'T00:00:00')) : false
            const isToday = isSameDay(d, today)

            return (
              <button
                key={i}
                type="button"
                disabled={isDisabled(d)}
                onClick={() => handleDayClick(d)}
                className={`relative flex flex-col items-center justify-center rounded-xl py-2.5 mx-0.5 transition-all text-center
                  ${isSelected
                    ? 'bg-vp-coral text-white shadow-sm'
                    : available
                    ? 'hover:bg-emerald-50 cursor-pointer text-slate-800'
                    : past || beyond
                    ? 'opacity-30 cursor-not-allowed text-slate-400'
                    : 'text-slate-400 opacity-50 cursor-not-allowed'
                  }`}
              >
                <span className={`text-sm font-bold leading-none ${isSelected ? 'text-white' : isToday ? 'text-vp-coral' : ''}`}>
                  {d.getDate()}
                </span>
                {isToday && !isSelected && (
                  <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-vp-coral" />
                )}
                {available && !isSelected && (
                  <span className="mt-1 w-4 h-0.5 rounded-full bg-emerald-400 opacity-70" />
                )}
                {!available && !isDisabled(d) && !isSelected && (
                  <span className="text-[8px] text-slate-300 mt-0.5">–</span>
                )}
              </button>
            )
          })}
        </div>

        <div className="px-4 pb-3 flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded-full bg-emerald-400 inline-block" />
            <span className="text-[10px] text-slate-400">Con disponibilidad</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-vp-coral inline-block" />
            <span className="text-[10px] text-slate-400">Seleccionado</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border border-slate-300 inline-block opacity-40" />
            <span className="text-[10px] text-slate-400">No disponible</span>
          </div>
        </div>
      </div>

      {vetSchedules.length === 0 && (
        <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-700 font-semibold flex items-center gap-2">
          <AlertCircle size={14} className="shrink-0" />
          <span>El veterinario aún no ha publicado su horario de atención. Intenta más tarde o contáctalo directamente.</span>
        </div>
      )}

      {selectedDate && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400">Horarios Disponibles</h2>
            <span className="text-[10px] text-slate-400 font-medium">
              — {DAY_LABELS_FULL[new Date(selectedDate + 'T00:00:00').getDay()]} {new Date(selectedDate + 'T00:00:00').getDate()} de {MONTHS_ES[new Date(selectedDate + 'T00:00:00').getMonth()]}
            </span>
          </div>

          {loadingSlots ? (
            <div className="flex items-center justify-center gap-2 py-6 text-xs text-slate-400">
              <Loader2 size={14} className="animate-spin" />
              Cargando disponibilidad...
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-4 gap-2">
                {filteredSlots.map(slot => (
                  <button
                    key={slot.time}
                    type="button"
                    disabled={!slot.available}
                    onClick={() => onSelectTime(slot.time)}
                    className={`p-2.5 rounded-xl border text-center transition-all ${
                      !slot.available
                        ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed opacity-50 text-xs'
                        : selectedTime === slot.time
                        ? 'border-vp-coral bg-vp-coral text-white font-bold text-xs shadow-sm'
                        : 'border-slate-200 hover:border-vp-coral hover:bg-vp-coral-soft text-slate-700 bg-white cursor-pointer text-xs font-semibold'
                    }`}
                  >
                    {slot.time.substring(0, 5)}
                  </button>
                ))}
              </div>

              {filteredSlots.filter(s => s.available).length === 0 && (
                <div className="rounded-xl bg-slate-50 border border-slate-100 p-4">
                  <p className="text-xs font-semibold text-slate-600">
                    Todos los turnos de este día están ocupados o no caben en la duración acumulada. Prueba con otra fecha.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
