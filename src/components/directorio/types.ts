declare global {
  interface Window {
    L: any
  }
}

export interface Veterinarian {
  id: string
  user_id: string
  full_name: string
  avatar_url: string | null
  email: string
  role: string
  is_live: boolean
  is_available?: boolean
  location: any
  clinics: string
  clinic: {
    id: string
    name: string
    slug: string
  } | null
  rating: {
    average: number
    count: number
  }
  lat?: number
  lng?: number
  distance?: number
  city?: string | null
  state?: string | null
  country?: string | null
}

export interface ServiceWithLocation {
  id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
  modality: string
  location: {
    lat: number
    lng: number
    address: string | null
  }
  vet_id: string
  vet_name: string
  vet_avatar_url: string | null
  distance?: number
}

export interface ExternalPlace {
  id: string
  name: string
  address: string
  coordinate: {
    lat: number
    lng: number
  }
}

export interface BookingWizardParams {
  returnToStep?: string
  pet_id?: string
  reason?: string
  type?: string
  modality?: string
  reschedule?: string
  back_to?: string
}

export interface InteractiveVetSectionProps {
  vets: Veterinarian[]
  services?: ServiceWithLocation[]
  primaryVetId: string | null
  tutorLocation: any
  isSelectionMode?: boolean
  bookingParams?: BookingWizardParams
}

export const MADRID_SOL = { lat: 40.416785, lng: -3.70379 }
export const EMPTY_SERVICES: ServiceWithLocation[] = []

export function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3
  const phi1 = (lat1 * Math.PI) / 180
  const phi2 = (lat2 * Math.PI) / 180
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}
