'use client'

import { Search, ChevronDown, ChevronLeft, ChevronRight, Star, StarOff } from 'lucide-react'
import Link from 'next/link'
import type { OwnerWithData } from '@/app/vet/(protected)/patients/page'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { formatDate as formatUtilDate } from '@/lib/utils/date'

const SPECIES_OPTIONS = [
  { value: 'all',    label: 'Todas las especies' },
  { value: 'dog',    label: 'Perros' },
  { value: 'cat',    label: 'Gatos' },
  { value: 'bird',   label: 'Aves' },
  { value: 'rabbit', label: 'Conejos' },
  { value: 'other',  label: 'Otros' },
]

function formatDate(iso: string | null) {
  return formatUtilDate(iso, { customOptions: { day: '2-digit', month: 'short', year: 'numeric' } }, '—')
}

function OwnerAvatar({ name, avatarUrl, size = 40 }: { name: string | null; avatarUrl: string | null; size?: number }) {
  const initials = (name ?? 'P')[0]?.toUpperCase() ?? 'P'
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%', flexShrink: 0,
      background: avatarUrl ? 'transparent' : 'var(--vp-coral-soft)',
      color: 'var(--vp-coral)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 700, fontSize: Math.round(size * 0.38),
      fontFamily: 'var(--vp-font-body)',
      overflow: 'hidden',
      border: '2px solid var(--vp-border)',
    }}>
      {avatarUrl
        ? <img src={avatarUrl} alt={name ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : initials
      }
    </div>
  )
}

type Props = {
  owners: OwnerWithData[]
  totalCount: number
  selectedOwnerId: string | null
  onSelect: (id: string) => void
  search: string
  onSearch: (v: string) => void
  speciesFilter: string
  onSpeciesFilter: (v: string) => void
  affiliationFilter: 'all' | 'affiliated'
  onAffiliationFilter: (v: 'all' | 'affiliated') => void
  currentPage: number
  totalPages: number
  pageSize: number
  onPageChange: (p: number) => void
  onToggleAffiliate: (ownerId: string, currently: boolean) => Promise<void>
}

