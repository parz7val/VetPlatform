'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronRight, ChevronDown, Plus, Building } from 'lucide-react'
import PetSelectorModal from './PetSelectorModal'
import { parseSafeDate } from '@/lib/utils/date'

export type DashboardPet = {
  id: string
  name: string
  species: string
  breed: string | null
  birth_date: string | null
  weight: number | null
  photo_url: string | null
  gender: string | null
  neutered: boolean | null
  clinics?: {
    id: string
    name: string
    slug: string
  } | null
  assigned_vet?: {
    id: string
    full_name: string
    avatar_url: string | null
    is_available?: boolean | null
  } | null
}

const SPECIES_LABEL: Record<string, string> = {
  dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Otro',
}

function calcAge(birthDate: string | null): string {
  if (!birthDate) return '—'
  const birth = parseSafeDate(birthDate)
  if (!birth) return '—'
  const now   = new Date()
  const totalMonths = (now.getFullYear() - birth.getFullYear()) * 12 + (now.getMonth() - birth.getMonth())
  if (totalMonths < 1) return 'Recién nacido'
  if (totalMonths < 12) return `${totalMonths} meses`
  const years  = Math.floor(totalMonths / 12)
  const months = totalMonths % 12
  if (months === 0) return `${years} año${years > 1 ? 's' : ''}`
  return `${years} año${years > 1 ? 's' : ''}, ${months} m`
}

function profileCompleteness(pet: DashboardPet): number {
  const fields = [pet.breed, pet.birth_date, pet.weight, pet.photo_url, pet.gender]
  return Math.round((fields.filter(Boolean).length / fields.length) * 100)
}

