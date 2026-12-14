/**
 * Medical Services Pure Utils & Interfaces
 * Contiene funciones puras de utilidad sin dependencias de servidor/Next.js headers.
 */

export type ClinicalCategory =
  | 'consulta'
  | 'preventiva'
  | 'cirugia'
  | 'diagnostico'
  | 'emergencia'
  | 'odontologia'
  | 'rehabilitacion'

export interface ClinicalCategoryInfo {
  id: ClinicalCategory
  label: string
  icon: string
  color: string
  bgColor: string
  borderColor: string
}

export const CLINICAL_CATEGORIES: Record<ClinicalCategory, ClinicalCategoryInfo> = {
  consulta: {
    id: 'consulta',
    label: 'Consultas y Revisiones',
    icon: '🩺',
    color: '#0284c7',
    bgColor: '#e0f2fe',
    borderColor: '#7dd3fc'
  },
  preventiva: {
    id: 'preventiva',
    label: 'Medicina Preventiva',
    icon: '💉',
    color: '#16a34a',
    bgColor: '#dcfce7',
    borderColor: '#86efac'
  },
  cirugia: {
    id: 'cirugia',
    label: 'Cirugía y Quirófano',
    icon: '✂️',
    color: '#dc2626',
    bgColor: '#fee2e2',
    borderColor: '#fca5a5'
  },
  diagnostico: {
    id: 'diagnostico',
    label: 'Diagnóstico y Laboratorio',
    icon: '🔬',
    color: '#2563eb',
    bgColor: '#dbeafe',
    borderColor: '#93c5fd'
  },
  emergencia: {
    id: 'emergencia',
    label: 'Urgencias y Emergencias',
    icon: '🚨',
    color: '#e11d48',
    bgColor: '#ffe4e6',
    borderColor: '#fda4af'
  },
  odontologia: {
    id: 'odontologia',
    label: 'Odontología y Limpieza',
    icon: '🦷',
    color: '#0d9488',
    bgColor: '#ccfbf1',
    borderColor: '#5eead4'
  },
  rehabilitacion: {
    id: 'rehabilitacion',
    label: 'Rehabilitación y Terapias',
    icon: '🐾',
    color: '#7c3aed',
    bgColor: '#f3e8ff',
    borderColor: '#d8b4fe'
  }
}

export interface MedicalService {
  id: string
  vet_id: string
  name: string
  description: string | null
  price: number
  duration_minutes: number
  rest_minutes?: number
  is_emergency?: boolean
  modality: 'presencial' | 'videollamada' | 'ambas'
  is_active: boolean
  created_at: string
  is_home_service?: boolean
  location_lat?: number | null
  location_lng?: number | null
  location_address?: string | null
  is_bundleable?: boolean
  available_regions?: string[]
  cancellation_policy?: '2h' | '8h' | '24h' | 'never'
  clinical_category?: ClinicalCategory | null
}

/**
 * Función pura: Extrae la descripción limpia y la etiqueta de color ||color:#hex
 */
