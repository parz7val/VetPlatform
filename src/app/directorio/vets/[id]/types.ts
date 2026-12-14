import { MapPin, Video, Calendar } from 'lucide-react'
import type { EnrichedMedicalService } from './components/VetServicesMarketplace'

export interface VetProfileData {
  id: string
  full_name: string
  avatar_url: string | null
  email: string
  clinic: {
    id: string
    name: string
    slug: string
  } | null
  rating: {
    average: number
    count: number
  }
  city?: string | null
  state?: string | null
  country?: string | null
  gender?: string | null
}

export interface VetScheduleSlot {
  day: string
  shortDay: string
  status: 'available' | 'unavailable'
  slots: string[]
}

export interface VetProfileClientProps {
  vet: VetProfileData
  services: EnrichedMedicalService[]
  initialIsPrimary: boolean
  ownerProfileId: string
  viewerRole?: 'pet_owner' | 'veterinarian'
  initialIsColleague?: boolean
  petsAttended?: number
  viewerProfileId?: string
  schedules?: VetScheduleSlot[]
}

export interface ServiceReview {
  id: string
  author: string
  rating: number
  comment: string
  date: string
}

export const MODALITY_LABELS = {
  presencial:   { label: 'Presencial',   color: '#0284c7', bg: '#f0f9ff', Icon: MapPin },
  videollamada: { label: 'Videollamada', color: '#059669', bg: '#ecfdf5', Icon: Video },
  ambas:        { label: 'Presencial u Online', color: '#7c3aed', bg: '#f5f3ff', Icon: Calendar },
} as const

export function getVetDisplayName(vet: { full_name: string; gender?: string | null }): string {
  const prefix = vet.gender === 'male' ? 'Dr.' : vet.gender === 'female' ? 'Dra.' : 'Dr/a.'
  return vet.full_name.toLowerCase().startsWith('dr.') || vet.full_name.toLowerCase().startsWith('dra.')
    ? vet.full_name
    : `${prefix} ${vet.full_name}`
}
