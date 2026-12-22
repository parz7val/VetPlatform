import type { Pet } from '@/types'
import { parseSafeDate } from '@/lib/utils/date'

export interface PetEditFormState {
  name: string
  species: Pet['species']
  breed: string
  birth_date: string
  weight: string
  gender: 'male' | 'female' | string
  neutered: boolean
  microchip: string
}

export const PET_SPECIES_LABELS: Record<string, string> = {
  dog: 'Perro',
  cat: 'Gato',
  bird: 'Ave',
  rabbit: 'Conejo',
  other: 'Otro',
}

export function petToEditFormState(pet: Pet): PetEditFormState {
  return {
    name: pet.name ?? '',
    species: pet.species ?? 'dog',
    breed: pet.breed ?? '',
    birth_date: pet.birth_date ?? '',
    weight: pet.weight != null ? String(pet.weight) : '',
    gender: pet.gender ?? 'male',
    neutered: pet.neutered ?? false,
    microchip: pet.microchip ?? '',
  }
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

export const PET_INFO_CARD_CSS = `
  .pet-info-card { width: 100%; box-sizing: border-box; padding: 16px; }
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
  .pet-avatar-wrapper { display: flex; justify-content: center; margin-bottom: 0; }
  .edit-avatar-margin { margin-bottom: 16px; }
  .pet-avatar-container { position: relative; width: 80px; height: 80px; }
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
  .pet-avatar-upload-btn:hover { background: var(--vp-surface); }
  .pet-avatar-upload-btn:active { transform: scale(0.92); }
  .pet-profile-name-section { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; }
  .pet-name-header { display: flex; align-items: center; gap: 6px; }
  .pet-name {
    font-family: var(--vp-font-display);
    font-size: 20px;
    font-weight: 800;
    color: var(--vp-ink);
    margin: 0;
    line-height: 1.1;
    letter-spacing: -0.01em;
  }
  .pet-paw-icon { color: var(--vp-coral); }
  .pet-sub-details { font-size: 13px; color: var(--vp-muted); margin: 0; }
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
  .pet-info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 16px; }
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
  .pet-info-label-group { display: flex; align-items: center; gap: 6px; color: var(--vp-muted); }
  .pet-row-icon { color: var(--vp-hint); flex-shrink: 0; }
  .pet-info-label { font-size: 10.5px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.02em; }
  .pet-info-value { font-size: 13px; font-weight: 700; color: var(--vp-ink); text-align: left; }
  .text-monospace { font-family: monospace; letter-spacing: 0.5px; }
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
  .pet-edit-trigger-btn:hover { background: var(--vp-border-md); }
  .pet-details-edit { display: flex; flex-direction: column; }
  .pet-edit-inputs { display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px; }
  .pet-edit-row { display: flex; gap: 12px; }
  .flex-1 { flex: 1; }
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
  .pet-edit-actions { display: flex; gap: 12px; }
  @media (min-width: 768px) {
    .pet-info-card { padding: 24px; }
    .pet-profile-header-main {
      flex-direction: column;
      align-items: center;
      text-align: center;
      gap: 12px;
      margin-bottom: 24px;
    }
    .pet-avatar-container { width: 120px; height: 120px; }
    .pet-avatar-upload-btn { width: 30px; height: 30px; bottom: 2px; right: 2px; }
    .pet-profile-name-section { align-items: center; gap: 6px; }
    .pet-name { font-size: 24px; }
    .pet-info-grid { grid-template-columns: 1fr; gap: 12px; margin-bottom: 20px; }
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
    .pet-info-row:last-child { border-bottom: none; }
    .pet-info-label { font-size: 13.5px; text-transform: none; letter-spacing: 0; }
    .pet-info-value { font-size: 13.5px; text-align: right; }
  }
`
