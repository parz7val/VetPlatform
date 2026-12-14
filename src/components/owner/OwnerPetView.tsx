'use client'

import { useState, useEffect } from 'react'
import PetGallery from '@/components/owner/PetGallery'
import { PawPrint, Calendar, Camera, FileText, ClipboardList, Video, MapPin, Sparkles, ChevronLeft, Star, Clock, Utensils, type LucideIcon } from 'lucide-react'
import VideoCallRoom from '@/components/video/VideoRoom'
import { classifyForOwner } from '@/lib/appointments/owner-classify'
import { timeToMinutes } from '@/lib/utils/time'
import { formatDate } from '@/lib/utils/date'
import { useOwnerPetView } from '@/hooks/useOwnerPetView'
import PetDocsTab from './tabs/PetDocsTab'
import PetHistorialTab from './tabs/PetHistorialTab'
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

export default function OwnerPetView({ pet, records, photos, docs, appointments, assignedVet, vaccineRows, vaccineAlerts }: {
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
          credentials: 'include'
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
        {/* Sub-tab view header */}
        <div className="pet-subtab-header-container">
          <div className="pet-subtab-header">
            <button 
              onClick={() => setTab('info')}
              className="pet-subtab-back-btn"
              type="button"
            >
              <ChevronLeft size={18} strokeWidth={2.5} />
              <span>Volver al perfil</span>
            </button>
            <h2 className="pet-subtab-title">
              {TABS.find(t => t.key === tab)?.label}
            </h2>
          </div>
        </div>

        <div className="min-h-[100svh] flex flex-col md:min-h-screen md:max-w-[960px] md:mx-auto md:px-6 p-[14px] md:p-[24px_0]">
          <div className="bg-vp-white rounded-2xl border border-vp-border p-[20px] md:p-[24px]">
            {tab === 'galeria'  && <PetGallery petId={pet.id} initialPhotos={photos} />}
            {tab === 'citas'    && <CitasTab petName={pet.name} appointments={appointments} />}
            {tab === 'docs'     && <PetDocsTab petId={pet.id} initialDocs={docs} />}
            {tab === 'historial'&& <PetHistorialTab records={records} />}
            {tab === 'recetas'  && <RecetasTab petId={pet.id} petName={pet.name} petSpecies={pet.species} />}
          </div>
        </div>

        <style>{`
          .pet-subtab-header-container {
            position: sticky;
            top: 0;
            z-index: 45;
            background: var(--vp-white);
            border-bottom: var(--vp-border-width) solid var(--vp-border);
            width: 100%;
          }
          .pet-subtab-header {
            display: flex;
            align-items: center;
            gap: 16px;
            padding: 12px 16px;
            max-width: 960px;
            margin: 0 auto;
            height: 52px;
            box-sizing: border-box;
          }
          .pet-subtab-back-btn {
            background: var(--vp-coral-soft);
            color: var(--vp-coral-dark);
            border: none;
            cursor: pointer;
            display: flex;
            align-items: center;
            gap: 4px;
            padding: 6px 12px;
            border-radius: var(--vp-r-sm);
            font-family: var(--vp-font-body);
            font-size: 13px;
            font-weight: 700;
            transition: background var(--vp-t-fast);
          }
          .pet-subtab-back-btn:hover {
            background: var(--vp-coral-mid);
          }
          .pet-subtab-title {
            font-family: var(--vp-font-display);
            font-size: 16px;
            font-weight: 700;
            color: var(--vp-ink);
            margin: 0;
          }
        `}</style>
      </>
    )
  }

  return (
    <>
      {/* Hide global top header in mobile */}
      <style>{`
        @media (max-width: 767px) {
          .owner-top-header { display: none !important; }
        }
      `}</style>

      <div className="pet-profile-scroll-page">
        {/* Custom Header Bar */}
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
            <PetInfoCard 
              pet={pet} 
              isEditing={isEditing} 
              setIsEditing={setIsEditing} 
            />
          </div>
          
          <div className="pet-profile-right-col">
            {/* Veterinario Asociado */}
            <PetVetAssociatedCard 
              vet={assignedVet} 
              petId={pet.id} 
            />

            {/* Vacunas Tracker */}
            <PetVaccinesTracker 
              records={records} 
              species={pet.species} 
              petId={pet.id}
              initialRows={vaccineRows}
              vaccineAlerts={vaccineAlerts}
            />

            {/* Acciones Rápidas (Documentos, Recetas, Fotos) */}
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

            {/* Laika smart collar promo banner */}
            <LaikaPromoCard 
              petName={pet.name} 
            />
          </div>
        </div>
      </div>

      <style>{`
        .pet-profile-scroll-page {
          min-height: 100vh;
          background: var(--vp-bg);
          width: 100%;
        }
        .pet-profile-content-container {
          display: flex;
          flex-direction: column;
          gap: 16px;
          max-width: 960px;
          margin: 0 auto;
          padding: 16px;
          box-sizing: border-box;
        }
        .pet-profile-left-col {
          width: 100%;
        }
        .pet-profile-right-col {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        
        @media (min-width: 768px) {
          .pet-profile-content-container {
            display: grid;
            grid-template-columns: 340px 1fr;
            gap: 24px;
            padding: 24px 0;
          }
        }
      `}</style>
    </>
  )
}

