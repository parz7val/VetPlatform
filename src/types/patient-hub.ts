// ============================================================
// PatientHealthHub — Type Contracts
// Plantilla 4: Unificación de Informes Clínicos y Recetas
//
// ARQUITECTURA: Single-Tenant (filtrado estricto por vet_id)
// Estos tipos son contratos de datos entre el Server Action
// y los componentes de presentación. Ninguna lógica de
// negocio debe residir en los componentes que los consumen.
// ============================================================

// ── Tab Switcher Discriminant ──────────────────────────────
/**
 * Discriminante del estado del Tab Switcher.
 * 'clinical' es el tab por defecto (defaultActiveTab).
 */
export type PatientHubTab = 'clinical' | 'wellness'

// ── Clinical Reports (Informes Clínicos) ──────────────────
/**
 * Shape compacto de un informe clínico para renderizado en lista.
 * Solo contiene los campos necesarios para el widget del dashboard.
 * No incluye campos de detalle (medications, physical_exam, etc.)
 * que solo se cargan en la vista de detalle `/vet/informes/[id]`.
 */
export interface ClinicalReportSummary {
  /** UUID del Registro clínico */
  id: string
  /** Fecha de la visita en formato ISO: YYYY-MM-DD */
  visit_date: string
  /**
   * Tipo de visita: 'consultation' | 'followup' | 'inmediata' |
   * 'surgery' | 'vaccination' | 'checkup' | string
   */
  visit_type: string
  /** Motivo principal de la consulta */
  reason: string
  /** Diagnóstico (puede ser null si aún no se ha emitido) */
  diagnosis: string | null
  /** Nombre de la mascota asociada al informe */
  pet_name: string | null
  /** Especie de la mascota (para mostrar el ícono correspondiente) */
  pet_species: string | null
}

// ── Prescriptions / Wellness (Bienestar y Recetas) ────────
/**
 * Shape compacto de una receta electrónica para renderizado en lista.
 * Incluye solo el primer medicamento para preview en el widget.
 */
export interface PrescriptionSummary {
  /** UUID de la receta */
  id: string
  /** Timestamp ISO de creación */
  created_at: string
  /** Nombre del primer medicamento prescrito (preview) */
  primary_medication_name: string | null
  /** Dosis del primer medicamento (preview) */
  primary_medication_dose: string | null
  /** Total de medicamentos en la receta */
  medications_count: number
  /** Nombre de la mascota asociada a la receta */
  pet_name: string | null
  /** Instrucciones de dieta (puede ser null) */
  diet_instructions: string | null
}

// ── Per-Module Result Wrappers ─────────────────────────────
/**
 * Resultado del módulo de Informes Clínicos.
 * El campo `error` permite degradación elegante aislada:
 * si este módulo falla, el módulo de Recetas no se ve afectado.
 */
export interface PatientHubReportsResult {
  data: ClinicalReportSummary[]
  error: string | null
}

/**
 * Resultado del módulo de Recetas (servicio de IA/bienestar).
 * El campo `error` permite degradación elegante aislada:
 * si este módulo falla (ej: servicio de IA no disponible),
 * el módulo de Informes sigue operativo.
 */
export interface PatientHubPrescriptionsResult {
  data: PrescriptionSummary[]
  error: string | null
}

// ── Unified Hub Result ─────────────────────────────────────
/**
 * Resultado unificado del Server Action `getPatientHubData()`.
 * Ambos módulos se cargan en paralelo (Promise.all) y cada uno
 * lleva su propio campo de error para soportar fallos parciales.
 */
export interface PatientHubResult {
  reports: PatientHubReportsResult
  prescriptions: PatientHubPrescriptionsResult
}

// ── Visit Type Label Map ───────────────────────────────────
/**
 * Mapa de etiquetas legibles por humano para los tipos de visita.
 * Centralizado aquí para evitar duplicación entre componentes.
 */
export const VISIT_TYPE_LABELS: Record<string, string> = {
  consultation: 'General',
  inmediata:    'Urgente',
  surgery:      'Cirugía',
  followup:     'Seguimiento',
  vaccination:  'Vacunación',
  checkup:      'Control',
} as const

/**
 * Variantes de color para la badge de tipo de visita.
 * 'urgent' usa var(--vp-danger) / var(--vp-danger-fg).
 * 'default' usa var(--vp-info) / var(--vp-info-fg).
 */
export type VisitTypeBadgeVariant = 'urgent' | 'default'

export function getVisitTypeBadgeVariant(visitType: string): VisitTypeBadgeVariant {
  return visitType === 'inmediata' ? 'urgent' : 'default'
}
