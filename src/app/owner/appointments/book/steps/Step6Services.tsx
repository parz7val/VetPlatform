import React from 'react'
import { Check, Clock, MapPin, Activity, AlertCircle } from 'lucide-react'
import { isRegionRestricted, isServiceBlocked, isServiceHasSchedule, type MedicalService, type ClinicSchedule } from '../booking-logic'
import type { VetProfile } from '../hooks/useVetData'
import type { PetOption } from '@/types/appointment-flow'
import { formatCurrency } from '@/lib/utils/currency'

interface Step6ServicesProps {
  services: MedicalService[]
  selectedServices: MedicalService[]
  loadingServices: boolean
  isVaccineServiceMissing: boolean
  vetProfile: VetProfile | null
  vetSchedules?: ClinicSchedule[]
  vetId: string | null
  selectedPet: PetOption | undefined
  reason: string
  ownerState: string | null
  chosenModality?: 'presencial' | 'videollamada' | null
  onToggleService: (service: MedicalService) => void
  onSelectServicesDirectly: (services: MedicalService[]) => void
  onSelectOtherVet: () => void
}

const MODALITY_LABELS: Record<string, { label: string; color: string; bg: string; Icon: any }> = {
  presencial:   { label: 'Presencial',   color: '#0284c7', bg: '#f0f9ff', Icon: MapPin },
  videollamada: { label: 'Videollamada', color: '#059669', bg: '#ecfdf5', Icon: Activity },
  ambas:        { label: 'Híbrido (Ambas)', color: '#7c3aed', bg: '#f5f3ff', Icon: Activity },
}

