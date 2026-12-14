'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PetSummary, TreatmentData, GeneratedRx, VetProfile } from './types'
import PetAvatar from '@/components/shared/PetAvatar'
import { formatDate } from '@/lib/utils/date'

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

function QrPlaceholder() {
  return (
    <div className="w-14 h-14 bg-slate-100 border border-slate-200 rounded-sm flex items-center justify-center shrink-0">
      <svg width="40" height="40" viewBox="0 0 40 40" fill="none">
        <rect x="2" y="2" width="14" height="14" rx="1" stroke="#94a3b8" strokeWidth="2"/>
        <rect x="5" y="5" width="8" height="8" fill="#94a3b8"/>
        <rect x="24" y="2" width="14" height="14" rx="1" stroke="#94a3b8" strokeWidth="2"/>
        <rect x="27" y="5" width="8" height="8" fill="#94a3b8"/>
        <rect x="2" y="24" width="14" height="14" rx="1" stroke="#94a3b8" strokeWidth="2"/>
        <rect x="5" y="27" width="8" height="8" fill="#94a3b8"/>
        <rect x="24" y="24" width="4" height="4" fill="#94a3b8"/>
        <rect x="32" y="24" width="4" height="4" fill="#94a3b8"/>
        <rect x="24" y="32" width="4" height="4" fill="#94a3b8"/>
        <rect x="32" y="32" width="4" height="4" fill="#94a3b8"/>
        <rect x="19" y="2" width="3" height="3" fill="#94a3b8"/>
        <rect x="19" y="8" width="3" height="3" fill="#94a3b8"/>
        <rect x="19" y="14" width="3" height="3" fill="#94a3b8"/>
        <rect x="2" y="19" width="3" height="3" fill="#94a3b8"/>
        <rect x="8" y="19" width="3" height="3" fill="#94a3b8"/>
        <rect x="14" y="19" width="3" height="3" fill="#94a3b8"/>
      </svg>
    </div>
  )
}

