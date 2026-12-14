import React from 'react'
import {
  Stethoscope,
  Syringe,
  Scissors,
  Microscope,
  AlertTriangle,
  Smile,
  Activity,
  MapPin,
  Video,
  Calendar,
} from 'lucide-react'
import type { ClinicalCategory } from '@/services/vet/services.utils'

export interface EnrichedMedicalService {
  id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
  modality: 'presencial' | 'videollamada' | 'ambas'
  clinical_category?: ClinicalCategory | null
  is_bundleable?: boolean
  is_home_service?: boolean
  is_emergency?: boolean
  cancellation_policy?: string
}

export interface VetServicesMarketplaceProps {
  vetId: string
  vetName: string
  services: EnrichedMedicalService[]
  servicesMetrics: Record<string, { average: number; count: number }>
  onSelectService: (service: EnrichedMedicalService) => void
}

export type SortByOption = 'featured' | 'price_asc' | 'price_desc' | 'rating' | 'duration_asc'

export interface FrequentlyBookedPack {
  items: EnrichedMedicalService[]
  totalRawPrice: number
  packPrice: number
  savings: number
  discountPercent: number
}

export const CATEGORY_ICONS: Record<
  string,
  React.ComponentType<{ size?: number; className?: string }>
> = {
  consulta: Stethoscope,
  preventiva: Syringe,
  cirugia: Scissors,
  diagnostico: Microscope,
  emergencia: AlertTriangle,
  odontologia: Smile,
  rehabilitacion: Activity,
}

export const MODALITY_CONFIG = {
  presencial: { label: 'Presencial en Clínica', icon: MapPin },
  videollamada: { label: 'Videoconsulta Online', icon: Video },
  ambas: { label: 'Presencial u Online', icon: Calendar },
}

export function checkRequiresFasting(service: EnrichedMedicalService): boolean {
  const text = `${service.name} ${service.description || ''}`.toLowerCase()
  return /(ayun|cirug|sedac|quirof|anestes|perfil bioquimic|hemograma|ecograf)/i.test(text)
}