/* ── Sub-componentes ── */



const APPT_STATUS: Record<string, { label: string; bg: string; color: string }> = {
  pending:   { label: 'Pendiente',  bg: 'var(--vp-warning)', color: 'var(--vp-warning-fg)' },
  confirmed: { label: 'Confirmada', bg: 'var(--vp-success)', color: 'var(--vp-success-fg)' },
  cancelled: { label: 'Cancelada',  bg: 'var(--vp-danger)',  color: 'var(--vp-danger-fg)'  },
  completed: { label: 'Completada', bg: 'var(--vp-info)',    color: 'var(--vp-info-fg)'    },
  expired:   { label: 'Expirada',   bg: 'var(--vp-surface-muted, #f1f5f9)', color: 'var(--vp-muted, #64748b)' },
}

function CitasTab({ petName, appointments }: {
  petName: string; appointments: AppointmentSummary[]
}) {
  // Classify with the shared helper so the same row never shows up on
  // both lists (and so a confirmed-but-past slot lands in history even
  // though its DB status is still 'confirmed').
  const upcoming: AppointmentSummary[] = []
  const past:     AppointmentSummary[] = []
  for (const a of appointments) {
    const statusClass = classifyForOwner(a)
    if (statusClass === 'past' || statusClass === 'expired') past.push(a)
    else                                                      upcoming.push(a)
  }
  // Past appointments — most recent first; upcoming — earliest first.
  past.sort((x, y) => {
    const dateComp = (y.appointment_date || '').localeCompare(x.appointment_date || '')
    if (dateComp !== 0) return dateComp
    return timeToMinutes(y.appointment_time) - timeToMinutes(x.appointment_time)
  })
  upcoming.sort((x, y) => {
    const dateComp = (x.appointment_date || '').localeCompare(y.appointment_date || '')
    if (dateComp !== 0) return dateComp
    return timeToMinutes(x.appointment_time) - timeToMinutes(y.appointment_time)
  })

  return (
    <>
      {/* Past appointments header */}
      <PastAppointmentsList items={past} />

      {/* Section label before scheduled appointments */}
      <p className="vp-label mb-2.5 mx-[2px]">
        Mis citas
      </p>

      {upcoming.length > 0 && (
        <div className="mb-2.5">
          {upcoming.map(a => {
            const st = APPT_STATUS[a.status] ?? APPT_STATUS.pending
              const cleanDate = (a.appointment_date || '').split('T')[0]
              const dateLabel = formatDate(cleanDate, { customOptions: { weekday: 'short', day: 'numeric', month: 'short' } }) || cleanDate
              const timeFormatted = (a.appointment_time || '').slice(0, 5)
              return (
                <div
                  key={a.id}
                  className="bg-vp-white rounded-2xl p-[14px_16px] mb-2.5 border border-vp-border shadow-[0_1px_4px_rgba(0,0,0,.05)]"
                >
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5">
                    {a.is_virtual
                      ? <Video size={13} strokeWidth={2} style={{ color: '#6366f1' }} />
                      : <MapPin size={13} strokeWidth={2} style={{ color: 'var(--vp-coral)' }} />
                    }
                    <span className="text-[13px] font-bold text-vp-ink">{dateLabel}</span>
                  </div>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-[20px]" style={{ background: st.bg, color: st.color }}>
                    {st.label}
                  </span>
                </div>
                <p className="text-[12px] text-vp-muted m-[0_0_4px]">
                  {timeFormatted} · {a.is_virtual ? 'Videollamada' : 'Presencial'}
                </p>
                <p className="text-[13px] text-vp-ink m-[0_0_10px] leading-relaxed">{a.reason}</p>
                {a.is_virtual && a.status === 'confirmed' && (
                  <VideoCallRoom
                    appointmentId={a.id}
                    petName={petName}
                    dateLabel={`${dateLabel} · ${timeFormatted}`}
                    isVideo={a.is_virtual || a.modality === 'videollamada'}
                  />
                )}
                {a.status === 'pending' && a.is_virtual && (
                  <p className="text-[11px] text-[#6366f1] m-0">
                    El enlace de videollamada estará disponible cuando la clínica confirme la cita.
                  </p>
                )}
                {a.notes && (
                  <p className="text-[12px] text-vp-success-fg italic mt-1.5 mb-0">
                    Nota del veterinario: {a.notes}
                  </p>
                )}
              </div>
            )
          })}
        </div>
      )}

      {appointments.length === 0 && (
        <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-vp-white">
          <div className="flex justify-center mb-2"><Calendar size={28} strokeWidth={1.5} className="text-vp-muted" /></div>
          <p className="text-[14px] text-vp-muted m-0">Sin citas registradas</p>
        </div>
      )}
    </>
  )
}

