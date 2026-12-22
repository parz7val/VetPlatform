import { FileText, FileCheck, Stethoscope, CalendarDays, FileCode, Clock } from 'lucide-react'
import type { VisitType } from './ReportPreviewModal'

export type InformesMedication = {
  name: string
  dose?: string
  frequency?: string
  duration?: string
  route?: string
}

export type PrescriptionItem = {
  id: string
  created_at: string
  medications: InformesMedication[]
  diet_instructions: string | null
  general_notes: string | null
  is_active?: boolean
  pets: {
    name: string
    species: string
    breed?: string | null
    photo_url?: string | null
    owner_id?: string
    profiles?: { full_name: string } | null
  } | null
}

export const VISIT_TYPES: Record<VisitType, { label: string; color: string; bg: string }> = {
  consultation: { label: 'General', color: '#3ba99c', bg: 'rgba(59, 169, 156, 0.1)' },
  inmediata:    { label: 'Urgente', color: '#ef4444', bg: '#fee2e2' },
  surgery:      { label: 'Cirugía', color: '#8b5cf6', bg: '#f5f3ff' },
  followup:     { label: 'Control', color: '#06b6d4', bg: '#ecfeff' },
  vaccination:  { label: 'Vacunas', color: '#10b981', bg: '#e6fffa' },
  checkup:      { label: 'Chequeo', color: '#f59e0b', bg: '#fef3c7' },
}

export const INFORMES_TEMPLATES = [
  { label: 'Consulta general',  icon: FileText,     type: 'consultation',    desc: 'Borrador estándar de consulta médica básica.' },
  { label: 'Seguimiento',       icon: Clock,        type: 'followup',        desc: 'Evolución de tratamientos o patologías en curso.' },
  { label: 'Alta médica',       icon: FileCheck,    type: 'checkup',         desc: 'Egreso de hospitalización o fin de tratamiento.' },
  { label: 'Informe clínico',   icon: Stethoscope,  type: 'clinical_report', desc: 'Constantes vitales e historial físico.' },
  { label: 'Incapacidad',       icon: CalendarDays, type: 'incapacity',      desc: 'Cuidados recomendados en casa.' },
  { label: 'Oficios / Otros',   icon: FileCode,     type: 'other',           desc: 'Informes legales, derivaciones y otros.' },
]
