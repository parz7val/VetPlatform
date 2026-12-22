'use client'

import { useState } from 'react'
import PetGallery from '@/components/owner/PetGallery'
import { PawPrint, Calendar, Camera, FileText, ClipboardList, Sparkles, ChevronLeft, Utensils, type LucideIcon } from 'lucide-react'
import { useOwnerPetView } from '@/hooks/useOwnerPetView'
import PetDocsTab from './tabs/PetDocsTab'
import PetHistorialTab from './tabs/PetHistorialTab'
import { PetCitasTab } from './tabs/PetCitasTab'
import { PetRecetasTab } from './tabs/PetRecetasTab'
import type { Pet, PetFile, PetFileWithUrl, RecordWithVet, AppointmentSummary, AssociatedVet, VaccineRows, VaccineAlerts } from '@/types'
import PetHeaderBar from './pets/PetHeaderBar'
import PetInfoCard from './pets/PetInfoCard'
import PetVetAssociatedCard from './pets/PetVetAssociatedCard'
import PetVaccinesTracker from './pets/PetVaccinesTracker'
import LaikaPromoCard from './pets/LaikaPromoCard'

type Tab = 'info' | 'galeria' | 'docs' | 'historial' | 'citas' | 'recetas'

const TABS: { key: Tab; Icon: LucideIcon; label: string }[] = [
  { key: 'info',      Icon: PawPrint,      label: 'Ficha' },
  { key: 'citas',     Icon: Calendar,      label: 'Citas' },
  { key: 'galeria',   Icon: Camera,        label: 'Galería' },
  { key: 'docs',      Icon: FileText,      label: 'Docs' },
  { key: 'historial', Icon: ClipboardList, label: 'Historial' },
  { key: 'recetas',   Icon: Sparkles,      label: 'Home nutrition' },
]