/* ── RecetasTab ── */

type PetRecipe = {
  id: string
  title: string
  subtitle: string
  type: 'comida_natural' | 'snack'
  prep_time: number
  rating: number
  emoji: string
  ingredients: string[]
  preparation: string[]
  nutritional_tip: string
}

const SPECIES_LABELS: Record<string, string> = { dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Mascota' }

function RecipeDetail({ recipe, onBack }: { recipe: PetRecipe; onBack: () => void }) {
  const [activeTab, setActiveTab] = useState<'ingredients' | 'preparation'>('ingredients')
  return (
    <>
      <button onClick={onBack}
        className="border-none bg-transparent cursor-pointer flex items-center gap-1.5 text-vp-coral font-semibold text-[14px] p-0 pb-4 -ml-0.5">
        <ChevronLeft size={18} strokeWidth={2.5} />Volver
      </button>

      {/* Header */}
      <div className="flex gap-3.5 items-start mb-5">
        <div className="w-[72px] h-[72px] rounded-[18px] bg-vp-coral-soft flex items-center justify-center text-[36px] shrink-0">
          {recipe.emoji}
        </div>
        <div className="flex-1">
          <p className="text-[17px] font-extrabold text-vp-ink m-[0_0_4px] font-display leading-tight">{recipe.title}</p>
          <p className="text-[13px] text-vp-muted m-[0_0_8px] leading-snug">{recipe.subtitle}</p>
          <div className="flex items-center gap-2.5">
            <span className="flex items-center gap-1 text-[12px] text-vp-muted font-semibold">
              <Clock size={13} strokeWidth={2} />{recipe.prep_time} min
            </span>
            <span className="flex gap-px">
              {[1,2,3,4,5].map(s => (
                <Star key={s} size={13} strokeWidth={0} fill={s <= recipe.rating ? '#FBBF24' : '#E5E7EB'} />
              ))}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex bg-vp-surface rounded-xl p-[3px] mb-3.5">
        <button className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${activeTab === 'ingredients' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'}`}
          onClick={() => setActiveTab('ingredients')}>Ingredientes</button>
        <button className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${activeTab === 'preparation' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'}`}
          onClick={() => setActiveTab('preparation')}>Preparación</button>
      </div>

      <div className="bg-vp-white rounded-2xl p-[14px_16px] mb-1">
        {activeTab === 'ingredients'
          ? recipe.ingredients.map((ing, i) => (
              <div key={i} className={`flex gap-2.5 pb-2.5 mb-[10px] ${i < recipe.ingredients.length - 1 ? 'border-b border-vp-bg' : 'mb-0 !pb-0'}`}>
                <span className="w-2 h-2 rounded-full bg-vp-coral shrink-0 mt-[5px]" />
                <p className="text-[14px] text-vp-ink m-0 leading-relaxed">{ing}</p>
              </div>
            ))
          : recipe.preparation.map((step, i) => (
              <div key={i} className={`flex gap-3 pb-3 mb-[12px] ${i < recipe.preparation.length - 1 ? 'border-b border-vp-bg' : 'mb-0 !pb-0'}`}>
                <span className="w-[22px] h-[22px] rounded-full bg-vp-coral-soft text-vp-coral text-[11px] font-extrabold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <p className="text-[14px] text-vp-ink m-0 leading-relaxed">{step}</p>
              </div>
            ))
        }
      </div>

      {/* Nutritional tip */}
      <div className="bg-[#FFF8E7] rounded-2xl p-[14px_16px] mt-3.5">
        <p className="text-[13px] font-bold text-[#B45309] m-[0_0_6px] flex items-center gap-1.5">💡 Consejo nutricional</p>
        <p className="text-[13px] text-vp-ink leading-relaxed m-0">{recipe.nutritional_tip}</p>
      </div>
    </>
  )
}

function RecetasTab({ petId, petName, petSpecies }: { petId: string; petName: string; petSpecies: string }) {
  const [recipes, setRecipes]           = useState<PetRecipe[]>([])
  const [loading, setLoading]           = useState(true)
  const [error, setError]               = useState('')
  const [activeType, setActiveType]     = useState<'comida_natural' | 'snack' | 'tips'>('comida_natural')
  const [selected, setSelected]         = useState<PetRecipe | null>(null)
  const [refreshKey, setRefreshKey]     = useState(0)
  const [isForcedRefresh, setIsForced]  = useState(false)
  const [isCached, setIsCached]         = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError('')

    const url = isForcedRefresh
      ? `/api/owner/pet-recipes?pet_id=${petId}&refresh=true`
      : `/api/owner/pet-recipes?pet_id=${petId}`

    fetch(url, { credentials: 'include', signal: controller.signal })
      .then(r => r.json())
      .then(d => {
        if (d.recipes) {
          setRecipes(d.recipes)
          setIsCached(Boolean(d.is_cached))
        } else {
          setError(d.error || 'Error al cargar recetas')
        }
      })
      .catch(err => {
        if (err.name !== 'AbortError') setError('Error de conexión')
      })
      .finally(() => {
        setLoading(false)
        setIsForced(false)
      })

    return () => controller.abort()
  }, [petId, refreshKey, isForcedRefresh])

  if (selected) return <RecipeDetail recipe={selected} onBack={() => setSelected(null)} />

  const speciesLabel = SPECIES_LABELS[petSpecies] ?? 'Mascota'
  const filtered = recipes.filter(r => r.type === activeType)

  /* Loading skeleton */
  if (loading) return (
    <>
      <div className="flex items-start justify-between mb-4">
        <div>
          <div className="animate-pulse bg-vp-border rounded-[10px] h-5 w-[180px] mb-2" />
          <div className="animate-pulse bg-vp-border rounded-[10px] h-[13px] w-[220px]" />
        </div>
      </div>
      <p className="text-[12px] text-vp-muted text-center mb-3.5">
        Generando recetas de Home nutrition con IA… puede tardar unos segundos ✨
      </p>
      <div className="flex bg-vp-surface rounded-xl p-[3px] mb-3.5">
        <button className="flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]">🍲 Comida natural</button>
        <button className="flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] bg-transparent text-vp-muted">🍖 Snacks caseros</button>
        <button className="flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] bg-transparent text-vp-muted">💡 Tips caseros</button>
      </div>
      {[0,1,2].map(i => (
        <div key={i} className="bg-vp-white rounded-[18px] p-[14px] mb-2 flex gap-3">
          <div className="animate-pulse bg-vp-border rounded-[14px] w-14 h-14 shrink-0" />
          <div className="flex-1">
            <div className="animate-pulse bg-vp-border rounded-[10px] h-3.5 w-[70%] mb-2" />
            <div className="animate-pulse bg-vp-border rounded-[10px] h-3 w-[90%] mb-1.5" />
            <div className="animate-pulse bg-vp-border rounded-[10px] h-[11px] w-[60px]" />
          </div>
        </div>
      ))}
    </>
  )

  if (error) return (
    <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-vp-white">
      <div className="flex justify-center mb-2"><Sparkles size={28} strokeWidth={1.5} className="text-vp-muted" /></div>
      <p className="text-[14px] text-vp-muted m-[0_0_12px]">{error}</p>
      <button onClick={() => setRefreshKey(k => k + 1)} className="vp-btn vp-btn-primary">
        Reintentar
      </button>
    </div>
  )

  return (
    <>
      {/* Header */}
      <div className="flex items-start justify-between mb-3.5">
        <div>
          <p className="text-[17px] font-extrabold text-vp-ink m-[0_0_3px] font-display">
            Home nutrition para {speciesLabel}
          </p>
          <p className="text-[12px] text-vp-muted m-0">
            Personalizadas para {petName}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isCached && (
            <span className="text-[11px] font-medium text-vp-muted hidden sm:inline-block">
              Guardadas
            </span>
          )}
          <button onClick={() => { setIsForced(true); setRefreshKey(k => k + 1) }}
            className="border-[0.5px] border-vp-border-md rounded-lg p-[7px_13px] bg-vp-white text-vp-ink font-semibold text-[12px] cursor-pointer flex items-center gap-1.5 shrink-0 transition-shadow hover:shadow-[0_1px_3px_rgba(0,0,0,.05)]">
            <Sparkles size={13} strokeWidth={2} className="text-vp-info-fg" />Generar nuevas
          </button>
        </div>
      </div>

      {/* Segmented control */}
      <div className="flex bg-vp-surface rounded-xl p-[3px] mb-3.5">
        <button className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${activeType === 'comida_natural' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'}`}
          onClick={() => setActiveType('comida_natural')}>🍲 Comida natural</button>
        <button className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${activeType === 'snack' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'}`}
          onClick={() => setActiveType('snack')}>🍖 Snacks caseros</button>
        <button className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${activeType === 'tips' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'}`}
          onClick={() => setActiveType('tips')}>💡 Tips caseros</button>
      </div>

      {activeType === 'tips' && (
        <div className="bg-vp-white rounded-2xl p-4 flex flex-col gap-3 border-[0.5px] border-vp-border">
          <p className="m-0 text-[14px] font-bold text-vp-ink">⚠️ Alimentos prohibidos</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">Nunca incluyas cebolla, ajo, uvas, pasas, aguacate, chocolate, xilitol ni huesos cocidos. Pueden ser muy tóxicos para tu mascota.</p>
          
          <p className="m-0 text-[14px] font-bold text-vp-ink mt-2">🥩 Proteínas y cocción</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">Asegúrate de cocinar bien las carnes (pollo, pavo, ternera) sin sal ni condimentos. Evita el exceso de grasa.</p>

          <p className="m-0 text-[14px] font-bold text-vp-ink mt-2">🥕 Verduras recomendadas</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">Zanahoria, calabaza, calabacín y judías verdes son excelentes opciones. Hiérvelas o cocínalas al vapor para facilitar su digestión.</p>

          <p className="m-0 text-[14px] font-bold text-vp-ink mt-2">⚖️ Transición</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">Si vas a cambiar su dieta habitual por comida casera, hazlo gradualmente durante 7-10 días para evitar problemas gastrointestinales.</p>

          <p className="m-0 text-[13px] font-semibold text-vp-info-fg mt-2 bg-vp-info p-[12px_14px] rounded-[10px] leading-snug">
            <Sparkles size={14} className="inline align-text-bottom mr-1.5" strokeWidth={2.5} />
            Recuerda que estas recetas son complementarias. Consulta siempre a tu veterinario antes de cambiar su dieta principal.
          </p>
        </div>
      )}

      {/* Recipe list */}
      {activeType !== 'tips' && (filtered.length === 0
        ? <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-vp-white">
            <div className="flex justify-center mb-2"><Utensils size={28} strokeWidth={1.5} className="text-vp-muted" /></div>
            <p className="text-[14px] text-vp-muted m-0">No hay recetas en esta categoría</p>
          </div>
        : filtered.map(r => (
            <button key={r.id} className="w-full bg-vp-white border-none rounded-[18px] p-[14px] flex items-center gap-3 text-left cursor-pointer font-inherit mb-2 transition-shadow hover:shadow-[0_2px_12px_rgba(0,0,0,.08)]" onClick={() => setSelected(r)}>
              <div className="w-14 h-14 rounded-2xl bg-vp-coral-soft flex items-center justify-center text-[26px] shrink-0">{r.emoji}</div>
              <div className="flex-1 min-w-0">
                <p className="text-[14px] font-bold text-vp-ink m-[0_0_3px] leading-snug">{r.title}</p>
                <p className="text-[12px] text-vp-muted m-[0_0_6px] leading-relaxed">{r.subtitle}</p>
                <span className="flex items-center gap-1 text-[11px] text-vp-muted font-semibold">
                  <Clock size={12} strokeWidth={2} />{r.prep_time} min
                </span>
              </div>
              <ChevronLeft size={18} strokeWidth={2} className="text-vp-hint rotate-180 shrink-0" />
            </button>
          ))
      )}
    </>
  )
}

/* ── Past appointments list (CitasTab — V4 phase 1) ── */

function PastAppointmentsList({ items }: { items: AppointmentSummary[] }) {
  if (items.length === 0) {
    return (
      <div className="mb-6">
        <p className="vp-label mb-2.5 mx-[2px]">Historial de citas</p>
        <div className="bg-vp-white rounded-2xl p-[24px_16px] text-center border border-vp-border">
          <div className="flex justify-center mb-2"><Calendar size={26} strokeWidth={1.5} className="text-vp-muted" /></div>
          <p className="text-[13px] text-vp-muted m-0">Aún no hay citas pasadas para esta mascota</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mb-6">
      <p className="vp-label mb-2.5 mx-[2px]">Historial de citas</p>
      {items.map(a => {
        // Confirmed-but-past slots are visually labelled "Realizada" so
        // the owner sees them as events that happened, regardless of
        // whether the vet has marked them 'completed' yet.
        const baseStatus = a.status === 'confirmed' ? 'completed' : a.status
        const st = APPT_STATUS[baseStatus] ?? APPT_STATUS.completed
        return (
          <div key={a.id} className="bg-vp-white rounded-2xl p-[12px_16px] mb-2 border border-vp-border opacity-85">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[13px] font-semibold text-vp-ink">
                {formatDate((a.appointment_date || '').split('T')[0], 'medium') || (a.appointment_date || '')}
                {' · ' + (a.appointment_time || '').slice(0, 5)}
              </span>
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-[20px]" style={{ background: st.bg, color: st.color }}>
                {st.label}
              </span>
            </div>
            <p className="text-[12px] text-vp-muted m-0">
              {a.is_virtual ? 'Videollamada' : 'Presencial'}{a.reason ? ' · ' + a.reason : ''}
            </p>
            {a.cancellation_reason && (
              <p className="text-[11px] text-vp-danger-fg mt-1 mb-0">Motivo: {a.cancellation_reason}</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