export default function PetSummaryWidget({
  pets,
  appointmentCount,
  selectedId,
  onSelect,
}: {
  pets: DashboardPet[]
  appointmentCount: number
  selectedId?: string
  onSelect?: (id: string) => void
}) {
  const [internalId, setInternalId] = useState(pets[0]?.id ?? '')
  const [modalOpen, setModalOpen] = useState(false)
  const activeId = selectedId ?? internalId
  const selected = pets.find(p => p.id === activeId) ?? pets[0]

  if (!selected) {
    return (
      <div className="vp-summary-card vp-summary-empty">
        <p style={{ fontFamily: 'var(--vp-font-display)', fontSize: 17, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
          Aún no tienes mascotas
        </p>
        <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: '0 0 14px' }}>
          Registra a tu compañero para usar el dashboard
        </p>
        <Link href="/owner/pets/new" className="vp-summary-cta">
          Añadir mascota
        </Link>

        <style>{`
          .vp-summary-card {
            background: var(--vp-white);
            border-radius: 18px;
            padding: 20px;
            border: none;
            box-shadow: var(--vp-shadow-sm);
          }
          .vp-summary-empty { text-align: center; padding: 40px 20px; }
          .vp-summary-cta {
            display: inline-flex; align-items: center; justify-content: center;
            padding: 10px 20px; border-radius: 12px;
            background: var(--vp-coral); color: #fff;
            text-decoration: none; font-size: 14px; font-weight: 700;
            font-family: var(--vp-font-body);
          }
        `}</style>
      </div>
    )
  }

  const completeness = profileCompleteness(selected)
  const completeColor = completeness >= 80 ? 'var(--vp-success-fg)' : 'var(--vp-warning-fg)'

  const handleChange = (id: string) => {
    setInternalId(id)
    onSelect?.(id)
  }

  return (
    <>
      <div className="vp-summary-card">
        <div className="vp-summary-head">
          <span className="vp-summary-label">Mi mascota</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>

            {/* 2–4 mascotas: pills con nombres */}
            {pets.length >= 2 && pets.length <= 4 && (
              <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {pets.map(p => (
                  <button
                    key={p.id}
                    onClick={() => handleChange(p.id)}
                    aria-pressed={p.id === activeId}
                    className={`vp-summary-tab${p.id === activeId ? ' vp-summary-tab-active' : ''}`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            )}

            {/* 5+ mascotas: botón compacto que abre el modal */}
            {pets.length > 4 && (
              <button
                onClick={() => setModalOpen(true)}
                className="vp-summary-select-btn"
                aria-haspopup="dialog"
              >
                {selected.name}
                <ChevronDown size={12} strokeWidth={2.5} />
              </button>
            )}

            <Link
              href="/owner/pets/new"
              aria-label="Añadir mascota"
              className="vp-summary-add-btn"
            >
              <Plus size={14} strokeWidth={2.5} />
            </Link>
          </div>
        </div>

        <div className="vp-summary-main">
          <div className="vp-summary-avatar">
            {selected.photo_url
              ? <img src={selected.photo_url} alt={selected.name} />
              : <span>{selected.name[0]?.toUpperCase()}</span>
            }
          </div>

          <div className="vp-summary-info">
            <p className="vp-summary-name">{selected.name}</p>
            <p className="vp-summary-sub">
              {SPECIES_LABEL[selected.species] ?? selected.species}
              {selected.breed ? ` · ${selected.breed}` : ''}
            </p>

            <div className="vp-summary-pills">
              <div className="vp-summary-pill">
                <span className="vp-summary-pill-label">Edad</span>
                <span className="vp-summary-pill-value">{calcAge(selected.birth_date)}</span>
              </div>
              <div className="vp-summary-pill">
                <span className="vp-summary-pill-label">Peso</span>
                <span className="vp-summary-pill-value">{selected.weight ? `${selected.weight} kg` : '—'}</span>
              </div>
            </div>
          </div>
        </div>

        {(() => {
          const clinic = selected.clinics
          if (!clinic) {
            return (
              <div className="vp-summary-clinic" style={{ borderStyle: 'dashed', background: 'transparent' }}>
                <div className="vp-summary-clinic-icon" style={{ background: 'var(--vp-surface-dark, #f1f5f9)', color: 'var(--vp-muted)' }}>
                  <Building size={16} />
                </div>
                <div className="vp-summary-clinic-info">
                  <span className="vp-summary-clinic-label">Sin veterinaria asignada</span>
                  <span className="vp-summary-clinic-name" style={{ color: 'var(--vp-muted)', fontWeight: 500 }}>Vincular clínica</span>
                </div>
                <Link href={`/directorio?pet_id=${selected.id}`} className="vp-summary-clinic-link" style={{ color: 'var(--vp-ink)' }}>
                  Buscar
                </Link>
              </div>
            );
          }
          return (
            <div className="vp-summary-clinic">
              <div className="vp-summary-clinic-icon">
                <Building size={16} />
              </div>
              <div className="vp-summary-clinic-info">
                <span className="vp-summary-clinic-label">Veterinaria asignada</span>
                <span className="vp-summary-clinic-name">{clinic.name}</span>
              </div>
              <Link href={`/directorio/clinicas/${clinic.slug}`} className="vp-summary-clinic-link">
                Ver perfil
              </Link>
            </div>
          );
        })()}

        <div className="vp-summary-stats">
          <div className="vp-summary-stat">
            <p className="vp-summary-stat-value">{pets.length}</p>
            <p className="vp-summary-stat-label">Mascotas</p>
          </div>
          <div className="vp-summary-stat">
            <p className="vp-summary-stat-value">{appointmentCount}</p>
            <p className="vp-summary-stat-label">Citas activas</p>
          </div>
          <div className="vp-summary-stat">
            <p className="vp-summary-stat-value" style={{ color: completeColor }}>
              {completeness}%
            </p>
            <p className="vp-summary-stat-label">Perfil</p>
          </div>
        </div>

        {completeness < 80 && (
          <p className="vp-summary-warn">
            <span style={{ color: completeColor, fontSize: 18, lineHeight: 1 }}>●</span>
            <span>Completa el perfil para mejores recomendaciones</span>
          </p>
        )}

        <Link href={`/owner/pets/${selected.id}`} className="vp-summary-cta">
          Ver perfil completo
          <ChevronRight size={16} strokeWidth={2.5} />
        </Link>

        <style>{`
          .vp-summary-card {
            background: var(--vp-white);
            border-radius: 20px;
            padding: 20px;
            border: 0.5px solid var(--vp-border);
            box-shadow: var(--vp-shadow-sm);
          }
          .vp-summary-head {
            display: flex; justify-content: space-between; align-items: center;
            margin-bottom: 14px;
          }
          .vp-summary-label {
            font-family: var(--vp-font-body);
            font-size: 11px; font-weight: 700; color: var(--vp-muted);
            text-transform: uppercase; letter-spacing: .07em;
          }
          .vp-summary-tab {
            font-family: var(--vp-font-body);
            font-size: 12px; font-weight: 600;
            padding: 5px 11px; border-radius: 999px;
            border: 0.5px solid var(--vp-border);
            background: var(--vp-surface); color: var(--vp-muted);
            cursor: pointer; transition: all .15s;
            white-space: nowrap;
          }
          .vp-summary-tab-active {
            border-color: var(--vp-coral);
            background: var(--vp-coral-soft); color: var(--vp-coral);
          }
          .vp-summary-select-btn {
            font-family: var(--vp-font-body);
            font-size: 13px; font-weight: 600; color: var(--vp-ink);
            background: var(--vp-surface);
            border: 0.5px solid var(--vp-border);
            border-radius: 10px;
            padding: 6px 10px;
            cursor: pointer;
            display: inline-flex; align-items: center; gap: 5px;
          }
          .vp-summary-add-btn {
            display: inline-flex; align-items: center; justify-content: center;
            width: 30px; height: 30px; border-radius: 8px;
            background: var(--vp-coral-soft); color: var(--vp-coral);
            text-decoration: none;
            transition: background .15s;
            flex-shrink: 0;
          }
          .vp-summary-add-btn:hover { background: var(--vp-coral-mid); }
          .vp-summary-main {
            display: flex; gap: 14px; align-items: flex-start;
          }
          .vp-summary-avatar {
            width: 76px; height: 76px; border-radius: 18px;
            overflow: hidden;
            background: var(--vp-coral-soft);
            flex-shrink: 0;
            display: flex; align-items: center; justify-content: center;
            font-family: var(--vp-font-display);
            font-size: 32px; font-weight: 700;
            color: var(--vp-coral);
          }
          .vp-summary-avatar img {
            width: 100%; height: 100%; object-fit: cover;
          }
          .vp-summary-info { flex: 1; min-width: 0; }
          .vp-summary-name {
            font-family: var(--vp-font-display);
            font-size: 22px; font-weight: 700; color: var(--vp-ink);
            margin: 0 0 2px;
            letter-spacing: -0.01em;
          }
          .vp-summary-sub {
            font-family: var(--vp-font-body);
            font-size: 13px; color: var(--vp-muted);
            margin: 0;
          }
          .vp-summary-pills {
            display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px;
          }
          .vp-summary-pill {
            background: var(--vp-surface);
            border-radius: 10px;
            padding: 5px 10px;
          }
          .vp-summary-pill-label {
            font-family: var(--vp-font-body);
            font-size: 11px; color: var(--vp-muted);
            margin-right: 4px;
          }
          .vp-summary-pill-value {
            font-family: var(--vp-font-body);
            font-size: 13px; font-weight: 700; color: var(--vp-ink);
          }
          .vp-summary-clinic {
            margin-top: 16px;
            display: flex; align-items: center; gap: 12px;
            padding: 12px 14px;
            background: var(--vp-surface);
            border-radius: 14px;
            border: 0.5px solid var(--vp-border);
          }
          .vp-summary-clinic-icon {
            width: 32px; height: 32px; border-radius: 10px;
            background: var(--vp-coral-soft); color: var(--vp-coral);
            display: flex; align-items: center; justify-content: center;
            flex-shrink: 0;
          }
          .vp-summary-clinic-info { flex: 1; min-width: 0; }
          .vp-summary-clinic-label {
            display: block; font-family: var(--vp-font-body);
            font-size: 11px; color: var(--vp-muted); margin-bottom: 2px;
          }
          .vp-summary-clinic-name {
            display: block; font-family: var(--vp-font-body);
            font-size: 14px; font-weight: 600; color: var(--vp-ink);
            white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
          }
          .vp-summary-clinic-link {
            font-family: var(--vp-font-body);
            font-size: 13px; font-weight: 600; color: var(--vp-coral);
            text-decoration: none;
            padding: 6px 12px; border-radius: 8px;
            background: var(--vp-white);
            border: none;
            box-shadow: var(--vp-shadow-xs);
            transition: all .15s;
          }
          .vp-summary-clinic-link:hover {
            background: var(--vp-coral-soft);
          }
          .vp-summary-stats {
            display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px;
            margin-top: 16px;
            padding-top: 14px;
            border-top: 0.5px solid var(--vp-border);
          }
          .vp-summary-stat { text-align: center; }
          .vp-summary-stat-value {
            font-family: var(--vp-font-display);
            font-size: 22px; font-weight: 700; color: var(--vp-ink);
            margin: 0;
            letter-spacing: -0.01em;
          }
          .vp-summary-stat-label {
            font-family: var(--vp-font-body);
            font-size: 11px; color: var(--vp-muted);
            margin: 2px 0 0;
          }
          .vp-summary-warn {
            margin: 12px 0 0;
            padding: 10px 12px;
            background: var(--vp-warning);
            border-radius: 10px;
            font-family: var(--vp-font-body);
            font-size: 12px; color: var(--vp-warning-fg);
            display: flex; align-items: center; gap: 8px;
          }
          .vp-summary-cta {
            margin-top: 14px;
            display: flex; align-items: center; justify-content: center; gap: 4px;
            padding: 12px;
            background: var(--vp-coral); color: #fff;
            border-radius: 12px;
            text-decoration: none;
            font-family: var(--vp-font-body);
            font-size: 14px; font-weight: 700;
            transition: background .15s;
          }
          .vp-summary-cta:hover { background: var(--vp-coral-dark); }
        `}</style>
      </div>

      {modalOpen && (
        <PetSelectorModal
          pets={pets}
          actionLabel="Cambiar mascota"
          onSelect={id => { handleChange(id); setModalOpen(false) }}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  )
}
