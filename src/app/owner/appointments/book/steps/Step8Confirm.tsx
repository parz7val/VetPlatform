import React from 'react'
import { Calendar, MapPin, Video, Loader2, RefreshCw, CheckCircle } from 'lucide-react'
import type { MedicalService } from '../booking-logic'
import type { VetProfile } from '../hooks/useVetData'
import type { PetOption } from '@/types/appointment-flow'
import { formatCurrency } from '@/lib/utils/currency'
import { ConsultationReasonInput } from './ConsultationReasonInput'

export interface Step8ConfirmProps {
  selectedPet: PetOption | undefined
  vetProfile: VetProfile | null
  appointmentType: 'programada' | 'inmediata'
  modality: 'presencial' | 'videollamada' | null
  selectedDate: string | null
  selectedTime: string | null
  selectedServices: MedicalService[]
  reason: string
  isPending: boolean
  initialReschedule?: string | null
  onReasonChange: (reason: string) => void
  onConfirmBooking: () => void
}

const getVetPrefix = (gender?: string | null): string => {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

const getVetNoun = (gender?: string | null): string => {
  if (gender === 'female') return 'Veterinaria'
  return 'Veterinario'
}

export function Step8Confirm({
  selectedPet,
  vetProfile,
  appointmentType,
  modality,
  selectedDate,
  selectedTime,
  selectedServices,
  reason,
  isPending,
  initialReschedule,
  onReasonChange,
  onConfirmBooking,
}: Step8ConfirmProps) {
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0)
  const totalPrice = selectedServices.reduce((sum, s) => sum + Number(s.price), 0)

  return (
    <div className="space-y-5 animate-in fade-in">
      <div>
        <h2 className="text-sm font-bold text-slate-800">
          {initialReschedule ? 'Confirmar Reprogramación' : 'Revisión y Motivo de Consulta'}
        </h2>
        <p className="text-xs text-slate-500 mt-0.5">
          {initialReschedule
            ? 'Revisa el nuevo horario para actualizar tu cita existente.'
            : 'Revisa todos los datos de tu reserva e indica el motivo de la atención.'}
        </p>
      </div>

      <div className="bg-slate-50 rounded-2xl p-5 border border-slate-100 space-y-4 text-xs">
        <div className="grid grid-cols-2 gap-4 pb-3 border-b border-slate-200/60">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Mascota</span>
            <span className="font-bold text-slate-800 mt-0.5 block">{selectedPet?.name || 'No seleccionada'}</span>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
              {vetProfile ? getVetNoun(vetProfile.gender) : 'Veterinario'}
            </span>
            <span className="font-bold text-slate-800 mt-0.5 block">
              {getVetPrefix(vetProfile?.gender)} {vetProfile?.full_name || 'No seleccionado'}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 pb-3 border-b border-slate-200/60">
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Tipo y Modalidad</span>
            <div className="flex items-center gap-1.5 mt-0.5 font-semibold text-slate-700">
              {modality === 'videollamada' ? <Video size={13} className="text-emerald-600" /> : <MapPin size={13} className="text-sky-600" />}
              <span>{appointmentType === 'inmediata' ? 'Inmediata' : 'Programada'} ({modality === 'videollamada' ? 'Videollamada' : 'Presencial'})</span>
            </div>
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Fecha y Hora</span>
            <div className="flex items-center gap-1.5 mt-0.5 font-semibold text-slate-700">
              <Calendar size={13} className="text-vp-coral" />
              <span>{selectedDate} a las {selectedTime}</span>
            </div>
          </div>
        </div>

        <div>
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block mb-1">Servicios Médicos</span>
          <div className="space-y-1">
            {selectedServices.map(srv => (
              <div key={srv.id} className="flex justify-between items-center text-slate-700">
                <span className="font-medium">{srv.name} ({srv.duration_minutes} min)</span>
                <span className="font-bold">{formatCurrency(srv.price)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 border-t border-slate-200/60 flex justify-between items-center text-slate-800 font-extrabold">
          <span>Duración Total: {totalDuration} min</span>
          <span className="text-vp-coral text-sm">Total: {formatCurrency(totalPrice)}</span>
        </div>
      </div>

      <ConsultationReasonInput
        value={reason}
        onChange={onReasonChange}
        disabled={isPending}
        petName={selectedPet?.name}
      />

      <button
        type="button"
        disabled={isPending || !reason.trim()}
        onClick={onConfirmBooking}
        className={`w-full py-3.5 rounded-2xl text-xs font-bold text-white transition-all flex items-center justify-center gap-2 cursor-pointer ${
          isPending || !reason.trim()
            ? 'bg-slate-300 cursor-not-allowed'
            : 'bg-vp-coral hover:opacity-90 active:scale-[0.99] shadow-sm'
        }`}
      >
        {isPending ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            <span>{initialReschedule ? 'Reprogramando Cita...' : 'Preparando pago de consulta...'}</span>
          </>
        ) : initialReschedule ? (
          <>
            <RefreshCw size={16} />
            <span>Confirmar y Actualizar Cita</span>
          </>
        ) : (
          <>
            <CheckCircle size={16} />
            <span>Confirmar Cita y Pagar ({formatCurrency(totalPrice)})</span>
          </>
        )}
      </button>
    </div>
  )
}