export default function DraftPreviewPanel({
  pet,
  t,
  rxList,
  vet,
}: {
  pet: PetSummary | null
  t: TreatmentData
  rxList: GeneratedRx[]
  vet: VetProfile | null
}) {
  const [page, setPage] = useState(1)
  const rxPerPage = 5
  const totalPages = Math.ceil(rxList.length / rxPerPage) || 1
  const pageRx = rxList.slice((page - 1) * rxPerPage, page * rxPerPage)

  const vetName = vet?.full_name || 'Veterinario'
  const petName = pet?.name || 'Mascota'
  const ownerName = pet?.owner?.full_name || 'Tutor sin asignar'
  const ownerTargetId = pet?.owner?.id || pet?.owner_id || ''

  return (
    <div className="bg-white border border-slate-200/90 rounded-2xl shadow-xs overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 bg-slate-50/60">
        <p className="text-xs font-bold text-slate-700 m-0">
          Vista previa del borrador{' '}
          <span className="text-slate-400 font-normal">
            ({totalPages} {totalPages === 1 ? 'hoja' : 'hojas'})
          </span>
        </p>
      </div>

      {/* Document */}
      <div className="p-4 bg-slate-50/30">
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden text-[10.5px]">
          {/* Doc Header: MUESTRA FOTO, NOMBRE DE MASCOTA, ESPECIE EN ESPAÑOL Y MICROCHIP (SIN Nº COLEGIADO NI UPPERCASE) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 px-5 py-4 border-b border-slate-200">
            <div className="flex items-center gap-3">
              {/* Foto de perfil de la mascota */}
              <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 border border-slate-200 shadow-2xs">
                {pet?.photo_url ? (
                  <img
                    src={pet.photo_url}
                    alt={petName}
                    className="w-full h-full object-cover rounded-xl"
                  />
                ) : (
                  <PetAvatar species={pet?.species || 'Canino'} size={44} />
                )}
              </div>
              <div className="min-w-0">
                {/* Nombre de la mascota en su formato natural */}
                <p className="font-black text-rose-600 text-[13.5px] tracking-tight truncate m-0">
                  {petName}
                </p>
                <p className="text-slate-700 font-bold text-[10px] mt-0.5 m-0">
                  {translateSpecies(pet?.species)} {pet?.breed ? `· ${pet.breed}` : ''}
                </p>
                <p className="text-slate-500 font-medium text-[9.5px] m-0">
                  Microchip: {pet?.microchip || 'Sin chip'}
                </p>
                <p className="text-slate-500 font-medium text-[9.5px] m-0">
                  Vet: {vetName}
                </p>
              </div>
            </div>

            <div className="text-right">
              <p className="font-black text-slate-900 text-[13px] tracking-wide m-0">RECETA VETERINARIA</p>
              <span className="inline-block bg-amber-50 text-amber-700 border border-amber-200/80 px-2 py-0.5 rounded text-[9px] font-bold mt-1">
                Borrador
              </span>
              <p className="text-slate-500 text-[9.5px] mt-2 m-0">
                Fecha: {formatDate(new Date(), 'short')}{' '}
                {new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}
              </p>
              <p className="text-slate-500 text-[9.5px] m-0">
                Página {page} de {totalPages}
              </p>
            </div>
          </div>

          {/* DATOS DEL PACIENTE Y TUTOR (ESPECIE EN ESPAÑOL, TUTOR LINKEADO, MICROCHIP SOLO EN PACIENTE) */}
          <div className="px-5 py-3 border-b border-slate-200">
            <p className="font-black text-slate-800 text-[9.5px] uppercase tracking-wider mb-2">
              Datos del Paciente y Tutor
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5">
              {/* Columna Izquierda: Paciente */}
              <div className="space-y-1">
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Paciente:</span>
                  <span className="font-semibold text-slate-800">{petName}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Especie:</span>
                  <span className="font-semibold text-slate-800">{translateSpecies(pet?.species)}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Raza:</span>
                  <span className="font-semibold text-slate-800">{pet?.breed || '—'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Peso:</span>
                  <span className="font-semibold text-slate-800">{pet?.weight ? `${pet.weight} kg` : '—'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Microchip:</span>
                  <span className="font-semibold text-slate-800">{pet?.microchip || '—'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Fecha nacimiento:</span>
                  <span className="font-semibold text-slate-800">{pet?.birth_date ? formatDate(pet.birth_date, 'short') : '—'}</span>
                </div>
              </div>

              {/* Columna Derecha: Tutor (SIN MICROCHIP) */}
              <div className="space-y-1">
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Tutor:</span>
                  {ownerTargetId ? (
                    <Link
                      href={`/vet/patients?id=${ownerTargetId}`}
                      className="font-bold text-rose-600 hover:text-rose-700 hover:underline transition-colors cursor-pointer truncate"
                      title="Ver perfil del tutor"
                    >
                      {ownerName}
                    </Link>
                  ) : (
                    <span className="font-semibold text-slate-800 truncate">{ownerName}</span>
                  )}
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Teléfono tutor:</span>
                  <span className="font-semibold text-slate-800">{pet?.owner?.phone || '—'}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-slate-500 font-medium shrink-0">Email tutor:</span>
                  <span className="font-semibold text-slate-800 truncate">{pet?.owner?.email || '—'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Prescripción */}
          <div className="px-5 py-3 border-b border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="font-black text-slate-800 text-[9.5px] uppercase tracking-wider mb-2">
                Prescripción
              </p>
              <div className="space-y-1">
                {[
                  { l: 'Medicamento', v: t.medicationName },
                  { l: 'Presentación', v: t.presentation },
                  { l: 'Dosis por toma', v: `${t.dosePerTake} ${t.doseUnit}` },
                  { l: 'Frecuencia', v: `${t.frequency} (${t.schedulePauta})` },
                  { l: 'Vía de administración', v: t.route },
                  { l: 'Duración total', v: `${t.totalDurationDays} ${t.durationUnit}` },
                  { l: 'Observaciones', v: t.observations || '—' },
                ].map(({ l, v }) => (
                  <div key={l} className="flex gap-2">
                    <span className="text-slate-500 font-medium shrink-0">{l}:</span>
                    <span className="font-semibold text-slate-800">{v}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="bg-rose-50/60 border border-rose-100 rounded-lg p-3">
              <p className="font-black text-rose-700 text-[9.5px] mb-1.5">Información importante</p>
              <p className="text-rose-600 font-medium leading-relaxed">
                Cada receta corresponde a {t.dosePerTake} {t.doseUnit}.
              </p>
              <p className="text-rose-600 font-medium mt-1 leading-relaxed">
                Presenta un QR por cada dispensación.
              </p>
              <p className="text-rose-500 mt-1 leading-relaxed">
                Los QR se activarán al publicar las recetas.
              </p>
            </div>
          </div>

          {/* Recetas list */}
          <div className="px-5 py-3">
            <p className="font-black text-slate-800 text-[9.5px] uppercase tracking-wider mb-2">
              Recetas ({rxList.length} recetas)
            </p>
            <div className="space-y-2">
              {pageRx.map((rx) => (
                <div
                  key={rx.number}
                  className="flex items-center justify-between gap-3 bg-slate-50/60 border border-slate-100 rounded-lg px-3 py-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-black text-slate-800 text-[10px] shrink-0">{rx.number}</span>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-700 m-0">
                        Disponible desde: <span className="text-slate-900">{formatDate(rx.availableFrom, 'short')}</span>
                      </p>
                      <p className="text-slate-500 m-0 font-medium truncate">
                        {t.medicationName.toUpperCase()}, {rx.dose.toUpperCase()}.{' '}
                        {t.frequency}. {t.route.toUpperCase()} (1 envase)
                      </p>
                    </div>
                  </div>
                  <QrPlaceholder />
                </div>
              ))}
            </div>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-5 py-3 border-t border-slate-200 bg-slate-50/40">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-30 transition-colors cursor-pointer"
            >
              <ChevronLeft size={13} />
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i + 1}
                  type="button"
                  onClick={() => setPage(i + 1)}
                  className={`w-6 h-6 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    page === i + 1
                      ? 'bg-rose-500 text-white'
                      : 'text-slate-500 hover:bg-slate-100'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-30 transition-colors cursor-pointer"
            >
              <ChevronRight size={13} />
            </button>
            <span className="text-[10px] text-slate-400 font-medium ml-2">
              Mostrando hoja {page} de {totalPages}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