const getVetPrefix = (gender?: string | null): string => {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

export function Step6Services({
  services,
  selectedServices,
  loadingServices,
  isVaccineServiceMissing,
  vetProfile,
  vetSchedules,
  vetId,
  selectedPet,
  reason,
  ownerState,
  chosenModality,
  onToggleService,
  onSelectServicesDirectly,
  onSelectOtherVet,
}: Step6ServicesProps) {
  const availableServices = services.filter(service => {
    if (!service.is_active) return false
    if (chosenModality === 'videollamada' && service.modality === 'presencial') return false
    if (chosenModality === 'presencial' && service.modality === 'videollamada') return false
    return true
  })

  return (
    <div className="space-y-4 animate-in fade-in">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-800">Catálogo de Servicios</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Servicios de <span className="font-bold text-slate-700">{vetProfile?.full_name ? `${getVetPrefix(vetProfile.gender)} ${vetProfile.full_name}` : 'Dr/a.'}</span>
          </p>
        </div>
      </div>

      {isVaccineServiceMissing && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-3 animate-in fade-in">
          <div className="flex gap-2 text-amber-800">
            <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold text-xs">Servicio de vacunación no disponible en línea</span>
              <p className="text-[11px] text-amber-700 leading-normal font-medium">
                Este veterinario no tiene registrado el servicio de vacunación en su catálogo online. Puedes resolverlo de las siguientes maneras:
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={onSelectOtherVet}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-700 rounded-xl border border-slate-200 transition-all cursor-pointer text-center"
            >
              Ver otros veterinarios
            </button>
            <button
              type="button"
              onClick={() => {
                const consultService = availableServices.find(s =>
                  s.name.toLowerCase().includes('consulta') ||
                  s.name.toLowerCase().includes('general') ||
                  s.name.toLowerCase().includes('control')
                ) || availableServices[0]
                if (consultService) {
                  onSelectServicesDirectly([consultService])
                }
              }}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-700 rounded-xl border border-slate-200 transition-all cursor-pointer text-center"
            >
              Agendar como Consulta
            </button>
            <a
              href={`/owner/messages/new?vetId=${vetId}&petId=${selectedPet?.id || ''}&subject=Consulta sobre vacuna: ${reason}&body=${encodeURIComponent(`Hola ${getVetPrefix(vetProfile?.gender)} ${vetProfile?.full_name},\n\nQuisiera consultar si tienen stock y disponibilidad para aplicar la vacuna "${reason}" a mi mascota ${selectedPet?.name || 'de cabecera'}. Quedo atento a su respuesta.\n\nSaludos cordiales.`)}`}
              className="px-3 py-2 bg-white hover:bg-slate-50 text-[10px] font-bold text-slate-700 rounded-xl border border-slate-200 transition-all cursor-pointer text-center no-underline flex items-center justify-center"
            >
              Preguntar por mensaje
            </a>
          </div>
        </div>
      )}

      {loadingServices ? (
        <div className="text-center py-12 text-xs text-slate-500">Cargando catálogo de servicios...</div>
      ) : availableServices.length === 0 ? (
        <div className="text-center py-10 px-4 text-xs text-slate-500 bg-slate-50 rounded-2xl border border-slate-200/70 space-y-3">
          <p className="m-0 font-medium text-slate-600">
            No hay servicios activos disponibles para la modalidad seleccionada ({chosenModality === 'videollamada' ? 'Videollamada' : 'Presencial'}).
          </p>
          <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
            <button
              type="button"
              onClick={onSelectOtherVet}
              className="px-3.5 py-2 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700 rounded-xl border border-slate-200 transition-all cursor-pointer shadow-xs border-none"
            >
              Ver otros veterinarios
            </button>
            {vetId && (
              <a
                href={`/owner/messages/new?vetId=${vetId}&subject=Consulta sobre servicios disponibles&body=${encodeURIComponent(`Hola ${getVetPrefix(vetProfile?.gender)} ${vetProfile?.full_name},\n\nNo encontré servicios disponibles en la modalidad ${chosenModality === 'videollamada' ? 'Videollamada' : 'Presencial'} para agendar. Quisiera consultar su disponibilidad.\n\nSaludos.`)}`}
                className="px-3.5 py-2 bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] text-white text-xs font-bold rounded-xl transition-all cursor-pointer no-underline shadow-xs border-none"
              >
                Contactar al veterinario
              </a>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
          {availableServices.map(service => {
            const isSelected = selectedServices.some(s => s.id === service.id)
            const restricted = isRegionRestricted(service, ownerState)
            const hasSchedule = isServiceHasSchedule(service, vetSchedules)
            const blocked = isServiceBlocked(service, selectedServices, chosenModality, vetSchedules)
            const modInfo = MODALITY_LABELS[service.modality] || { label: service.modality, bg: '#f1f5f9', color: '#475569', Icon: Activity }
            const IconComponent = modInfo.Icon

            return (
              <div key={service.id} className="w-full">
                <button
                  type="button"
                  disabled={restricted || blocked}
                  onClick={() => onToggleService(service)}
                  className={`w-full flex items-start gap-3.5 p-3.5 rounded-2xl border-2 text-left transition-all ${
                    restricted || blocked
                      ? 'border-slate-100 bg-slate-50/50 opacity-60 cursor-not-allowed'
                      : isSelected
                        ? 'border-vp-coral bg-vp-coral-soft/10 shadow-2xs cursor-pointer'
                        : 'border-slate-100 hover:bg-slate-50/50 bg-white cursor-pointer'
                  }`}
                >
                  <div className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    restricted || blocked
                      ? 'border-slate-200 bg-slate-100'
                      : isSelected ? 'bg-vp-coral border-vp-coral text-white' : 'border-slate-200 bg-white'
                  }`}>
                    {isSelected && <Check size={12} strokeWidth={3} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-xs text-slate-800 block truncate">{service.name}</span>
                      <span className="font-bold text-xs text-slate-900 shrink-0">
                        {formatCurrency(service.price)}
                      </span>
                    </div>
                    {service.description && (
                      <p className="text-[11px] text-slate-500 mt-1 line-clamp-1 leading-relaxed">
                        {service.description}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                      <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded">
                        <Clock size={10} className="text-slate-400" />
                        <span>{service.duration_minutes} min</span>
                      </div>
                      <div
                        className="flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: modInfo.bg, color: modInfo.color }}
                      >
                        <IconComponent size={10} strokeWidth={2.5} />
                        <span>{modInfo.label}</span>
                      </div>
                      {service.modality !== 'videollamada' && (
                        <div className="text-[10px] font-semibold text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded">
                          {service.is_home_service ? 'A domicilio' : 'En clínica'}
                        </div>
                      )}
                      {service.is_bundleable === false && (
                        <div className="text-[10px] font-semibold text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded">
                          Individual
                        </div>
                      )}
                      {!hasSchedule && (
                        <div className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded flex items-center gap-1">
                          <AlertCircle size={10} />
                          <span>Sin horario de atención</span>
                        </div>
                      )}
                      {restricted && (
                        <div className="text-[10px] font-bold text-red-650 bg-red-50 border border-red-100 px-1.5 py-0.5 rounded flex items-center gap-1">
                          <AlertCircle size={10} />
                          <span>Región no disponible</span>
                        </div>
                      )}
                    </div>
                  </div>
                </button>

                {!service.is_home_service && service.location_address && isSelected && (
                  <div
                    className="mt-2 text-[10px] text-slate-600 bg-slate-50/70 border border-slate-100/90 p-2.5 rounded-xl flex items-center justify-between gap-2 ml-8"
                    onClick={e => e.stopPropagation()}
                  >
                    <span className="truncate flex items-center gap-1">
                      <MapPin size={10} className="text-slate-400" />
                      <span>Dirección: {service.location_address}</span>
                    </span>
                    {service.location_lat && service.location_lng && (
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${service.location_lat},${service.location_lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-vp-coral font-bold shrink-0 hover:underline hover:text-vp-coral-dark"
                      >
                        Ver mapa
                      </a>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