export function parseDescriptionAndColor(desc: string | null) {
  if (!desc) return { color: '#3b82f6', cleanDesc: '' }
  const match = desc.match(/\|\|color:(#[0-9a-fA-F]{6}|[a-zA-Z]+)/)
  if (match) {
    const color = match[1]
    const cleanDesc = desc.replace(/\|\|color:(#[0-9a-fA-F]{6}|[a-zA-Z]+)/, '').trim()
    return { color, cleanDesc }
  }
  return { color: '#3b82f6', cleanDesc: desc }
}

/**
 * Infiere inteligentemente la categoría clínica sugerida según el nombre y descripción del servicio
 */
export function inferClinicalCategory(name: string, description?: string | null): ClinicalCategory {
  const rawText = `${name || ''} ${description || ''}`
  // Normalización Unicode de acentos y conversión a minúsculas
  const text = rawText
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

  // 1. Cirugía y Quirófano
  if (/(cirugia|quirofano|castrac|esterilizac|ovariohist|orquiect|sutura|biopsia|amputac|masect|hernia|traumatolog|operac)/i.test(text)) {
    return 'cirugia'
  }
  // 2. Odontología y Limpieza
  if (/(diente|dental|odontol|limpieza dental|profilaxis|tartrect|encia|exodoncia|sarro|caries|boca)/i.test(text)) {
    return 'odontologia'
  }
  // 3. Medicina Preventiva
  if (/(vacun|desparasit|\bmicrochip\b|\bchip\b|rabia|pentavalente|triple felina|pipeta|pastilla|inmuniz)/i.test(text)) {
    return 'preventiva'
  }
  // 4. Diagnóstico y Laboratorio
  if (/(ecograf|radiograf|rayos x|\brx\b|sangre|hemograma|perfil|coprol|uroanal|laboratorio|ecocardiog|\btac\b|resonancia|analisis|\becg\b)/i.test(text)) {
    return 'diagnostico'
  }
  // 5. Urgencias y Emergencias
  if (/(urgenc|emergenc|24\/7|24h|critic|intoxica|trauma|shock)/i.test(text)) {
    return 'emergencia'
  }
  // 6. Rehabilitación y Terapias
  if (/(fisioterap|rehabilitac|hidroterap|laser|masaje|terapia|acupuntura|kinesiolog)/i.test(text)) {
    return 'rehabilitacion'
  }
  // 7. Consultas y Revisiones (Default / Fallback)
  return 'consulta'
}

/**
 * Categorías clínicas que requieren atención presencial obligatoria (incompatibles con videollamada)
 */
export const PRESENCIAL_ONLY_CATEGORIES: ClinicalCategory[] = [
  'cirugia',
  'odontologia',
  'rehabilitacion',
  'preventiva',
  'diagnostico'
]

/**
 * Verifica si una categoría clínica requiere atención exclusivamente presencial
 */
export function isPresencialOnlyCategory(category?: string | null): boolean {
  if (!category) return false
  return PRESENCIAL_ONLY_CATEGORIES.includes(category as ClinicalCategory)
}

/**
 * Obtiene la modalidad compatible para una categoría dada.
 * Si la categoría exige presencialidad obligatoria, retorna 'presencial'.
 */
export function getCompatibleModality(
  category: ClinicalCategory | string | null | undefined,
  requestedModality: 'presencial' | 'videollamada' | 'ambas'
): 'presencial' | 'videollamada' | 'ambas' {
  if (isPresencialOnlyCategory(category)) {
    return 'presencial'
  }
  return requestedModality
}

/**
 * Función pura: Construye la descripción unificada con el código de color para la agenda.
 */
export function buildDescriptionWithColor(cleanDesc: string, color: string) {
  const trimmed = cleanDesc.trim()
  return trimmed ? `${trimmed} ||color:${color}` : `||color:${color}`
}

/**
 * Función pura: Valida los campos requeridos y restricciones numéricas de un servicio.
 */
export function validateMedicalServicePayload(payload: Partial<MedicalService>): { valid: boolean; error?: string } {
  if (!payload.name || !payload.name.trim()) {
    return { valid: false, error: 'El nombre del servicio es obligatorio.' }
  }
  if (payload.price === undefined || payload.price === null || isNaN(payload.price) || payload.price < 0) {
    return { valid: false, error: 'El precio debe ser un número mayor o igual a 0.' }
  }
  if (payload.is_active !== false && !payload.clinical_category) {
    return { valid: false, error: 'Debe seleccionar una categoría clínica para activar el servicio.' }
  }
  if (payload.clinical_category && !CLINICAL_CATEGORIES[payload.clinical_category]) {
    return { valid: false, error: 'La categoría clínica seleccionada no es válida.' }
  }
  // Enforzar modalidad presencial para categorías incompatibles con videollamada
  if (payload.clinical_category && isPresencialOnlyCategory(payload.clinical_category)) {
    if (payload.modality && payload.modality !== 'presencial') {
      const catInfo = CLINICAL_CATEGORIES[payload.clinical_category]
      return {
        valid: false,
        error: `La categoría clínica "${catInfo?.label || payload.clinical_category}" exige atención presencial obligatoria (no se permiten videollamadas para procedimientos quirúrgicos o físicos).`
      }
    }
    payload.modality = 'presencial'
  }
  return { valid: true }
}
