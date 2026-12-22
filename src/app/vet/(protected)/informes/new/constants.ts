import type { RecordForm } from '@/components/vet/clinical-form/constants'

export const REPORT_VISIT_TYPES = [
  { value: 'consultation', label: 'Informe General',    color: '#2563eb' },
  { value: 'inmediata',    label: 'Urgente / Inmediato', color: '#dc2626' },
  { value: 'surgery',      label: 'Cirugía',             color: '#7c3aed' },
  { value: 'followup',     label: 'Seguimiento',         color: '#0891b2' },
  { value: 'vaccination',  label: 'Vacunación',          color: '#16a34a' },
  { value: 'checkup',      label: 'Control',             color: '#d97706' },
]

export const REPORT_TYPE_TEMPLATES: Record<string, Partial<RecordForm>> = {
  consultation: {
    visit_type: 'consultation',
    reason: 'Consulta clínica de rutina',
  },
  followup: {
    visit_type: 'followup',
    reason: 'Seguimiento clínico de patología',
  },
  checkup: {
    visit_type: 'checkup',
    reason: 'Evaluación para alta médica',
    diagnosis: 'Paciente clínicamente sano para alta',
    notes: 'Se recomienda reincorporación progresiva a la rutina normal.',
  },
  clinical_report: {
    visit_type: 'consultation',
    reason: 'Emisión de informe de salud y estado general',
  },
  incapacity: {
    visit_type: 'followup',
    reason: 'Certificación de incapacidad / reposo temporal',
    notes: 'Reposo absoluto recomendado. Evitar esfuerzos y juegos de alta intensidad.',
  },
  other: {
    visit_type: 'consultation',
    reason: 'Certificado sanitario / Otros oficios',
  },
}
