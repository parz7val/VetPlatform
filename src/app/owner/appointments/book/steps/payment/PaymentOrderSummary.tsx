'use client'

import React from 'react'
import { Calendar, Clock, Info } from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'

export interface PaymentOrderSummaryProps {
  selectedPet?: {
    name?: string | null
    species?: string | null
    photo_url?: string | null
  } | null
  tutorProfile?: {
    full_name?: string | null
    avatar_url?: string | null
  } | null
  vetProfile?: {
    full_name?: string | null
    gender?: string | null
  } | null
  selectedDate?: string | null
  selectedTime?: string | null
  selectedServices: Array<{
    id: string
    name: string
    price: number | string
    duration_minutes?: number
  }>
  totalPrice: number
  cancellationText?: string
}

const getVetPrefix = (gender?: string | null): string => {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

export function PaymentOrderSummary({
  selectedPet,
  tutorProfile,
  vetProfile,
  selectedDate,
  selectedTime,
  selectedServices,
  totalPrice,
  cancellationText,
}: PaymentOrderSummaryProps) {
  return (
    <div className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm space-y-4">
      {/* Header resumen con Mascota, Tutor y Vet */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative shrink-0">
            <div className="w-12 h-12 rounded-2xl bg-vp-brand-soft border border-slate-100 flex items-center justify-center text-vp-coral font-bold text-sm shadow-inner overflow-hidden">
              {selectedPet?.photo_url ? (
                <img
                  src={selectedPet.photo_url}
                  alt={selectedPet.name || 'Mascota'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-base font-bold text-vp-coral">
                  {selectedPet?.name ? selectedPet.name[0].toUpperCase() : '🐾'}
                </span>
              )}
            </div>
            {tutorProfile && (
              <div
                className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border-2 border-white shadow-xs overflow-hidden bg-slate-100 flex items-center justify-center text-[8px] font-bold text-slate-700 ring-1 ring-slate-200/60"
                title={`Tutor: ${tutorProfile.full_name || 'Tutor'}`}
              >
                {tutorProfile.avatar_url ? (
                  <img
                    src={tutorProfile.avatar_url}
                    alt={tutorProfile.full_name || 'Tutor'}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  tutorProfile.full_name ? tutorProfile.full_name[0].toUpperCase() : 'T'
                )}
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-extrabold text-slate-900 truncate">
                {selectedPet?.name ?? 'Mascota'}
              </h3>
              {selectedPet?.species && (
                <span className="text-[10px] px-2 py-0.5 bg-slate-100 text-slate-600 font-bold rounded-md capitalize">
                  {selectedPet.species}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
              Atendido por:{' '}
              <strong className="text-slate-700">
                {getVetPrefix(vetProfile?.gender)} {vetProfile?.full_name ?? 'Veterinario'}
              </strong>
            </p>
          </div>
        </div>
      </div>

      {/* Fecha y Hora */}
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
          <Calendar size={16} className="text-vp-coral shrink-0" />
          <div className="min-w-0">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Fecha</span>
            <span className="font-bold text-slate-800 truncate block">
              {selectedDate || 'Fecha pendiente'}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-100">
          <Clock size={16} className="text-vp-coral shrink-0" />
          <div className="min-w-0">
            <span className="text-[10px] text-slate-400 font-bold uppercase block">Hora</span>
            <span className="font-bold text-slate-800 truncate block">
              {selectedTime ? `${selectedTime} hrs` : 'Hora pendiente'}
            </span>
          </div>
        </div>
      </div>

      {/* Desglose de Servicios */}
      <div className="space-y-2 pt-2 border-t border-slate-100">
        <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          Servicios a Contratar
        </div>
        <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
          {selectedServices.map((service) => (
            <div
              key={service.id}
              className="flex items-center justify-between text-xs py-1"
            >
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-1.5 h-1.5 rounded-full bg-vp-coral shrink-0" />
                <span className="text-slate-700 font-medium truncate">
                  {service.name}
                </span>
                {service.duration_minutes && (
                  <span className="text-[10px] text-slate-400">
                    ({service.duration_minutes} min)
                  </span>
                )}
              </div>
              <span className="font-bold text-slate-900 shrink-0 ml-2 font-mono">
                {formatCurrency(Number(service.price))}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-3 mt-2 border-t border-dashed border-slate-200 flex items-center justify-between">
          <div>
            <span className="text-xs text-slate-500 font-medium block">Total a pagar</span>
            <span className="text-[10px] text-slate-400">Impuestos y tasas incluidos</span>
          </div>
          <span className="text-xl font-black text-slate-900 font-mono tracking-tight text-vp-coral">
            {formatCurrency(totalPrice)}
          </span>
        </div>
      </div>

      {cancellationText && (
        <div className="pt-2 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
          <Info size={13} className="text-slate-400 shrink-0" />
          <span className="font-medium">{cancellationText}</span>
        </div>
      )}
    </div>
  )
}
