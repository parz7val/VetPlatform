'use client'

import React, { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ChevronDown,
  Calendar as CalendarIcon,
  ArrowRight,
  Check,
  Search,
  User,
  Shield,
  Info,
  Phone,
  Mail,
  X,
  Stethoscope,
  ExternalLink,
} from 'lucide-react'
import { PetSummary, TreatmentData, VetProfile, CustomSelectOption } from './types'
import CustomSelect from './CustomSelect'
import TreatmentSummaryPanel from './TreatmentSummaryPanel'
import PetAvatar from '@/components/shared/PetAvatar'

function getAge(birthDate: string | null): string {
  if (!birthDate) return '—'
  const birth = new Date(birthDate)
  const now = new Date()
  const months = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (months < 12) return `${months} meses`
  return `${Math.floor(months / 12)} años`
}

function translateSpecies(species: string | null | undefined): string {
  if (!species) return '—'
  const s = species.trim().toLowerCase()
  if (s === 'cat' || s === 'gato' || s === 'felino') return 'Gato'
  if (s === 'dog' || s === 'perro' || s === 'canino') return 'Perro'
  if (s === 'rabbit' || s === 'conejo') return 'Conejo'
  if (s === 'bird' || s === 'ave' || s === 'pájaro') return 'Ave'
  if (s === 'cuy' || s === 'cobaya' || s === 'guinea pig') return 'Cuy'
  if (s === 'hamster' || s === 'hámster') return 'Hámster'
  if (s === 'ferret' || s === 'hurón') return 'Hurón'
  if (s === 'reptile' || s === 'reptil') return 'Reptil'
  return species.charAt(0).toUpperCase() + species.slice(1)
}

