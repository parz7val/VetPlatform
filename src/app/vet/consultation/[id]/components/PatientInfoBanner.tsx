'use client'

import React from 'react'
import { User as UserIcon } from 'lucide-react'
import PetAvatar from '@/components/shared/PetAvatar'
import type { WorkspaceAppointment } from '../types'

interface PatientInfoBannerProps {
  appointment: WorkspaceAppointment
  isTablet: boolean
}

export function PatientInfoBanner({ appointment, isTablet }: PatientInfoBannerProps) {
  return (
    <div style={{ background: '#fff', borderRadius: 16, padding: isTablet ? '12px 16px' : '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #e2e8f0', boxShadow: '0 1px 3px rgba(0,0,0,0.02)', gap: 16, minWidth: 0 }}>
      <div style={{ display: 'flex', gap: isTablet ? 16 : 36, alignItems: 'center', minWidth: 0, flex: 1 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', minWidth: 0, flexShrink: 1 }}>
          <PetAvatar photoUrl={appointment.pets?.photo_url ?? null} species={appointment.pets?.species ?? ''} size={isTablet ? 44 : 56} />
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: 0.5, marginBottom: 2 }}>MASCOTA</div>
            <h2 style={{ margin: 0, fontSize: isTablet ? 15 : 18, color: 'var(--vp-coral)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.pets?.name}
            </h2>
            <div style={{ fontSize: isTablet ? 12 : 13, color: '#64748b', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.pets?.species || 'Desconocida'} • {appointment.pets?.breed || 'Mestizo'} • {appointment.pets?.weight ? `${appointment.pets.weight} kg` : 'Peso no reg.'}
            </div>
          </div>
        </div>
        <div style={{ width: 1, height: isTablet ? 32 : 40, background: '#e2e8f0', flexShrink: 0 }} />
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', minWidth: 0, flexShrink: 1 }}>
          <div style={{ width: isTablet ? 36 : 40, height: isTablet ? 36 : 40, borderRadius: '50%', background: 'rgba(59, 169, 156, 0.1)', color: 'var(--vp-coral)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
            {appointment.profiles?.avatar_url ? (
              <img src={appointment.profiles.avatar_url} alt="Tutor avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <UserIcon size={isTablet ? 16 : 20} />
            )}
          </div>
          <div style={{ minWidth: 0, overflow: 'hidden' }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', letterSpacing: 0.5, marginBottom: 2 }}>TUTOR</div>
            <h2 style={{ margin: 0, fontSize: isTablet ? 13 : 16, color: 'var(--vp-ink)', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.profiles?.full_name || 'Tutor'}
            </h2>
            <div style={{ fontSize: 11, color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {appointment.profiles?.email}
            </div>
          </div>
        </div>
      </div>
      <button
        onClick={() => window.open(`/vet/pets/${appointment.pet_id}`, '_blank')}
        style={{ padding: isTablet ? '6px 12px' : '8px 16px', border: '1px solid #e2e8f0', background: '#fff', color: '#475569', borderRadius: 8, fontSize: isTablet ? 12 : 13, fontWeight: 600, cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}
      >
        Ver ficha completa
      </button>
    </div>
  )
}
