import Link from 'next/link'
import { AppointmentFlowState } from '@/types/appointment-flow'
import { Plus } from 'lucide-react'
import PetAvatar from '@/components/shared/PetAvatar'

type Props = {
  state: AppointmentFlowState
  update: (p: Partial<AppointmentFlowState>) => void
  onClose: () => void
  onOpenAddPetModal?: () => void
}

export default function Step1PetSelector({ state, update, onClose, onOpenAddPetModal }: Props) {
  return (
    <div>
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h2 style={{ font: 'var(--vp-text-h2)', color: 'var(--vp-ink)', margin: '0 0 8px' }}>
          ¿Para quién es la cita?
        </h2>
        <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: 0 }}>
          Selecciona la mascota que necesita atención.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 12, marginBottom: 24 }}>
        {state.ownerPets.map(pet => (
          <button
            key={pet.id}
            onClick={() => update({ selectedPetId: pet.id, step: 2 })}
            style={{
              display: 'flex', alignItems: 'center', gap: 16, padding: 16,
              background: 'var(--vp-surface)', border: '1px solid var(--vp-border)',
              borderRadius: 16, cursor: 'pointer', textAlign: 'left',
              transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'var(--vp-brand)'
              e.currentTarget.style.background = 'var(--vp-brand-soft)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = 'var(--vp-border)'
              e.currentTarget.style.background = 'var(--vp-surface)'
            }}
          >
            {pet.photo_url ? (
              <img src={pet.photo_url} alt={pet.name} style={{ width: 48, height: 48, borderRadius: 12, objectFit: 'cover' }} />
            ) : (
              <PetAvatar species={pet.species} size={48} />
            )}
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)' }}>{pet.name}</p>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--vp-muted)', textTransform: 'capitalize' }}>{pet.species}</p>
            </div>
          </button>
        ))}

        {onOpenAddPetModal ? (
          <button
            type="button"
            onClick={onOpenAddPetModal}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
              padding: 16, background: 'var(--vp-white)', border: '1px dashed var(--vp-border)',
              borderRadius: 16, color: 'var(--vp-muted)', textDecoration: 'none',
              fontSize: 15, fontWeight: 600, transition: 'all 0.2s', cursor: 'pointer', width: '100%',
              textAlign: 'left'
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'var(--vp-brand)'
              e.currentTarget.style.color = 'var(--vp-brand)'
              e.currentTarget.style.background = 'var(--vp-brand-soft)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = 'var(--vp-border)'
              e.currentTarget.style.color = 'var(--vp-muted)'
              e.currentTarget.style.background = 'var(--vp-white)'
            }}
          >
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--vp-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit' }}>
              <Plus size={24} />
            </div>
            <span style={{ flex: 1 }}>Agregar nueva mascota</span>
          </button>
        ) : (
          <Link
            href="/owner/pets/new"
            onClick={onClose}
            style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12,
              padding: 16, background: 'var(--vp-white)', border: '1px dashed var(--vp-border)',
              borderRadius: 16, color: 'var(--vp-muted)', textDecoration: 'none',
              fontSize: 15, fontWeight: 600, transition: 'all 0.2s',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = 'var(--vp-brand)'
              e.currentTarget.style.color = 'var(--vp-brand)'
              e.currentTarget.style.background = 'var(--vp-brand-soft)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = 'var(--vp-border)'
              e.currentTarget.style.color = 'var(--vp-muted)'
              e.currentTarget.style.background = 'var(--vp-white)'
            }}
          >
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--vp-surface)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'inherit' }}>
              <Plus size={24} />
            </div>
            <span style={{ flex: 1 }}>Agregar nueva mascota</span>
          </Link>
        )}
      </div>
    </div>
  )
}
