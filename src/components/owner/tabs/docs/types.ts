import type { PetFile, Prescription } from '@/types'

export type SubTabKey = 'passport' | 'insurance' | 'informes'
export type InformesFilter = 'all' | 'reports' | 'prescriptions'
export type InsuranceSubTab = 'rc' | 'medico'

export interface ToastItem {
  id: string
  message: string
  type: 'success' | 'error'
}

export type CombinedInformeItem =
  | { id: string; type: 'file'; date: string; raw: PetFile }
  | { id: string; type: 'prescription'; date: string; raw: Prescription }
