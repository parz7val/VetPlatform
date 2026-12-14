'use client'

import { useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { PawPrint, Calendar, Cpu, Scale, User, Camera, Check, X, Edit3 } from 'lucide-react'
import type { Pet } from '@/types'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { VpSelect } from '@/components/shared/VpSelect'
import BreedSelect from '@/components/shared/BreedSelect'
import { parseSafeDate } from '@/lib/utils/date'

interface PetInfoCardProps {
  pet: Pet
  isEditing: boolean
  setIsEditing: (editing: boolean) => void
}

export function getAge(birthDateStr?: string | null) {
  if (!birthDateStr) return ''
  const birthDate = parseSafeDate(birthDateStr)
  if (!birthDate) return ''
  const diffMs = Date.now() - birthDate.getTime()
  if (diffMs < 0) return 'Recién nacido'
  const diffMonths = Math.floor(diffMs / (1000 * 60 * 60 * 24 * 30.4375))
  
  if (diffMonths < 1) return 'Recién nacido'
  if (diffMonths < 12) return `${diffMonths} ${diffMonths === 1 ? 'mes' : 'meses'}`
  
  const years = Math.floor(diffMonths / 12)
  const remainingMonths = diffMonths % 12
  
  if (remainingMonths === 0) {
    return `${years} ${years === 1 ? 'año' : 'años'}`
  }
  return `${years} ${years === 1 ? 'año' : 'años'} y ${remainingMonths} ${remainingMonths === 1 ? 'mes' : 'meses'}`
}

const speciesLabel: Record<string, string> = {
  dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Otro'
}

export default function PetInfoCard({ pet, isEditing, setIsEditing }: PetInfoCardProps) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  
  // Photo states
  const [photoPreview, setPhotoPreview] = useState<string | null>(pet.photo_url || null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Form states
  const [form, setForm] = useState({
    name: pet.name ?? '',
    species: pet.species ?? 'dog',
    breed: pet.breed ?? '',
    birth_date: pet.birth_date ?? '',
    weight: pet.weight != null ? String(pet.weight) : '',
    gender: pet.gender ?? 'male',
    neutered: pet.neutered ?? false,
    microchip: pet.microchip ?? '',
  })

  // Handle local file upload
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setSaveError('Solo se permiten imágenes')
      return
    }

    setUploadingPhoto(true)
    setSaveError(null)

    // Immediate preview
    const localUrl = URL.createObjectURL(file)
    setPhotoPreview(localUrl)

    const fd = new FormData()
    fd.append('file', file)
    fd.append('pet_id', pet.id)
    fd.append('file_type', 'photo')
    fd.append('notes', 'foto-perfil')

    try {
      const res = await fetch('/api/pets/upload-photo', {
        method: 'POST',
        body: fd,
        credentials: 'include'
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
        setPhotoPreview(pet.photo_url || null) // Rollback
      } else if (data.photo_url) {
        setPhotoPreview(data.photo_url)
        router.refresh()
      }
    } catch {
      setSaveError('Error de red al subir la imagen')
      setPhotoPreview(pet.photo_url || null) // Rollback
    } finally {
      setUploadingPhoto(false)
    }
  }

  // Save profile changes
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
    // Reset form
    setForm({
      name: pet.name ?? '',
      species: pet.species ?? 'dog',
      breed: pet.breed ?? '',
      birth_date: pet.birth_date ?? '',
      weight: pet.weight != null ? String(pet.weight) : '',
      gender: pet.gender ?? 'male',
      neutered: pet.neutered ?? false,
      microchip: pet.microchip ?? '',
    })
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

      {/* Profile Details (Read Only or Editing) */}
      {!isEditing ? (
        <div className="pet-details-view">
          {/* Header section: Avatar + Name info (horizontal row on mobile, vertical column on desktop) */}
          <div className="pet-profile-header-main">
            <div className="pet-avatar-wrapper">
              <div className="pet-avatar-container">
                {photoPreview ? (
                  <img src={photoPreview} alt={pet.name} className="pet-avatar-img" />
                ) : (
                  <div className="pet-avatar-placeholder">
                    <PetSpeciesSVG species={form.species} size={42} />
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
                  onChange={handlePhotoUpload}
                />
              </div>
            </div>

            <div className="pet-profile-name-section">
              <div className="pet-name-header">
                <h1 className="pet-name">{pet.name}</h1>
                <PawPrint size={18} className="pet-paw-icon" />
              </div>
              <p className="pet-sub-details">
                {speciesLabel[pet.species] || pet.species} • {pet.breed || 'Mestizo'}
              </p>
              {pet.birth_date && (
                <p className="pet-age-badge">{getAge(pet.birth_date)}</p>
              )}
            </div>
          </div>

          {/* Details grid (2 columns on mobile, 1 column on desktop) */}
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
                  ? new Date(pet.birth_date + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })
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
          
          <button onClick={() => setIsEditing(true)} className="pet-edit-trigger-btn">
            <Edit3 size={14} />
            <span>Editar ficha</span>
          </button>
        </div>
      ) : (
        <div className="pet-details-edit">
          {/* Avatar Upload in Edit Mode */}
          <div className="pet-avatar-wrapper edit-avatar-margin">
            <div className="pet-avatar-container">
              {photoPreview ? (
                <img src={photoPreview} alt={pet.name} className="pet-avatar-img" />
              ) : (
                <div className="pet-avatar-placeholder">
                  <PetSpeciesSVG species={form.species} size={48} />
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
                onChange={handlePhotoUpload}
              />
            </div>
          </div>

          <div className="pet-edit-inputs">
            <label className="pet-edit-label">
              <span>Nombre de la mascota</span>
              <input 
                type="text" 
                className="vp-input"
                value={form.name} 
                onChange={e => setForm({ ...form, name: e.target.value })}
                placeholder="Nombre"
              />
            </label>

            <div className="pet-edit-row">
              <label className="pet-edit-label flex-1">
                <span>Especie</span>
                <VpSelect
                  value={form.species}
                  onChange={v => setForm({ ...form, species: v as any })}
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
                  onChange={v => setForm({ ...form, gender: v as 'male' | 'female' })}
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
                onChange={v => setForm({ ...form, breed: v })}
                placeholder={form.species ? 'Selecciona o busca la raza…' : 'Selecciona primero una especie'}
              />
            </label>

            <label className="pet-edit-label">
              <span>Fecha de nacimiento</span>
              <input 
                type="date" 
                className="vp-input"
                value={form.birth_date} 
                onChange={e => setForm({ ...form, birth_date: e.target.value })}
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
                  onChange={e => setForm({ ...form, weight: e.target.value })}
                  placeholder="Ej: 28"
                />
              </label>

              <label className="pet-edit-label flex-1">
                <span>Castrado/a</span>
                <VpSelect
                  value={form.neutered ? 'true' : 'false'}
                  onChange={v => setForm({ ...form, neutered: v === 'true' })}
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
                onChange={e => setForm({ ...form, microchip: e.target.value })}
                placeholder="Código del chip"
              />
            </label>
          </div>

          <div className="pet-edit-actions">
            <button 
              onClick={handleCancel} 
              className="vp-btn vp-btn-secondary flex-1"
              disabled={saving}
              type="button"
            >
              <X size={15} />
              <span>Cancelar</span>
            </button>
            <button 
              onClick={handleSave} 
              className="vp-btn vp-btn-primary flex-1"
              disabled={saving}
              type="button"
            >
              <Check size={15} />
              <span>{saving ? 'Guardando...' : 'Guardar'}</span>
            </button>
          </div>
        </div>
      )}

      <style>{`
        .pet-info-card {
          width: 100%;
          box-sizing: border-box;
          padding: 16px;
        }
        .pet-info-error {
          background: var(--vp-danger);
          color: var(--vp-danger-fg);
          padding: 10px 14px;
          border-radius: var(--vp-r-sm);
          font-size: 13px;
          font-weight: 600;
          margin-bottom: 16px;
          text-align: center;
        }
        .pet-profile-header-main {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 16px;
          margin-bottom: 16px;
        }
        .pet-avatar-wrapper {
          display: flex;
          justify-content: center;
          margin-bottom: 0;
        }
        .edit-avatar-margin {
          margin-bottom: 16px;
        }
        .pet-avatar-container {
          position: relative;
          width: 80px;
          height: 80px;
        }
        .pet-avatar-img, .pet-avatar-placeholder {
          width: 100%;
          height: 100%;
          border-radius: 50%;
          object-fit: cover;
          border: 2.5px solid var(--vp-white);
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.06);
        }
        .pet-avatar-placeholder {
          background: var(--vp-coral-soft);
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .pet-avatar-upload-btn {
          position: absolute;
          bottom: 0px;
          right: 0px;
          background: var(--vp-white);
          border: 1px solid var(--vp-border-md);
          border-radius: 50%;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          color: var(--vp-coral);
          box-shadow: var(--vp-shadow-sm);
          transition: background var(--vp-t-fast), transform 0.1s;
        }
        .pet-avatar-upload-btn:hover {
          background: var(--vp-surface);
        }
        .pet-avatar-upload-btn:active {
          transform: scale(0.92);
        }
        .pet-profile-name-section {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 3px;
        }
        .pet-name-header {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .pet-name {
          font-family: var(--vp-font-display);
          font-size: 20px;
          font-weight: 800;
          color: var(--vp-ink);
          margin: 0;
          line-height: 1.1;
          letter-spacing: -0.01em;
        }
        .pet-paw-icon {
          color: var(--vp-coral);
        }
        .pet-sub-details {
          font-size: 13px;
          color: var(--vp-muted);
          margin: 0;
        }
        .pet-age-badge {
          display: inline-block;
          font-size: 11px;
          font-weight: 700;
          color: var(--vp-coral-dark);
          background: var(--vp-coral-soft);
          padding: 2px 8px;
          border-radius: 20px;
          margin: 2px 0 0 0;
        }
        .pet-info-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
          margin-bottom: 16px;
        }
        .pet-info-row {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          padding: 6px 0;
          background: transparent;
          border-radius: 0;
          border: none;
          gap: 2px;
          box-sizing: border-box;
        }
        .pet-info-label-group {
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--vp-muted);
        }
        .pet-row-icon {
          color: var(--vp-hint);
          flex-shrink: 0;
        }
        .pet-info-label {
          font-size: 10.5px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }
        .pet-info-value {
          font-size: 13px;
          font-weight: 700;
          color: var(--vp-ink);
          text-align: left;
        }
        .text-monospace {
          font-family: monospace;
          letter-spacing: 0.5px;
        }
        .pet-edit-trigger-btn {
          width: 100%;
          background: var(--vp-surface);
          border: none;
          color: var(--vp-ink);
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          padding: 10px;
          border-radius: var(--vp-r-sm);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: background var(--vp-t-fast);
        }
        .pet-edit-trigger-btn:hover {
          background: var(--vp-border-md);
        }
        
        /* Edit Mode Styling */
        .pet-details-edit {
          display: flex;
          flex-direction: column;
        }
        .pet-edit-inputs {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 20px;
        }
        .pet-edit-row {
          display: flex;
          gap: 12px;
        }
        .flex-1 {
          flex: 1;
        }
        .pet-edit-label {
          display: flex;
          flex-direction: column;
          gap: 6px;
          font-size: 12px;
          font-weight: 600;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .pet-edit-actions {
          display: flex;
          gap: 12px;
        }

        @media (min-width: 768px) {
          .pet-info-card {
            padding: 24px;
          }
          .pet-profile-header-main {
            flex-direction: column;
            align-items: center;
            text-align: center;
            gap: 12px;
            margin-bottom: 24px;
          }
          .pet-avatar-container {
            width: 120px;
            height: 120px;
          }
          .pet-avatar-upload-btn {
            width: 30px;
            height: 30px;
            bottom: 2px;
            right: 2px;
          }
          .pet-profile-name-section {
            align-items: center;
            gap: 6px;
          }
          .pet-name {
            font-size: 24px;
          }
          .pet-info-grid {
            grid-template-columns: 1fr;
            gap: 12px;
            margin-bottom: 20px;
          }
          .pet-info-row {
            flex-direction: row;
            justify-content: space-between;
            align-items: center;
            padding: 8px 0;
            background: transparent;
            border-bottom: var(--vp-border-width) solid var(--vp-border);
            border-radius: 0;
            gap: 0;
          }
          .pet-info-row:last-child {
            border-bottom: none;
          }
          .pet-info-label {
            font-size: 13.5px;
            text-transform: none;
            letter-spacing: 0;
          }
          .pet-info-value {
            font-size: 13.5px;
            text-align: right;
          }
        }
      `}</style>
    </div>
  )
}
