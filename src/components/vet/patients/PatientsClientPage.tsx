'use client'

import { useState, useMemo, useEffect } from 'react'
import type { OwnerWithData } from '@/app/vet/(protected)/patients/page'
import PatientListPanel from './PatientListPanel'
import PatientDetailPanel from './PatientDetailPanel'

type Props = {
  owners: OwnerWithData[]
  vetProfileId: string
  initialSelectedOwnerId?: string
}

export default function PatientsClientPage({ owners: initialOwners, vetProfileId, initialSelectedOwnerId }: Props) {
  const PAGE_SIZE = 8
  const [owners, setOwners] = useState<OwnerWithData[]>(initialOwners)

  useEffect(() => {
    setOwners(initialOwners)
  }, [initialOwners])
  const [selectedOwnerId, setSelectedOwnerId] = useState<string | null>(() => {
    if (initialSelectedOwnerId && initialOwners.some(o => o.id === initialSelectedOwnerId)) {
      return initialSelectedOwnerId
    }
    return initialOwners.length > 0 ? initialOwners[0].id : null
  })
  const [search, setSearch] = useState('')
  const [speciesFilter, setSpeciesFilter] = useState<string>('all')
  const [affiliationFilter, setAffiliationFilter] = useState<'all' | 'affiliated'>('all')
  const [currentPage, setCurrentPage] = useState(() => {
    if (initialSelectedOwnerId) {
      const index = initialOwners.findIndex(o => o.id === initialSelectedOwnerId)
      if (index !== -1) {
        return Math.floor(index / PAGE_SIZE) + 1
      }
    }
    return 1
  })

  /* ── Derived: filtered + paginated list ─────────────────── */
  const filtered = useMemo(() => {
    let list = owners

    // Affiliation filter
    if (affiliationFilter === 'affiliated') {
      list = list.filter(o => o.isAffiliated)
    }

    // Search
    if (search.trim()) {
      const q = search.toLowerCase()
      list = list.filter(o =>
        o.full_name?.toLowerCase().includes(q) ||
        o.email?.toLowerCase().includes(q) ||
        o.pets.some(p => p.name.toLowerCase().includes(q)),
      )
    }

    // Species filter
    if (speciesFilter !== 'all') {
      list = list.filter(o => o.pets.some(p => p.species === speciesFilter))
    }

    return list
  }, [owners, search, speciesFilter, affiliationFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(currentPage, totalPages)
  const paginated = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const selectedOwner = owners.find(o => o.id === selectedOwnerId) ?? null

  /* ── Handlers ────────────────────────────────────────────── */
  function handleSelect(ownerId: string) {
    setSelectedOwnerId(ownerId)
  }

  function handleSearch(val: string) {
    setSearch(val)
    setCurrentPage(1)
  }

  function handleSpeciesFilter(val: string) {
    setSpeciesFilter(val)
    setCurrentPage(1)
  }

  function handleAffiliationFilter(val: 'all' | 'affiliated') {
    setAffiliationFilter(val)
    setCurrentPage(1)
  }

  async function handleToggleAffiliate(ownerId: string, currentlyAffiliated: boolean) {
    const res = await fetch(`/api/vet/patients/${ownerId}/affiliate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ affiliate: !currentlyAffiliated }),
    })
    if (!res.ok) return

    // Optimistic update
    setOwners(prev =>
      prev.map(o => {
        if (o.id !== ownerId) return o
        const updatedPets = o.pets.map(p => ({
          ...p,
          assigned_vet_id: !currentlyAffiliated ? vetProfileId : null,
        }))
        return { ...o, pets: updatedPets, isAffiliated: !currentlyAffiliated }
      }),
    )
  }

  return (
    <>
      <style>{`
        .vp-patients-layout {
          display: flex;
          gap: 20px;
          min-height: calc(100vh - 120px);
          align-items: flex-start;
        }
        .vp-patients-list-col {
          flex: 0 0 62%;
          min-width: 0;
        }
        .vp-patients-detail-col {
          flex: 0 0 calc(38% - 20px);
          min-width: 0;
          position: sticky;
          top: 24px;
        }
        @media (max-width: 1023px) {
          .vp-patients-layout { flex-direction: column-reverse; }
          .vp-patients-list-col { flex: none; width: 100%; }
          .vp-patients-detail-col { flex: none; width: 100%; position: static; margin-bottom: 20px; }
        }
      `}</style>

      <div className="vp-patients-layout">
        <div className="vp-patients-list-col">
          <PatientListPanel
            owners={paginated}
            totalCount={filtered.length}
            selectedOwnerId={selectedOwnerId}
            onSelect={handleSelect}
            search={search}
            onSearch={handleSearch}
            speciesFilter={speciesFilter}
            onSpeciesFilter={handleSpeciesFilter}
            affiliationFilter={affiliationFilter}
            onAffiliationFilter={handleAffiliationFilter}
            currentPage={safePage}
            totalPages={totalPages}
            pageSize={PAGE_SIZE}
            onPageChange={setCurrentPage}
            onToggleAffiliate={handleToggleAffiliate}
          />
        </div>
        <div className="vp-patients-detail-col">
          <PatientDetailPanel
            owner={selectedOwner}
            vetProfileId={vetProfileId}
            onToggleAffiliate={handleToggleAffiliate}
          />
        </div>
      </div>
    </>
  )
}