export default function PatientListPanel({
  owners,
  totalCount,
  selectedOwnerId,
  onSelect,
  search,
  onSearch,
  speciesFilter,
  onSpeciesFilter,
  affiliationFilter,
  onAffiliationFilter,
  currentPage,
  totalPages,
  pageSize,
  onPageChange,
  onToggleAffiliate,
}: Props) {
  const startIdx = (currentPage - 1) * pageSize + 1
  const endIdx = Math.min(currentPage * pageSize, totalCount)

  return (
    <>
      <style>{`
        .ppl-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 18px;
          overflow: hidden;
        }
        .ppl-toolbar {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
          padding: 14px 20px;
          border-bottom: 1px solid var(--vp-border);
          background: var(--vp-bg);
        }
        .ppl-search-wrap {
          flex: 1;
          min-width: 200px;
          position: relative;
        }
        .ppl-search-icon {
          position: absolute;
          left: 11px;
          top: 50%;
          transform: translateY(-50%);
          color: var(--vp-muted);
          pointer-events: none;
        }
        .ppl-search-input {
          width: 100%;
          height: 36px;
          border: 1px solid var(--vp-border);
          border-radius: 10px;
          background: var(--vp-white);
          font-family: var(--vp-font-body);
          font-size: 13px;
          color: var(--vp-ink);
          padding: 0 12px 0 34px;
          outline: none;
          transition: border-color .15s;
        }
        .ppl-search-input:focus { border-color: var(--vp-coral); }
        .ppl-select-wrap {
          position: relative;
        }
        .ppl-select {
          appearance: none;
          height: 36px;
          border: 1px solid var(--vp-border);
          border-radius: 10px;
          background: var(--vp-white);
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-ink);
          padding: 0 30px 0 12px;
          cursor: pointer;
          outline: none;
          white-space: nowrap;
        }
        .ppl-select:focus { border-color: var(--vp-coral); }
        .ppl-select-chevron {
          position: absolute;
          right: 9px;
          top: 50%;
          transform: translateY(-50%);
          pointer-events: none;
          color: var(--vp-muted);
        }
        .ppl-aff-toggle {
          display: flex;
          gap: 4px;
          align-items: center;
          background: var(--vp-bg);
          border: 1px solid var(--vp-border);
          border-radius: 10px;
          padding: 2px;
        }
        .ppl-aff-btn {
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 600;
          padding: 5px 10px;
          border-radius: 8px;
          border: none;
          cursor: pointer;
          transition: background .15s, color .15s;
          white-space: nowrap;
        }
        .ppl-aff-btn.active {
          background: var(--vp-coral);
          color: #fff;
        }
        .ppl-aff-btn:not(.active) {
          background: transparent;
          color: var(--vp-muted);
        }
        .ppl-table-header {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 40px;
          gap: 12px;
          padding: 10px 20px;
          border-bottom: 1px solid var(--vp-border);
        }
        .ppl-row {
          display: grid;
          grid-template-columns: 2fr 1fr 1fr 40px;
          gap: 12px;
          padding: 13px 20px;
          border-bottom: 1px solid var(--vp-border);
          cursor: pointer;
          transition: background .12s;
          align-items: center;
        }
        .ppl-row:last-child { border-bottom: none; }
        .ppl-row:hover { background: var(--vp-surface); }
        .ppl-row.selected {
          background: #fff5f3;
          border-left: 3px solid var(--vp-coral);
          padding-left: 17px;
        }
        .ppl-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 20px;
          border-top: 1px solid var(--vp-border);
          background: var(--vp-bg);
        }
        .ppl-page-btn {
          width: 28px; height: 28px;
          border-radius: 8px;
          border: 1px solid var(--vp-border);
          background: var(--vp-white);
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          color: var(--vp-ink);
          transition: border-color .12s, background .12s;
        }
        .ppl-page-btn:hover:not(:disabled) { border-color: var(--vp-coral); color: var(--vp-coral); }
        .ppl-page-btn:disabled { opacity: 0.35; cursor: default; }
        .ppl-affiliate-btn {
          width: 28px; height: 28px;
          border-radius: 8px;
          border: 1px solid var(--vp-border);
          background: transparent;
          cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: background .15s, border-color .15s, color .15s;
        }
        .ppl-affiliate-btn.affiliated {
          border-color: var(--vp-coral);
          color: var(--vp-coral);
          background: #fff5f3;
        }
        .ppl-affiliate-btn:not(.affiliated) {
          color: var(--vp-muted);
        }
        .ppl-affiliate-btn:hover { border-color: var(--vp-coral); color: var(--vp-coral); }
        .ppl-empty {
          padding: 60px 20px;
          text-align: center;
        }
        .pet-species-chips {
          display: flex;
          gap: 4px;
          flex-wrap: wrap;
        }
        @media (max-width: 640px) {
          .ppl-table-header, .ppl-row {
            min-width: 500px;
          }
        }
      `}</style>

      {/* ── Header ───────────────────────────────────────────── */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <div>
          <h1 style={{ fontFamily: 'var(--vp-font-display)', fontSize: 26, fontWeight: 800, color: 'var(--vp-ink)', margin: 0 }}>
            Pacientes
          </h1>
          <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 13, color: 'var(--vp-muted)', margin: '2px 0 0' }}>
            {totalCount} {totalCount === 1 ? 'tutor registrado' : 'tutores registrados'}
          </p>
        </div>
        <Link
          href="/vet/pets/new"
          className="btn-vp"
          style={{
            display: 'inline-flex', alignItems: 'center', gap: 6,
            padding: '9px 18px', borderRadius: 12, fontSize: 13, fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          + Nuevo paciente
        </Link>
      </div>

      {/* ── Card ─────────────────────────────────────────────── */}
      <div className="ppl-card">

        {/* Toolbar */}
        <div className="ppl-toolbar">
          {/* Search */}
          <div className="ppl-search-wrap">
            <span className="ppl-search-icon"><Search size={14} /></span>
            <input
              className="ppl-search-input"
              type="text"
              placeholder="Buscar por tutor, email o mascota..."
              value={search}
              onChange={e => onSearch(e.target.value)}
              id="patients-search"
            />
          </div>

          {/* Species dropdown */}
          <div className="ppl-select-wrap">
            <select
              className="ppl-select"
              value={speciesFilter}
              onChange={e => onSpeciesFilter(e.target.value)}
              id="patients-species-filter"
            >
              {SPECIES_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <span className="ppl-select-chevron"><ChevronDown size={13} /></span>
          </div>

          {/* Affiliation toggle */}
          <div className="ppl-aff-toggle">
            <button
              className={`ppl-aff-btn${affiliationFilter === 'all' ? ' active' : ''}`}
              onClick={() => onAffiliationFilter('all')}
              id="filter-all-patients"
            >
              Todos
            </button>
            <button
              className={`ppl-aff-btn${affiliationFilter === 'affiliated' ? ' active' : ''}`}
              onClick={() => onAffiliationFilter('affiliated')}
              id="filter-affiliated-patients"
            >
              ⭐ Mis afiliados
            </button>
          </div>
        </div>

        {/* Table content with horizontal scroll for mobile */}
        <div className="overflow-x-auto w-full">
          {/* Table header */}
          <div className="ppl-table-header">
          <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
            Tutor
          </span>
          <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
            Última visita
          </span>
          <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em' }}>
            Próxima cita
          </span>
          <span />
        </div>

        {/* Rows */}
        {owners.length === 0 ? (
          <div className="ppl-empty">
            <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 14, fontWeight: 600, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
              Sin resultados
            </p>
            <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
              Intenta con otro término o ajusta los filtros.
            </p>
          </div>
        ) : (
          owners.map(owner => {
            const isSelected = owner.id === selectedOwnerId
            return (
              <div
                key={owner.id}
                className={`ppl-row${isSelected ? ' selected' : ''}`}
                onClick={() => onSelect(owner.id)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && onSelect(owner.id)}
                id={`patient-row-${owner.id}`}
              >
                {/* Col 1: Avatar + Name + pets */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                  <OwnerAvatar name={owner.full_name} avatarUrl={owner.avatar_url} size={38} />
                  <div style={{ minWidth: 0 }}>
                    <p style={{
                      fontFamily: 'var(--vp-font-body)', fontSize: 13, fontWeight: 700,
                      color: 'var(--vp-ink)', margin: 0,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {owner.full_name ?? 'Sin nombre'}
                    </p>
                    <div className="pet-species-chips" style={{ marginTop: 3 }}>
                      {owner.pets.slice(0, 3).map(pet => (
                        <span key={pet.id} style={{
                          display: 'inline-flex', alignItems: 'center', gap: 3,
                          background: 'var(--vp-brand-soft)', color: 'var(--vp-brand)',
                          borderRadius: 6, padding: '1px 6px',
                          fontFamily: 'var(--vp-font-body)', fontSize: 10, fontWeight: 600,
                        }}>
                          <PetSpeciesSVG species={pet.species} size={9} />
                          {pet.name}
                        </span>
                      ))}
                      {owner.pets.length > 3 && (
                        <span style={{
                          fontFamily: 'var(--vp-font-body)', fontSize: 10, fontWeight: 600,
                          color: 'var(--vp-muted)',
                        }}>
                          +{owner.pets.length - 3}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Col 2: Last visit */}
                <div>
                  <span style={{
                    fontFamily: 'var(--vp-font-body)', fontSize: 12,
                    color: owner.lastVisit ? 'var(--vp-ink)' : 'var(--vp-muted)',
                  }}>
                    {formatDate(owner.lastVisit)}
                  </span>
                </div>

                {/* Col 3: Next appointment */}
                <div>
                  {owner.nextAppointment ? (
                    <span style={{
                      display: 'inline-block',
                      fontFamily: 'var(--vp-font-body)', fontSize: 11, fontWeight: 600,
                      color: 'var(--vp-coral)',
                      background: '#fff5f3', borderRadius: 6, padding: '2px 7px',
                    }}>
                      {formatDate(owner.nextAppointment.date)}
                    </span>
                  ) : (
                    <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)' }}>—</span>
                  )}
                </div>

                {/* Col 4: Affiliate star button */}
                <div style={{ display: 'flex', justifyContent: 'center' }} onClick={e => e.stopPropagation()}>
                  <button
                    className={`ppl-affiliate-btn${owner.isAffiliated ? ' affiliated' : ''}`}
                    title={owner.isAffiliated ? 'Desafiliar paciente' : 'Afiliar paciente'}
                    id={`affiliate-btn-${owner.id}`}
                    onClick={() => onToggleAffiliate(owner.id, owner.isAffiliated)}
                  >
                    {owner.isAffiliated
                      ? <Star size={14} fill="currentColor" strokeWidth={0} />
                      : <StarOff size={14} strokeWidth={1.75} />
                    }
                  </button>
                </div>
              </div>
            )
          })
        )}
        </div>

        {/* Footer / Pagination */}
        <div className="ppl-footer">
          <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)' }}>
            {totalCount === 0 ? '0 resultados' : `${startIdx}–${endIdx} de ${totalCount}`}
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="ppl-page-btn"
              disabled={currentPage <= 1}
              onClick={() => onPageChange(currentPage - 1)}
              aria-label="Página anterior"
              id="patients-prev-page"
            >
              <ChevronLeft size={14} />
            </button>
            <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)', minWidth: 60, textAlign: 'center' }}>
              {currentPage} / {totalPages}
            </span>
            <button
              className="ppl-page-btn"
              disabled={currentPage >= totalPages}
              onClick={() => onPageChange(currentPage + 1)}
              aria-label="Página siguiente"
              id="patients-next-page"
            >
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
