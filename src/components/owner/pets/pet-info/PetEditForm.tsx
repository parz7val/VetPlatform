'use client'

import React from 'react'
import { Check, X } from 'lucide-react'
import type { Pet } from '@/types'
import { VpSelect } from '@/components/shared/VpSelect'
import BreedSelect from '@/components/shared/BreedSelect'
import { PetAvatarPicker } from './PetAvatarPicker'
import type { PetEditFormState } from './petInfoStyles'

interface PetEditFormProps {
  petName: string
  form: PetEditFormState
  photoPreview: string | null
  uploadingPhoto: boolean
  saving: boolean
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onFormChange: (next: PetEditFormState) => void
  onPhotoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  onCancel: () => void
  onSave: () => void
}

export function PetEditForm({
  petName,
  form,
  photoPreview,
  uploadingPhoto,
  saving,
  fileInputRef,
  onFormChange,
  onPhotoUpload,
  onCancel,
  onSave,
}: PetEditFormProps) {
  return (
    <div className="pet-details-edit">
      <div className="pet-avatar-wrapper edit-avatar-margin">
        <PetAvatarPicker
          petName={petName}
          species={form.species}
          photoPreview={photoPreview}
          uploadingPhoto={uploadingPhoto}
          fileInputRef={fileInputRef}
          svgSize={48}
          onPhotoUpload={onPhotoUpload}
        />
      </div>

      <div className="pet-edit-inputs">
        <label className="pet-edit-label">
          <span>Nombre de la mascota</span>
          <input
            type="text"
            className="vp-input"
            value={form.name}
            onChange={e => onFormChange({ ...form, name: e.target.value })}
            placeholder="Nombre"
          />
        </label>

        <div className="pet-edit-row">
          <label className="pet-edit-label flex-1">
            <span>Especie</span>
            <VpSelect
              value={form.species}
              onChange={v => onFormChange({ ...form, species: v as Pet['species'] })}
              options={[
                { value: 'dog', label: 'Perro' },
                { value: 'cat', label: 'Gato' },
                { value: 'bird', label: 'Ave' },
                { value: 'rabbit', label: 'Conejo' },
                { value: 'other', label: 'Otro' },
              ]}
            />
          </label>

          <label className="pet-edit-label flex-1">
            <span>Sexo</span>
            <VpSelect
              value={form.gender}
              onChange={v => onFormChange({ ...form, gender: v as 'male' | 'female' })}
              options={[
                { value: 'male', label: 'Macho' },
                { value: 'female', label: 'Hembra' },
              ]}
            />
          </label>
        </div>

        <label className="pet-edit-label">
          <span>Raza</span>
          <BreedSelect
            species={form.species}
            value={form.breed}
            onChange={v => onFormChange({ ...form, breed: v })}
            placeholder={form.species ? 'Selecciona o busca la raza…' : 'Selecciona primero una especie'}
          />
        </label>

        <label className="pet-edit-label">
          <span>Fecha de nacimiento</span>
          <input
            type="date"
            className="vp-input"
            value={form.birth_date}
            onChange={e => onFormChange({ ...form, birth_date: e.target.value })}
          />
        </label>

        <div className="pet-edit-row">
          <label className="pet-edit-label flex-1">
            <span>Peso (kg)</span>
            <input
              type="number"
              step="0.1"
              min="0"
              className="vp-input"
              value={form.weight}
              onChange={e => onFormChange({ ...form, weight: e.target.value })}
              placeholder="Ej: 28"
            />
          </label>

          <label className="pet-edit-label flex-1">
            <span>Castrado/a</span>
            <VpSelect
              value={form.neutered ? 'true' : 'false'}
              onChange={v => onFormChange({ ...form, neutered: v === 'true' })}
              options={[
                { value: 'false', label: 'No' },
                { value: 'true', label: 'Sí' },
              ]}
            />
          </label>
        </div>

        <label className="pet-edit-label">
          <span>Microchip</span>
          <input
            type="text"
            className="vp-input text-monospace"
            value={form.microchip}
            onChange={e => onFormChange({ ...form, microchip: e.target.value })}
            placeholder="Código del chip"
          />
        </label>
      </div>

      <div className="pet-edit-actions">
        <button onClick={onCancel} className="vp-btn vp-btn-secondary flex-1" disabled={saving} type="button">
          <X size={15} />
          <span>Cancelar</span>
        </button>
        <button onClick={onSave} className="vp-btn vp-btn-primary flex-1" disabled={saving} type="button">
          <Check size={15} />
          <span>{saving ? 'Guardando...' : 'Guardar'}</span>
        </button>
      </div>
    </div>
  )
}
