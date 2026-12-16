'use client'

import { useState, useEffect } from 'react'
import { Sparkles, ChevronLeft, Clock, Utensils } from 'lucide-react'
import { PetRecipeDetail, type PetRecipe } from './PetRecipeDetail'

const SPECIES_LABELS: Record<string, string> = {
  dog: 'Perro',
  cat: 'Gato',
  bird: 'Ave',
  rabbit: 'Conejo',
  other: 'Mascota',
}

export function PetRecetasTab({
  petId,
  petName,
  petSpecies,
}: {
  petId: string
  petName: string
  petSpecies: string
}) {
  const [recipes, setRecipes] = useState<PetRecipe[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeType, setActiveType] = useState<'comida_natural' | 'snack' | 'tips'>('comida_natural')
  const [selected, setSelected] = useState<PetRecipe | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [isForcedRefresh, setIsForced] = useState(false)
  const [isCached, setIsCached] = useState(false)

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
        if ((err as { name?: string })?.name !== 'AbortError') setError('Error de conexión')
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
          setIsForced(false)
        }
      })

    return () => controller.abort()
  }, [petId, refreshKey, isForcedRefresh])

  if (selected) return <PetRecipeDetail recipe={selected} onBack={() => setSelected(null)} />

  const speciesLabel = SPECIES_LABELS[petSpecies] ?? 'Mascota'
  const filtered = recipes.filter(r => r.type === activeType)

  if (loading) {
    return (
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
        {[0, 1, 2].map(i => (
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
  }

  if (error) {
    return (
      <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-vp-white">
        <div className="flex justify-center mb-2">
          <Sparkles size={28} strokeWidth={1.5} className="text-vp-muted" />
        </div>
        <p className="text-[14px] text-vp-muted m-[0_0_12px]">{error}</p>
        <button onClick={() => setRefreshKey(k => k + 1)} className="vp-btn vp-btn-primary">
          Reintentar
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="flex items-start justify-between mb-3.5">
        <div>
          <p className="text-[17px] font-extrabold text-vp-ink m-[0_0_3px] font-display">
            Home nutrition para {speciesLabel}
          </p>
          <p className="text-[12px] text-vp-muted m-0">Personalizadas para {petName}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isCached && <span className="text-[11px] font-medium text-vp-muted hidden sm:inline-block">Guardadas</span>}
          <button
            onClick={() => { setIsForced(true); setRefreshKey(k => k + 1) }}
            className="border-[0.5px] border-vp-border-md rounded-lg p-[7px_13px] bg-vp-white text-vp-ink font-semibold text-[12px] cursor-pointer flex items-center gap-1.5 shrink-0 transition-shadow hover:shadow-[0_1px_3px_rgba(0,0,0,.05)]"
          >
            <Sparkles size={13} strokeWidth={2} className="text-vp-info-fg" />Generar nuevas
          </button>
        </div>
      </div>

      <div className="flex bg-vp-surface rounded-xl p-[3px] mb-3.5">
        <button
          className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${
            activeType === 'comida_natural' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'
          }`}
          onClick={() => setActiveType('comida_natural')}
        >
          🍲 Comida natural
        </button>
        <button
          className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${
            activeType === 'snack' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'
          }`}
          onClick={() => setActiveType('snack')}
        >
          🍖 Snacks caseros
        </button>
        <button
          className={`flex-1 border-none rounded-lg p-[9px_8px] font-semibold text-[13px] cursor-pointer transition-colors ${
            activeType === 'tips' ? 'bg-vp-white text-vp-ink shadow-[0_1px_4px_rgba(0,0,0,.08)]' : 'bg-transparent text-vp-muted'
          }`}
          onClick={() => setActiveType('tips')}
        >
          💡 Tips caseros
        </button>
      </div>

      {activeType === 'tips' && (
        <div className="bg-vp-white rounded-2xl p-4 flex flex-col gap-3 border-[0.5px] border-vp-border">
          <p className="m-0 text-[14px] font-bold text-vp-ink">⚠️ Alimentos prohibidos</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">
            Nunca incluyas cebolla, ajo, uvas, pasas, aguacate, chocolate, xilitol ni huesos cocidos. Pueden ser muy tóxicos para tu mascota.
          </p>
          <p className="m-0 text-[14px] font-bold text-vp-ink mt-2">🥩 Proteínas y cocción</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">
            Asegúrate de cocinar bien las carnes (pollo, pavo, ternera) sin sal ni condimentos. Evita el exceso de grasa.
          </p>
          <p className="m-0 text-[14px] font-bold text-vp-ink mt-2">🥕 Verduras recomendadas</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">
            Zanahoria, calabaza, calabacín y judías verdes son excelentes opciones. Hiérvelas o cocínalas al vapor para facilitar su digestión.
          </p>
          <p className="m-0 text-[14px] font-bold text-vp-ink mt-2">⚖️ Transición</p>
          <p className="m-0 text-[13px] text-vp-muted leading-relaxed">
            Si vas a cambiar su dieta habitual por comida casera, hazlo gradualmente durante 7-10 días para evitar problemas gastrointestinales.
          </p>
          <p className="m-0 text-[13px] font-semibold text-vp-info-fg mt-2 bg-vp-info p-[12px_14px] rounded-[10px] leading-snug">
            <Sparkles size={14} className="inline align-text-bottom mr-1.5" strokeWidth={2.5} />
            Recuerda que estas recetas son complementarias. Consulta siempre a tu veterinario antes de cambiar su dieta principal.
          </p>
        </div>
      )}

      {activeType !== 'tips' &&
        (filtered.length === 0 ? (
          <div className="border-[1.5px] border-dashed border-vp-border-md rounded-[18px] p-[48px_24px] text-center bg-vp-white">
            <div className="flex justify-center mb-2">
              <Utensils size={28} strokeWidth={1.5} className="text-vp-muted" />
            </div>
            <p className="text-[14px] text-vp-muted m-0">No hay recetas en esta categoría</p>
          </div>
        ) : (
          filtered.map(r => (
            <button
              key={r.id}
              className="w-full bg-vp-white border-none rounded-[18px] p-[14px] flex items-center gap-3 text-left cursor-pointer font-inherit mb-2 transition-shadow hover:shadow-[0_2px_12px_rgba(0,0,0,.08)]"
              onClick={() => setSelected(r)}
            >
              <div className="w-14 h-14 rounded-2xl bg-vp-coral-soft flex items-center justify-center text-[26px] shrink-0">
                {r.emoji}
              </div>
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
        ))}
    </>
  )
}
