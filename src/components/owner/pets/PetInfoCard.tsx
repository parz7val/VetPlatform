'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import type { Pet } from '@/types'
import {
  PET_INFO_CARD_CSS,
  getAge,
  petToEditFormState,
  type PetEditFormState,
} from './pet-info/petInfoStyles'
import { PetReadView } from './pet-info/PetReadView'
import { PetEditForm } from './pet-info/PetEditForm'

export { getAge }

interface PetInfoCardProps {
  pet: Pet
  isEditing: boolean
  setIsEditing: (editing: boolean) => void
}

export default function PetInfoCard({ pet, isEditing, setIsEditing }: PetInfoCardProps) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [photoPreview, setPhotoPreview] = useState<string | null>(pet.photo_url || null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [form, setForm] = useState<PetEditFormState>(() => petToEditFormState(pet))

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setSaveError('Solo se permiten imágenes')
      return
    }

    setUploadingPhoto(true)
    setSaveError(null)
    setPhotoPreview(URL.createObjectURL(file))

    const fd = new FormData()
    fd.append('file', file)
    fd.append('pet_id', pet.id)
    fd.append('file_type', 'photo')
    fd.append('notes', 'foto-perfil')

    try {
      const res = await fetch('/api/pets/upload-photo', {
        method: 'POST',
        body: fd,
        credentials: 'include',
      })
      const text = await res.text()
      let data: { photo_url?: string; error?: string }
      try {
        data = JSON.parse(text)
      } catch {
        data = { error: text.slice(0, 100) }
      }

      if (!res.ok) {
        setSaveError(data.error || 'Error al subir la imagen')
        setPhotoPreview(pet.photo_url || null)
      } else if (data.photo_url) {
        setPhotoPreview(data.photo_url)
        router.refresh()
      }
    } catch {
      setSaveError('Error de red al subir la imagen')
      setPhotoPreview(pet.photo_url || null)
    } finally {
      setUploadingPhoto(false)
    }
  }

  const handleSave = async () => {
    if (!form.name.trim()) {
      setSaveError('El nombre es obligatorio')
      return
    }

    setSaving(true)
    setSaveError(null)

    try {
      const res = await fetch(`/api/owner/pets/${pet.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: form.name.trim(),
          species: form.species,
          breed: form.breed.trim() || null,
          birth_date: form.birth_date || null,
          weight: form.weight ? parseFloat(form.weight) : null,
          gender: form.gender,
          neutered: form.neutered,
          microchip: form.microchip.trim() || null,
        }),
      })

      if (!res.ok) {
        const data = await res.json()
        setSaveError(data.error ?? 'Error al guardar los cambios')
      } else {
        setIsEditing(false)
        router.refresh()
      }
    } catch {
      setSaveError('Error de conexión con el servidor')
    } finally {
      setSaving(false)
    }
  }

  const handleCancel = () => {
    setForm(petToEditFormState(pet))
    setIsEditing(false)
    setSaveError(null)
  }

  return (
    <div className="pet-info-card vp-card">
      {saveError && (
        <div className="pet-info-error">
          <span>{saveError}</span>
        </div>
      )}

      {!isEditing ? (
        <PetReadView
          pet={pet}
          speciesForSvg={form.species}
          photoPreview={photoPreview}
          uploadingPhoto={uploadingPhoto}
          fileInputRef={fileInputRef}
          onPhotoUpload={handlePhotoUpload}
          onStartEdit={() => setIsEditing(true)}
        />
      ) : (
        <PetEditForm
          petName={pet.name}
          form={form}
          photoPreview={photoPreview}
          uploadingPhoto={uploadingPhoto}
          saving={saving}
          fileInputRef={fileInputRef}
          onFormChange={setForm}
          onPhotoUpload={handlePhotoUpload}
          onCancel={handleCancel}
          onSave={handleSave}
        />
      )}

      <style>{PET_INFO_CARD_CSS}</style>
    </div>
  )
}
