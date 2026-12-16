import type React from 'react'

export const informeTextareaStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  fontSize: 13,
  color: '#334155',
  lineHeight: 1.5,
  resize: 'vertical',
  outline: 'none',
  fontFamily: 'inherit',
}

export const informeLabelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  color: '#94a3b8',
  letterSpacing: 0.3,
  marginBottom: 4,
  textTransform: 'uppercase',
}

export const VISIT_TYPE_LABELS: Record<string, string> = {
  consultation: 'Consulta',
  inmediata: 'Inmediata',
  surgery: 'Cirugía',
  followup: 'Seguimiento',
  vaccination: 'Vacunación',
  checkup: 'Chequeo',
}

export const BODY_SYSTEM_LABELS: Record<string, string> = {
  cardiovascular: 'Cardiovascular',
  respiratory: 'Respiratorio',
  digestive: 'Digestivo',
  musculoskeletal: 'Musculoesquelético',
  skin: 'Piel',
  lymph_nodes: 'Ganglios linfáticos',
}

export const DOSE_TYPE_LABELS: Record<string, string> = {
  '1': '1ª Dosis',
  '2': '2ª Dosis',
  refuerzo: 'Refuerzo',
  unica: 'Dosis Única',
}

export const DRAFT_TEXT_AREAS: Array<{
  field: 'diagnosis' | 'treatment' | 'prognosis' | 'notes'
  label: string
  placeholder: string
}> = [
  { field: 'diagnosis', label: 'Diagnóstico', placeholder: 'Diagnóstico…' },
  { field: 'treatment', label: 'Tratamiento', placeholder: 'Tratamiento…' },
  { field: 'prognosis', label: 'Pronóstico', placeholder: 'Pronóstico…' },
  { field: 'notes', label: 'Notas', placeholder: 'Notas adicionales…' },
]
