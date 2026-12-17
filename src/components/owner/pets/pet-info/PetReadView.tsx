'use client'

import React from 'react'
import { PawPrint, Calendar, Cpu, Scale, User, Edit3 } from 'lucide-react'
import type { Pet } from '@/types'
import { PET_SPECIES_LABELS, getAge } from './petInfoStyles'
import { PetAvatarPicker } from './PetAvatarPicker'
import { formatDate } from '@/lib/utils/date'

interface PetReadViewProps {
  pet: Pet
  speciesForSvg: Pet['species']
  photoPreview: string | null
  uploadingPhoto: boolean
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  onStartEdit: () => void
}

export function PetReadView({
  pet,
  speciesForSvg,
  photoPreview,
  uploadingPhoto,
  fileInputRef,
  onPhotoUpload,
  onStartEdit,
}: PetReadViewProps) {
  return (
    <div className="pet-details-view">
      <div className="pet-profile-header-main">
        <div className="pet-avatar-wrapper">
          <PetAvatarPicker
            petName={pet.name}
            species={speciesForSvg}
            photoPreview={photoPreview}
            uploadingPhoto={uploadingPhoto}
            fileInputRef={fileInputRef}
            svgSize={42}
            onPhotoUpload={onPhotoUpload}
          />
        </div>

        <div className="pet-profile-name-section">
          <div className="pet-name-header">
            <h1 className="pet-name">{pet.name}</h1>
            <PawPrint size={18} className="pet-paw-icon" />
          </div>
          <p className="pet-sub-details">
            {PET_SPECIES_LABELS[pet.species] || pet.species} • {pet.breed || 'Mestizo'}
          </p>
          {pet.birth_date && <p className="pet-age-badge">{getAge(pet.birth_date)}</p>}
        </div>
      </div>

      <div className="pet-info-grid">
        <div className="pet-info-row">
          <div className="pet-info-label-group">
            <User size={14} className="pet-row-icon" />
            <span className="pet-info-label">Sexo</span>
          </div>
          <span className="pet-info-value">
            {pet.gender === 'male' ? 'Macho ♂' : pet.gender === 'female' ? 'Hembra ♀' : '—'}
          </span>
        </div>

        <div className="pet-info-row">
          <div className="pet-info-label-group">
            <Scale size={14} className="pet-row-icon" />
            <span className="pet-info-label">Peso</span>
          </div>
          <span className="pet-info-value">{pet.weight ? `${pet.weight} kg` : '—'}</span>
        </div>

        <div className="pet-info-row">
          <div className="pet-info-label-group">
            <Calendar size={14} className="pet-row-icon" />
            <span className="pet-info-label">Nacimiento</span>
          </div>
          <span className="pet-info-value">
            {pet.birth_date
              ? formatDate(pet.birth_date, { customOptions: { day: 'numeric', month: 'short' } }, '—')
              : '—'}
          </span>
        </div>

        <div className="pet-info-row">
          <div className="pet-info-label-group">
            <Cpu size={14} className="pet-row-icon" />
            <span className="pet-info-label">Chip</span>
          </div>
          <span className="pet-info-value text-monospace">{pet.microchip || '—'}</span>
        </div>
      </div>

      <button onClick={onStartEdit} className="pet-edit-trigger-btn">
        <Edit3 size={14} />
        <span>Editar ficha</span>
      </button>
    </div>
  )
}
