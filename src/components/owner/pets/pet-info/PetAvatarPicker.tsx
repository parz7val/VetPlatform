'use client'

import React from 'react'
import { Camera } from 'lucide-react'
import type { Pet } from '@/types'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'

interface PetAvatarPickerProps {
  petName: string
  species: Pet['species']
  photoPreview: string | null
  uploadingPhoto: boolean
  fileInputRef: React.RefObject<HTMLInputElement | null>
  svgSize: number
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function PetAvatarPicker({
  petName,
  species,
  photoPreview,
  uploadingPhoto,
  fileInputRef,
  svgSize,
  onPhotoUpload,
}: PetAvatarPickerProps) {
  return (
    <div className="pet-avatar-container">
      {photoPreview ? (
        <img src={photoPreview} alt={petName} className="pet-avatar-img" />
      ) : (
        <div className="pet-avatar-placeholder">
          <PetSpeciesSVG species={species} size={svgSize} />
        </div>
      )}

      <button
        className="pet-avatar-upload-btn"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploadingPhoto}
        title="Cambiar foto de perfil"
        type="button"
      >
        <Camera size={12} />
      </button>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={onPhotoUpload}
      />
    </div>
  )
}
