export type OwnerProfile = {
  id?: string | null
  full_name: string | null
  email: string | null
  phone: string | null
  avatar_url?: string | null
  photo_url?: string | null
}

export type PetSummary = {
  id: string
  name: string
  species: string
  breed: string | null
  birth_date: string | null
  weight: number | null
  sex?: string | null
  microchip?: string | null
  photo_url?: string | null
  owner_id?: string | null
  owner?: OwnerProfile | null
  profiles?: OwnerProfile | OwnerProfile[] | null
}

export type VetProfile = {
  full_name: string
  license_number: string | null
  phone: string | null
  signature_url?: string | null
  avatar_url?: string | null
}

export type TreatmentData = {
  petId: string
  startDate: string
  route: string
  medicationName: string
  presentation: string
  dosePerTake: string
  doseUnit: string
  frequency: string
  schedulePauta: string
  totalDurationDays: string
  durationUnit: string
  observations: string
}

export type GeneratedRx = {
  number: number
  availableFrom: string
  pillRange: string
  dose: string
  pauta: string
  status: 'Borrador'
}

export interface CustomSelectOption {
  label: string
  value: string
  hint?: string
}
