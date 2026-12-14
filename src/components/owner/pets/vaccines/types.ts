import type { RecordWithVet, VaccineRows, VaccineAlerts } from '@/types'

export interface PetVaccinesTrackerProps {
  records: RecordWithVet[]
  species: string
  petId: string
  /** Filas precomputadas en el servidor */
  initialRows: VaccineRows
  /** Alertas precomputadas en el servidor */
  vaccineAlerts: VaccineAlerts
}

export type VaccineTabType = 'obligatory' | 'recommended'

export interface VaccineFormState {
  name: string
  appliedDate: string
  nextDate: string
  lot: string
}
