'use client'

import { useState } from 'react'
import Link from 'next/link'
import { X, PawPrint, Calendar, Stethoscope, Settings, ChevronRight } from 'lucide-react'
import type { DashboardPet } from './PetSummaryWidget'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Buenos días,'
  if (hour < 20) return 'Buenas tardes,'
  return 'Buenas noches,'
}

export default function SummaryWidget({
  pets,
  upcomingAppointments = [],
  profile,
}: {
  pets: DashboardPet[]
  upcomingAppointments?: any[]
  profile?: { full_name: string | null; avatar_url: string | null }
}) {
  const [showPets, setShowPets] = useState(false)
  const petCount = pets.length
  const upcomingCount = upcomingAppointments?.length ?? 0

  // Resolve Veterinarian Info
  const primaryPetWithVet = pets.find(p => p.assigned_vet)
  const assignedVet = primaryPetWithVet?.assigned_vet

  const primaryPetWithClinic = pets.find(p => p.clinics)
  const clinic = primaryPetWithClinic?.clinics

  const vetName = assignedVet?.full_name ?? (clinic ? 'Veterinario' : 'Dr. SEO T.')

  const tutorInitial = profile?.full_name?.[0]?.toUpperCase() ?? 'M'
  const displayName = profile?.full_name ?? 'Mia Nicole'

  return (
    <div className="w-full bg-white rounded-3xl border border-slate-100 p-5 shadow-xs flex flex-col gap-5">
      {/* Top Header Row: Tutor Avatar + Greeting + Settings Gear */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {profile?.avatar_url ? (
            <img
              src={profile.avatar_url}
              alt={displayName}
              className="w-12 h-12 rounded-full object-cover shrink-0 ring-2 ring-red-100"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-red-100/70 text-[var(--vp-coral)] flex items-center justify-center font-extrabold text-lg shrink-0">
              {tutorInitial}
            </div>
          )}

          <div className="flex flex-col min-w-0">
            <span className="text-xs font-medium text-slate-400 leading-tight">
              {getGreeting()}
            </span>
            <h2 className="m-0 text-base sm:text-lg font-extrabold text-slate-900 leading-snug truncate">
              {displayName}
            </h2>
            <span className="text-xs text-slate-500 font-normal mt-0.5 flex items-center gap-1">
              Nos alegra verte por aquí 🐾
            </span>
          </div>
        </div>

        <Link
          href="/owner/settings"
          className="w-9 h-9 rounded-full bg-slate-50 border border-slate-200 text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center transition-colors shrink-0 no-underline"
          title="Configuración de la Cuenta"
        >
          <Settings size={18} />
        </Link>
      </div>

      {/* Divider */}
      <div className="h-px bg-slate-100/90 w-full" />

      {/* Metrics Row: 3 Columns (Mascotas, Citas, Mi Vet) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4 divide-x divide-slate-100">
        {/* Column 1: Mascotas */}
        <div
          onClick={() => setShowPets(true)}
          className="flex flex-col justify-between cursor-pointer group pr-2 sm:pr-4"
        >
          <div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <PawPrint size={18} />
            </div>
            <span className="text-xs font-semibold text-slate-500 block">Mascotas</span>
            <span className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight mt-0.5 block">
              {petCount}
            </span>
          </div>

          <div className="mt-2.5">
            <span className="text-[11px] font-bold text-slate-400 group-hover:text-[var(--vp-coral)] transition-colors inline-flex items-center gap-0.5">
              Ver mis mascotas <ChevronRight size={12} />
            </span>
          </div>
        </div>

        {/* Column 2: Citas */}
        <Link
          href="/owner/appointments"
          className="flex flex-col justify-between cursor-pointer group pl-2.5 sm:pl-4 pr-2 sm:pr-4 no-underline"
        >
          <div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform">
              <Calendar size={18} />
            </div>
            <span className="text-xs font-semibold text-slate-500 block">Citas</span>
            <span className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-tight mt-0.5 block">
              {upcomingCount}
            </span>
          </div>

          <div className="mt-2.5">
            <span className="text-[11px] font-bold text-slate-400 group-hover:text-[var(--vp-coral)] transition-colors inline-flex items-center gap-0.5">
              Próximas citas <ChevronRight size={12} />
            </span>
          </div>
        </Link>

        {/* Column 3: Mi Vet */}
        <Link
          href={assignedVet ? `/owner/vets/${assignedVet.id}` : '/directorio'}
          className="flex flex-col justify-between cursor-pointer group pl-2.5 sm:pl-4 no-underline"
        >
          <div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-red-50 text-[var(--vp-coral)] flex items-center justify-center mb-2.5 group-hover:scale-105 transition-transform overflow-hidden">
              {assignedVet?.avatar_url ? (
                <img
                  src={assignedVet.avatar_url}
                  alt={vetName}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Stethoscope size={18} />
              )}
            </div>
            <span className="text-xs font-semibold text-slate-500 block">Mi vet</span>
            <span className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight mt-0.5 block truncate max-w-[90px] sm:max-w-[140px]">
              {vetName}
            </span>
          </div>

          <div className="mt-2.5">
            <span className="bg-red-50 text-[var(--vp-coral)] text-[10px] font-extrabold px-2.5 py-0.5 rounded-full inline-block">
              Cabecera
            </span>
          </div>
        </Link>
      </div>

      {/* Modal para ver/seleccionar Mascotas */}
      {showPets && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setShowPets(false)}
        >
          <div
            className="bg-white rounded-3xl w-full max-w-sm overflow-hidden shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <h3 className="m-0 text-base font-bold text-slate-900">Mis Mascotas</h3>
              <button
                type="button"
                onClick={() => setShowPets(false)}
                className="bg-transparent border-none cursor-pointer text-slate-400 hover:text-slate-600 p-1"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-3 flex flex-col gap-2 max-h-[60vh] overflow-y-auto">
              {pets.map(p => (
                <Link
                  key={p.id}
                  href={`/owner/pets/${p.id}`}
                  onClick={() => setShowPets(false)}
                  className="flex items-center gap-3 p-3 no-underline bg-slate-50 hover:bg-slate-100 rounded-2xl border border-slate-100 transition-colors"
                >
                  {p.photo_url ? (
                    <img
                      src={p.photo_url}
                      alt={p.name}
                      className="w-11 h-11 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                      <PetSpeciesSVG species={p.species} size={26} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="m-0 text-sm font-bold text-slate-900">{p.name}</p>
                    <p className="m-0 text-xs text-slate-500 mt-0.5 capitalize">
                      {(p.species === 'dog' ? 'Perro' : p.species === 'cat' ? 'Gato' : p.species) ?? 'Mascota'} • {p.breed ?? 'Mestizo'}
                    </p>
                  </div>
                </Link>
              ))}
              <Link
                href="/owner/pets/new"
                onClick={() => setShowPets(false)}
                className="flex items-center justify-center p-3 text-sm font-bold text-[var(--vp-coral)] border border-dashed border-red-200 rounded-2xl no-underline hover:bg-red-50/50 transition-colors mt-1"
              >
                + Agregar mascota
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
