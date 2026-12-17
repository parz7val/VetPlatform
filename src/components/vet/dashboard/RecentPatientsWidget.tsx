import Link from 'next/link'
import { PawPrint, User } from 'lucide-react'
import { formatDate } from '@/lib/utils/date'

export interface RecentPatient {
  id: string
  name: string
  species: string
  breed: string | null
  created_at: string
  profiles?: {
    full_name: string
  } | null
}

export interface RecentPatientsWidgetProps {
  patients: RecentPatient[]
}

export default function RecentPatientsWidget({ patients }: RecentPatientsWidgetProps) {
  const hasPatients = patients.length > 0

  return (
    <div className="pat-feed-card">
      <div className="pat-feed-header">
        <PawPrint size={18} className="pat-feed-icon" />
        <h3 className="pat-feed-title">Pacientes recientes</h3>
      </div>

      {!hasPatients ? (
        <div className="pat-feed-empty">
          <PawPrint size={32} className="pat-feed-empty-icon" strokeWidth={1.5} />
          <p className="pat-feed-empty-text">No tienes pacientes asignados todavía</p>
        </div>
      ) : (
        <ul className="pat-feed-list" role="list">
          {patients.map(pet => {
            const petName = pet.name
            const ownerName = pet.profiles?.full_name ?? 'Tutor'
            const speciesLabel = pet.species === 'dog' ? 'Perro' : pet.species === 'cat' ? 'Gato' : 'Mascota'
            const breedLabel = pet.breed ? ` · ${pet.breed}` : ''

            return (
              <li key={pet.id}>
                <Link href={`/vet/patients`} className="pat-feed-item">
                  <div className="pat-feed-item-left">
                    <div className="pat-feed-avatar">
                      <PawPrint size={14} />
                    </div>
                    <div className="pat-feed-details">
                      <p className="pat-feed-pet-name">
                        {petName} <span className="pat-feed-pet-species">({speciesLabel}{breedLabel})</span>
                      </p>
                      <p className="pat-feed-owner-name">
                        <User size={11} style={{ display: 'inline', marginRight: 3, verticalAlign: 'middle' }} />
                        Tutor: {ownerName}
                      </p>
                    </div>
                  </div>
                  <div className="pat-feed-item-right">
                    <span className="pat-feed-date-label">Alta</span>
                    <span className="pat-feed-date">
                      {formatDate(pet.created_at, { customOptions: { day: '2-digit', month: 'short' } })}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <style>{`
        .pat-feed-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 22px 24px;
          box-shadow: var(--vp-shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 16px;
          height: 100%;
        }

        .pat-feed-header {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .pat-feed-icon {
          color: var(--vp-brand);
        }

        .pat-feed-title {
          font-family: var(--vp-font-display);
          font-size: 15px;
          font-weight: 750;
          color: var(--vp-ink);
          margin: 0;
        }

        .pat-feed-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .pat-feed-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px;
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          text-decoration: none;
          transition: border-color var(--vp-t-fast), background var(--vp-t-fast);
        }
        .pat-feed-item:hover {
          border-color: var(--vp-brand);
          background: var(--vp-brand-soft);
        }

        .pat-feed-item-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1;
        }

        .pat-feed-avatar {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .pat-feed-details {
          min-width: 0;
        }

        .pat-feed-pet-name {
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .pat-feed-pet-species {
          font-size: 11px;
          font-weight: 400;
          color: var(--vp-muted);
        }

        .pat-feed-owner-name {
          font-family: var(--vp-font-body);
          font-size: 11.5px;
          color: var(--vp-muted);
          margin: 2px 0 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .pat-feed-item-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
          flex-shrink: 0;
        }

        .pat-feed-date-label {
          font-family: var(--vp-font-body);
          font-size: 9px;
          font-weight: 700;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .pat-feed-date {
          font-family: var(--vp-font-display);
          font-size: 13px;
          font-weight: 700;
          color: var(--vp-brand);
        }

        /* Empty state styling */
        .pat-feed-empty {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 40px 10px;
          border: 1px dashed var(--vp-border);
          border-radius: 12px;
          margin: auto 0;
        }

        .pat-feed-empty-icon {
          color: var(--vp-muted);
        }

        .pat-feed-empty-text {
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          color: var(--vp-muted);
          margin: 0;
          text-align: center;
        }
      `}</style>
    </div>
  )
}