export default function OwnerPetView({
  pet,
  records,
  photos,
  docs,
  appointments,
  assignedVet,
  vaccineRows,
  vaccineAlerts,
}: {
  pet: Pet
  records: RecordWithVet[]
  photos: PetFileWithUrl[]
  docs: PetFile[]
  appointments: AppointmentSummary[]
  assignedVet: AssociatedVet | null
  vaccineRows: VaccineRows
  vaccineAlerts: VaccineAlerts
}) {
  const { tab, setTab } = useOwnerPetView()
  const [isEditing, setIsEditing] = useState(false)

  const handleDeletePet = async () => {
    if (confirm(`¿Estás seguro de que deseas eliminar el perfil de ${pet.name}? Esta acción no se puede deshacer.`)) {
      try {
        const res = await fetch(`/api/owner/pets/${pet.id}`, {
          method: 'DELETE',
          credentials: 'include',
        })
        if (res.ok) {
          window.location.href = '/owner/dashboard'
        } else {
          alert('Ocurrió un error al intentar eliminar la mascota')
        }
      } catch {
        alert('Error de conexión')
      }
    }
  }

  if (tab !== 'info') {
    return (
      <>
        <div className="pet-subtab-header-container">
          <div className="pet-subtab-header">
            <button onClick={() => setTab('info')} className="pet-subtab-back-btn" type="button">
              <ChevronLeft size={18} strokeWidth={2.5} />
              <span>Volver al perfil</span>
            </button>
            <h2 className="pet-subtab-title">{TABS.find(t => t.key === tab)?.label}</h2>
          </div>
        </div>

        <div className="min-h-[100svh] flex flex-col md:min-h-screen md:max-w-[960px] md:mx-auto md:px-6 p-[14px] md:p-[24px_0]">
          <div className="bg-vp-white rounded-2xl border border-vp-border p-[20px] md:p-[24px]">
            {tab === 'galeria'   && <PetGallery petId={pet.id} initialPhotos={photos} />}
            {tab === 'citas'     && <PetCitasTab petName={pet.name} appointments={appointments} />}
            {tab === 'docs'      && <PetDocsTab petId={pet.id} initialDocs={docs} />}
            {tab === 'historial' && <PetHistorialTab records={records} />}
            {tab === 'recetas'   && <PetRecetasTab petId={pet.id} petName={pet.name} petSpecies={pet.species} />}
          </div>
        </div>

        <style>{`
          .pet-subtab-header-container {
            position: sticky; top: 0; z-index: 45;
            background: var(--vp-white);
            border-bottom: var(--vp-border-width) solid var(--vp-border);
            width: 100%;
          }
          .pet-subtab-header {
            display: flex; align-items: center; gap: 16px;
            padding: 12px 16px; max-width: 960px; margin: 0 auto;
            height: 52px; box-sizing: border-box;
          }
          .pet-subtab-back-btn {
            background: var(--vp-coral-soft); color: var(--vp-coral-dark);
            border: none; cursor: pointer; display: flex; align-items: center;
            gap: 4px; padding: 6px 12px; border-radius: var(--vp-r-sm);
            font-family: var(--vp-font-body); font-size: 13px; font-weight: 700;
            transition: background var(--vp-t-fast);
          }
          .pet-subtab-back-btn:hover { background: var(--vp-coral-mid); }
          .pet-subtab-title {
            font-family: var(--vp-font-display); font-size: 16px;
            font-weight: 700; color: var(--vp-ink); margin: 0;
          }
        `}</style>
      </>
    )
  }

  return (
    <>
      <style>{`
        @media (max-width: 767px) {
          .owner-top-header { display: none !important; }
        }
      `}</style>

      <div className="pet-profile-scroll-page">
        <PetHeaderBar
          onEdit={() => setIsEditing(true)}
          onOpenHistorial={() => setTab('historial')}
          onOpenDocs={() => setTab('docs')}
          onOpenGallery={() => setTab('galeria')}
          onOpenRecipes={() => setTab('recetas')}
          onDelete={handleDeletePet}
        />

        <div className="pet-profile-content-container">
          <div className="pet-profile-left-col">
            <PetInfoCard pet={pet} isEditing={isEditing} setIsEditing={setIsEditing} />
          </div>

          <div className="pet-profile-right-col">
            <PetVetAssociatedCard vet={assignedVet} petId={pet.id} />
            <PetVaccinesTracker
              records={records}
              species={pet.species}
              petId={pet.id}
              initialRows={vaccineRows}
              vaccineAlerts={vaccineAlerts}
            />

            <div className="grid grid-cols-3 gap-3 w-full">
              <button
                onClick={() => setTab('docs')}
                className="bg-white border-0 rounded-2xl p-4 flex flex-col items-center text-center cursor-pointer shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--vp-success)] flex items-center justify-center text-[var(--vp-success-fg)]">
                  <FileText size={22} />
                </div>
                <span className="text-sm font-bold text-vp-ink mt-3 mb-1">Documentos</span>
                <span className="text-[11px] text-vp-muted leading-tight">Archivos y certificados</span>
              </button>

              <button
                onClick={() => setTab('recetas')}
                className="bg-white border-0 rounded-2xl p-4 flex flex-col items-center text-center cursor-pointer shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--vp-info)] flex items-center justify-center text-[var(--vp-info-fg)]">
                  <Utensils size={22} />
                </div>
                <span className="text-sm font-bold text-vp-ink mt-3 mb-1">Home nutrition</span>
                <span className="text-[11px] text-vp-muted leading-tight">Nutrición y recetas caseras</span>
              </button>

              <button
                onClick={() => setTab('galeria')}
                className="bg-white border-0 rounded-2xl p-4 flex flex-col items-center text-center cursor-pointer shadow-sm hover:shadow-md transition-all active:scale-[0.98]"
              >
                <div className="w-12 h-12 rounded-2xl bg-[var(--vp-warning)] flex items-center justify-center text-[var(--vp-warning-fg)]">
                  <Camera size={22} />
                </div>
                <span className="text-sm font-bold text-vp-ink mt-3 mb-1">Fotos</span>
                <span className="text-[11px] text-vp-muted leading-tight">Galería de fotos</span>
              </button>
            </div>

            <LaikaPromoCard petName={pet.name} />
          </div>
        </div>
      </div>

      <style>{`
        .pet-profile-scroll-page { min-height: 100vh; background: var(--vp-bg); width: 100%; }
        .pet-profile-content-container {
          display: flex; flex-direction: column; gap: 16px;
          max-width: 960px; margin: 0 auto; padding: 16px; box-sizing: border-box;
        }
        .pet-profile-left-col { width: 100%; }
        .pet-profile-right-col { width: 100%; display: flex; flex-direction: column; gap: 16px; }
        @media (min-width: 768px) {
          .pet-profile-content-container {
            display: grid; grid-template-columns: 340px 1fr; gap: 24px; padding: 24px 0;
          }
        }
      `}</style>
    </>
  )
}