export default function TreatmentStep1({
  t,
  setT,
  pet,
  setPet,
  petsList,
  vet,
  onNext,
  loadingPet,
}: {
  t: TreatmentData
  setT: React.Dispatch<React.SetStateAction<TreatmentData>>
  pet: PetSummary | null
  setPet: (pet: PetSummary) => void
  petsList: PetSummary[]
  vet?: VetProfile | null
  onNext: () => void
  loadingPet: boolean
}) {
  const router = useRouter()
  const [openPetDropdown, setOpenPetDropdown] = useState(false)
  const [petSearch, setPetSearch] = useState('')
  const [activeProfileModalPet, setActiveProfileModalPet] = useState<PetSummary | null>(null)
  const petDropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function outside(e: MouseEvent) {
      if (petDropdownRef.current && !petDropdownRef.current.contains(e.target as Node)) {
        setOpenPetDropdown(false)
      }
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [])

  const filteredPets = petsList.filter(
    (p) =>
      p.name.toLowerCase().includes(petSearch.toLowerCase()) ||
      (p.species && p.species.toLowerCase().includes(petSearch.toLowerCase())) ||
      (p.breed && p.breed.toLowerCase().includes(petSearch.toLowerCase()))
  )

  const field = (key: keyof TreatmentData) => (val: string) =>
    setT((prev) => ({ ...prev, [key]: val }))

  const routeOptions: CustomSelectOption[] = [
    { label: 'Oral', value: 'Oral', hint: 'Administración por la boca' },
    { label: 'Inyectable', value: 'Inyectable', hint: 'Vía parenteral' },
    { label: 'Tópica', value: 'Tópica', hint: 'Aplicación sobre la piel' },
    { label: 'Oftálmica', value: 'Oftálmica', hint: 'Gotas o pomadas oculares' },
    { label: 'Otológica', value: 'Otológica', hint: 'Gotas en canal auditivo' },
    { label: 'Subcutánea', value: 'Subcutánea', hint: 'Bajo la piel (SC)' },
    { label: 'Intravenosa', value: 'Intravenosa', hint: 'Vía endovenosa (IV)' },
  ]
  const medicationOptions: CustomSelectOption[] = [
    { label: 'Boltin 2,5 mg comprimidos', value: 'Boltin 2,5 mg comprimidos', hint: 'Analgésico / Antiinflamatorio' },
    { label: 'Amoxicilina 500 mg comprimidos', value: 'Amoxicilina 500 mg comprimidos', hint: 'Antibiótico de amplio espectro' },
    { label: 'Meloxicam 1,5 mg/ml solución', value: 'Meloxicam 1,5 mg/ml solución', hint: 'AINE' },
    { label: 'Carprofeno 50 mg comprimidos', value: 'Carprofeno 50 mg comprimidos', hint: 'Antiinflamatorio articular' },
    { label: 'Prednisolona 5 mg comprimidos', value: 'Prednisolona 5 mg comprimidos', hint: 'Corticosteroide' },
  ]
  const presentationOptions: CustomSelectOption[] = [
    { label: 'Caja de 28 comprimidos', value: 'Caja de 28 comprimidos', hint: 'Tratamiento mensual' },
    { label: 'Caja de 10 comprimidos', value: 'Caja de 10 comprimidos', hint: 'Tratamiento corto' },
    { label: 'Frasco de 100 ml', value: 'Frasco de 100 ml', hint: 'Presentación líquida' },
    { label: 'Tubo de 15 g', value: 'Tubo de 15 g', hint: 'Pomada o gel' },
  ]
  const frequencyOptions: CustomSelectOption[] = [
    { label: 'Cada 24 horas', value: 'Cada 24 horas', hint: '1 toma diaria' },
    { label: 'Cada 12 horas', value: 'Cada 12 horas', hint: '2 tomas diarias' },
    { label: 'Cada 8 horas', value: 'Cada 8 horas', hint: '3 tomas diarias' },
    { label: 'Cada 6 horas', value: 'Cada 6 horas', hint: '4 tomas diarias' },
    { label: 'Cada 48 horas', value: 'Cada 48 horas', hint: 'Cada 2 días' },
  ]
  const scheduleOptions: CustomSelectOption[] = [
    { label: 'Desayuno', value: 'Desayuno', hint: 'Por la mañana con comida' },
    { label: 'Almuerzo', value: 'Almuerzo', hint: 'Al mediodía' },
    { label: 'Cena', value: 'Cena', hint: 'Por la noche con comida' },
    { label: 'Con las comidas', value: 'Con las comidas', hint: 'Acompañado de alimento' },
    { label: 'En ayunas', value: 'En ayunas', hint: 'Antes del alimento' },
  ]

  const rxCount = Math.ceil(
    (parseInt(t.totalDurationDays, 10) || 30) /
      (parseInt(t.presentation.match(/(\d+)/)?.[1] || '28', 10) || 28)
  )

  return (
    <div>
      <div className="mb-4">
        <p className="text-sm font-bold text-slate-800">Paso 1 de 4: Seleccionar tratamiento</p>
        <p className="text-xs text-slate-500 mt-0.5 font-medium">
          Indica el medicamento, dosis, pauta y duración del tratamiento.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Form Container */}
        <div className="lg:col-span-8 min-w-0 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 md:p-6 shadow-xs space-y-5">
          <div className="space-y-5">
            {/* ROW 1: PACIENTE CARD (DISEÑO ANTERIOR CON FOTO DE PERFIL) & VÍA / FECHA */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-7 space-y-1.5 relative" ref={petDropdownRef}>
                <label className="block text-xs font-bold text-slate-700 tracking-wide select-none">
                  Paciente
                </label>
                <div
                  onClick={() => setOpenPetDropdown(!openPetDropdown)}
                  className={`bg-gradient-to-r from-slate-50/90 to-rose-50/30 border ${
                    openPetDropdown
                      ? 'border-rose-500 ring-4 ring-rose-500/10 bg-white'
                      : 'border-slate-200/90 hover:border-rose-300'
                  } rounded-xl p-3 sm:p-3.5 transition-all flex items-center justify-between gap-3 group cursor-pointer shadow-2xs`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* FOTO DE PERFIL DE LA MASCOTA */}
                    <div className="relative shrink-0">
                      {pet?.photo_url ? (
                        <img
                          src={pet.photo_url}
                          alt={pet.name}
                          className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl object-cover border border-slate-200"
                        />
                      ) : (
                        <PetAvatar species={pet?.species || 'Canino'} size={46} />
                      )}

                      {/* HOVER / TAP INTERACTIVO PARA VER PERFILES VET + TUTOR */}
                      {pet && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setActiveProfileModalPet(pet)
                          }}
                          title="Ver perfil de Veterinario y Tutor"
                          className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white border border-rose-200 text-rose-500 hover:bg-rose-50 shadow-2xs flex items-center justify-center cursor-pointer transition-transform group-hover:scale-110"
                        >
                          <Info size={11} />
                        </button>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-black text-slate-900 truncate block">
                          {pet?.name || 'Seleccionar paciente'}
                        </span>
                        {pet && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setActiveProfileModalPet(pet)
                            }}
                            className="text-[10px] font-bold text-rose-500 hover:text-rose-600 bg-white border border-rose-200/80 px-1.5 py-0.5 rounded-md transition-colors cursor-pointer"
                          >
                            Ver perfiles
                          </button>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 font-semibold truncate">
                        {translateSpecies(pet?.species)} {pet?.breed ? `· ${pet.breed}` : ''}
                      </p>
                      {pet?.microchip && (
                        <span className="font-mono text-slate-500 bg-white border border-slate-200/90 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                          Chip: {pet.microchip}
                        </span>
                      )}
                      {pet?.weight && (
                        <p className="text-[10.5px] text-slate-600 font-bold mt-0.5">
                          Peso: {pet.weight} kg · Edad: {getAge(pet.birth_date)}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 group-hover:text-rose-500 transition-transform duration-200 shrink-0 ${
                      openPetDropdown ? 'rotate-180 text-rose-500' : ''
                    }`}
                  />
                </div>

                {/* DROPDOWN OVERLAY CON FOTOS DE PERFIL DE CADA MASCOTA */}
                {openPetDropdown && (
                  <div className="absolute z-50 top-full left-0 right-0 mt-1 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 space-y-1.5 max-h-72 overflow-y-auto animate-in fade-in-0 zoom-in-95 duration-150">
                    <div className="p-1 sticky top-0 bg-white z-10 border-b border-slate-100 pb-2">
                      <div className="relative">
                        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                        <input
                          type="text"
                          placeholder="Buscar paciente..."
                          value={petSearch}
                          onChange={(e) => setPetSearch(e.target.value)}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-rose-500 font-medium text-slate-700 placeholder:text-slate-400"
                        />
                      </div>
                    </div>

                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-0.5 select-none m-0">
                      Pacientes disponibles ({filteredPets.length})
                    </p>

                    {filteredPets.length > 0 ? (
                      filteredPets.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => {
                            setPet(p)
                            setOpenPetDropdown(false)
                          }}
                          className={`p-2.5 rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            p.id === pet?.id ? 'bg-rose-50/80 border border-rose-200' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {/* FOTO PERFIL EN CADA ELEMENTO DEL DESPLEGABLE */}
                            <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0 border border-slate-100">
                              {p.photo_url ? (
                                <img
                                  src={p.photo_url}
                                  alt={p.name}
                                  className="w-full h-full object-cover rounded-lg"
                                />
                              ) : (
                                <PetAvatar species={p.species} size={36} />
                              )}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-slate-900 truncate m-0">{p.name}</p>
                              <p className="text-[10px] text-slate-500 truncate m-0">
                                {translateSpecies(p.species)} {p.breed && `· ${p.breed}`}
                              </p>
                            </div>
                          </div>
                          {p.id === pet?.id && <Check size={15} className="text-rose-500 shrink-0" />}
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-400 text-center py-4 font-medium">
                        No se encontraron pacientes
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Vía de administración & Fecha */}
              <div className="md:col-span-5 space-y-3">
                <CustomSelect
                  label="Vía de administración"
                  required
                  value={t.route}
                  onChange={field('route')}
                  options={routeOptions}
                />
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700 tracking-wide select-none">
                    Fecha de inicio <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center justify-between bg-slate-50/90 hover:bg-slate-100/70 border border-slate-200/90 hover:border-rose-300 rounded-xl px-3.5 py-2 transition-all shadow-2xs">
                    <input
                      type="date"
                      value={t.startDate}
                      onChange={(e) => field('startDate')(e.target.value)}
                      className="bg-transparent text-xs font-bold text-slate-800 outline-none cursor-pointer tracking-wide w-full"
                    />
                    <CalendarIcon size={15} className="text-slate-500 shrink-0 pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>

            {/* ROW 2: Medicamento, Presentación, Dosis */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <CustomSelect
                label="Medicamento"
                required
                value={t.medicationName}
                onChange={field('medicationName')}
                options={medicationOptions}
              />
              <CustomSelect
                label="Presentación"
                required
                value={t.presentation}
                onChange={field('presentation')}
                options={presentationOptions}
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 tracking-wide select-none">
                  Dosis por toma <span className="text-rose-500">*</span>
                </label>
                <div className="flex h-11 border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs focus-within:border-rose-500 focus-within:ring-4 focus-within:ring-rose-500/10 transition-all">
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={t.dosePerTake}
                    onChange={(e) => field('dosePerTake')(e.target.value)}
                    className="w-1/2 px-3.5 py-2 text-xs font-bold text-slate-900 bg-white outline-none"
                  />
                  <div className="w-1/2 bg-slate-50/90 border-l border-slate-200/80 flex items-center justify-center px-2 text-[11px] font-bold text-slate-600 tracking-wide uppercase select-none">
                    {t.doseUnit}
                  </div>
                </div>
              </div>
            </div>

            {/* ROW 3: Frecuencia, Pauta, Duración */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <CustomSelect
                label="Frecuencia"
                required
                value={t.frequency}
                onChange={field('frequency')}
                options={frequencyOptions}
              />
              <CustomSelect
                label="Pauta"
                required
                value={t.schedulePauta}
                onChange={field('schedulePauta')}
                options={scheduleOptions}
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 tracking-wide select-none">
                  Duración total <span className="text-rose-500">*</span>
                </label>
                <div className="flex h-11 border border-slate-200/90 rounded-xl overflow-hidden shadow-2xs focus-within:border-rose-500 focus-within:ring-4 focus-within:ring-rose-500/10 transition-all">
                  <input
                    type="number"
                    min="1"
                    value={t.totalDurationDays}
                    onChange={(e) => field('totalDurationDays')(e.target.value)}
                    className="w-1/2 px-3.5 py-2 text-xs font-bold text-slate-900 bg-white outline-none"
                  />
                  <div className="w-1/2 bg-slate-50/90 border-l border-slate-200/80 flex items-center justify-center px-2 text-[11px] font-bold text-slate-600 tracking-wide uppercase select-none">
                    {t.durationUnit}
                  </div>
                </div>
              </div>
            </div>

            {/* Observaciones */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 tracking-wide select-none">
                Observaciones (opcional)
              </label>
              <textarea
                rows={3}
                value={t.observations}
                onChange={(e) => field('observations')(e.target.value)}
                placeholder="Indicaciones adicionales de toma..."
                className="w-full px-3.5 py-2.5 text-xs font-medium text-slate-800 bg-slate-50/40 hover:bg-white focus:bg-white border border-slate-200/90 hover:border-rose-300 focus:border-rose-500 rounded-xl outline-none focus:ring-4 focus:ring-rose-500/10 transition-all resize-y min-h-[85px]"
              />
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-4 border-t border-slate-100">
              <button
                type="button"
                onClick={() => router.push(`/vet/pets/${pet?.id || t.petId}`)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-slate-200/90 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] transition-all cursor-pointer shadow-2xs text-center"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={onNext}
                disabled={!pet || loadingPet}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-white active:scale-[0.98] transition-all shadow-sm hover:shadow-md flex items-center justify-center gap-2.5 cursor-pointer border-none group disabled:opacity-50"
                style={{ background: 'var(--vp-coral)' }}
              >
                <span>Continuar</span>
                <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar Summary */}
        <div className="lg:col-span-4 min-w-0">
          <TreatmentSummaryPanel pet={pet} t={t} rxCount={rxCount} />
        </div>
      </div>

      {/* MODAL POPOVER DE PERFILES (VETERINARIO Y TUTOR) COMPATIBLE CON MÓVILES Y HOVER */}
      {activeProfileModalPet && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setActiveProfileModalPet(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-3xl shadow-2xl p-5 max-w-md w-full space-y-4 animate-in zoom-in-95 duration-150 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-3">
                {activeProfileModalPet.photo_url ? (
                  <img
                    src={activeProfileModalPet.photo_url}
                    alt={activeProfileModalPet.name}
                    className="w-10 h-10 rounded-xl object-cover border border-slate-200"
                  />
                ) : (
                  <PetAvatar species={activeProfileModalPet.species} size={40} />
                )}
                <div>
                  <h3 className="text-sm font-black text-slate-900 m-0">
                    {activeProfileModalPet.name}
                  </h3>
                  <p className="text-[11px] text-slate-500 font-semibold m-0">
                    {activeProfileModalPet.species} {activeProfileModalPet.breed && `· ${activeProfileModalPet.breed}`}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveProfileModalPet(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors border-none bg-transparent cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* SECCIÓN 1: PERFIL DEL VETERINARIO */}
            <div className="bg-rose-50/60 border border-rose-100 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-rose-600">
                <Stethoscope size={16} />
                <span className="text-xs font-black uppercase tracking-wider">
                  Perfil del Veterinario
                </span>
              </div>
              <div className="flex items-center gap-3 pt-1">
                <div className="w-10 h-10 rounded-full bg-rose-200/80 flex items-center justify-center font-bold text-rose-700 shrink-0 overflow-hidden">
                  {vet?.avatar_url ? (
                    <img src={vet.avatar_url} alt="Vet" className="w-full h-full rounded-full object-cover" />
                  ) : (
                    vet?.full_name?.charAt(0) || 'V'
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-slate-900 m-0 truncate">
                    {vet?.full_name || 'Veterinario en sesión'}
                  </p>
                  <p className="text-[10.5px] text-slate-500 font-medium m-0 flex items-center gap-1">
                    <Shield size={11} className="text-rose-500" />
                    <span>Nº Colegiado: {vet?.license_number || 'No registrado'}</span>
                  </p>
                  {vet?.phone && (
                    <p className="text-[10.5px] text-slate-500 font-medium m-0 flex items-center gap-1 mt-0.5">
                      <Phone size={11} className="text-rose-500" />
                      <span>{vet.phone}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* SECCIÓN 2: PERFIL DEL TUTOR (OWNER) */}
            {(() => {
              const rawProfiles = activeProfileModalPet.profiles
              const resolvedProfiles = Array.isArray(rawProfiles) ? rawProfiles[0] : rawProfiles
              const modalOwner = activeProfileModalPet.owner || resolvedProfiles
              const modalOwnerName = modalOwner?.full_name || 'Tutor registrado'
              const modalOwnerTargetId = modalOwner?.id || activeProfileModalPet.owner_id || ''
              const modalOwnerAvatar = modalOwner?.avatar_url || modalOwner?.photo_url

              return (
                <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-slate-700">
                      <User size={16} className="text-slate-600" />
                      <span className="text-xs font-black uppercase tracking-wider">
                        Perfil del Tutor / Propietario
                      </span>
                    </div>
                    {modalOwnerTargetId && (
                      <Link
                        href={`/vet/patients?id=${modalOwnerTargetId}`}
                        className="text-[10.5px] font-extrabold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1 transition-colors"
                      >
                        <span>Ver expediente completo</span>
                        <ExternalLink size={10} />
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-3 pt-1">
                    <div className="w-11 h-11 rounded-full border border-rose-200/80 flex items-center justify-center font-black shrink-0 overflow-hidden shadow-2xs">
                      {modalOwnerAvatar ? (
                        <img
                          src={modalOwnerAvatar}
                          alt={modalOwnerName}
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-rose-500 to-rose-600 text-white font-black flex items-center justify-center text-sm shadow-inner">
                          {modalOwnerName.charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      {modalOwnerTargetId ? (
                        <Link
                          href={`/vet/patients?id=${modalOwnerTargetId}`}
                          className="text-xs font-black text-slate-900 hover:text-rose-600 transition-colors m-0 truncate block cursor-pointer"
                          title="Ver perfil del tutor"
                        >
                          {modalOwnerName}
                        </Link>
                      ) : (
                        <p className="text-xs font-black text-slate-900 m-0 truncate">
                          {modalOwnerName}
                        </p>
                      )}
                      <p className="text-[10.5px] text-slate-600 font-medium m-0 flex items-center gap-1.5">
                        <Phone size={11} className="text-rose-500 shrink-0" />
                        <span>{modalOwner?.phone || 'Sin teléfono registrado'}</span>
                      </p>
                      <p className="text-[10.5px] text-slate-600 font-medium m-0 flex items-center gap-1.5 truncate">
                        <Mail size={11} className="text-rose-500 shrink-0" />
                        <span className="truncate">{modalOwner?.email || 'Sin correo registrado'}</span>
                      </p>
                    </div>
                  </div>
                </div>
              )
            })()}

            <button
              type="button"
              onClick={() => setActiveProfileModalPet(null)}
              className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800 transition-colors border-none cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
