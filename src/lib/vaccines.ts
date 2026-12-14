/**
 * src/lib/vaccines.ts
 *
 * Lógica de negocio para vacunas — server-safe (sin browser APIs).
 * Se importa tanto en Server Components (Next.js) como en componentes
 * cliente para recomputo post-mutación del tutor.
 *
 * Invariante: `nowMs` se pasa como argumento, nunca se llama `Date.now()`
 * internamente. Esto permite fijar el timestamp en el servidor y pasarlo
 * al cliente, garantizando coherencia en el cómputo de estados.
 */

import type { RecordWithVet } from '@/types'

// ── Tipos exportados ───────────────────────────────────────────────────────

export type VaccineStatus = 'pending' | 'overdue' | 'upcoming' | 'active' | 'applied'
export type VaccineSource = 'vet' | 'owner'

export interface HistoricalDose {
  appliedDate?: string
  nextDate?: string
  lot?: string
  expirationDate?: string
  doseType?: string
  source: VaccineSource
  vetName?: string
}

export interface VaccineRow {
  name: string
  /** Estado clínico calculated en servidor */
  status: VaccineStatus
  appliedDate?: string
  nextDate?: string
  /** Días hasta la próxima dosis. Negativo = vencida. */
  daysRemaining?: number
  lot?: string
  expirationDate?: string
  doseType?: string
  source?: VaccineSource
  history?: HistoricalDose[]
}

export interface VaccineRows {
  obligatory: VaccineRow[]
  recommended: VaccineRow[]
}

export interface VaccineAlerts {
  overdue: VaccineRow[]   // status === 'overdue'
  upcoming: VaccineRow[]  // status === 'upcoming'
  pending: VaccineRow[]   // status === 'pending'
}

// ── Calendarios de vacunación ──────────────────────────────────────────────

export const DOG_SCHEDULE = {
  obligatory: ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa'],
  recommended: ['Leptospirosis', 'Tos de las perreras', 'Leishmaniasis'],
} as const

export const CAT_SCHEDULE = {
  obligatory: ['Triple felina', 'Rabia'],
  recommended: ['Leucemia felina', 'Clamidia'],
} as const

// ── Diccionario de Sinónimos y Vacunas Polivalentes ───────────────────────

const VACCINE_ALIASES: Record<string, string> = {
  // Rabia
  'antirrabica': 'Rabia',
  'antirrábica': 'Rabia',
  'vacuna rabia': 'Rabia',
  'rabia 1 año': 'Rabia',
  'rabia anual': 'Rabia',

  // Parvovirus
  'parvo': 'Parvovirus',
  'parvovirus canino': 'Parvovirus',

  // Moquillo
  'distemper': 'Moquillo',
  'moquillo canino': 'Moquillo',

  // Hepatitis
  'hepatitis': 'Hepatitis infecciosa',
  'adenovirus canino': 'Hepatitis infecciosa',

  // Triple felina
  'triple viral felina': 'Triple felina',
  'tvr': 'Triple felina',
  'panleucopenia': 'Triple felina',
  'calicivirus': 'Triple felina',
}

const COMBO_VACCINE_MAP: Record<string, string[]> = {
  'séxtuple': ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa'],
  'sextuple': ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa'],
  'dhppi': ['Moquillo', 'Parvovirus', 'Hepatitis infecciosa'],
  'octuple': ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa', 'Leptospirosis'],
  'óctuple': ['Rabia', 'Moquillo', 'Parvovirus', 'Hepatitis infecciosa', 'Leptospirosis'],
  'quintuple': ['Moquillo', 'Parvovirus', 'Hepatitis infecciosa'],
  'quíntuple': ['Moquillo', 'Parvovirus', 'Hepatitis infecciosa'],
}

/** Normaliza un nombre de vacuna a su equivalente canónico según el catálogo. */
export function normalizeVaccineName(rawName: string): string {
  if (!rawName) return ''
  const trimmed = rawName.trim()
  const lower = trimmed.toLowerCase()

  // Buscar coincidencia exacta en alías
  if (VACCINE_ALIASES[lower]) {
    return VACCINE_ALIASES[lower]
  }

  // Buscar substring en alías conocidos
  for (const [alias, canonical] of Object.entries(VACCINE_ALIASES)) {
    if (lower.includes(alias)) {
      return canonical
    }
  }

  // Si no coincide con alías, devolver con primera letra mayúscula
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
}

/** Desglosa una vacuna polivalente/combo en sus componentes individuales. */
export function expandComboVaccine(rawName: string): string[] {
  if (!rawName) return []
  const lower = rawName.trim().toLowerCase()

  for (const [comboKey, components] of Object.entries(COMBO_VACCINE_MAP)) {
    if (lower.includes(comboKey)) {
      return components
    }
  }

  return [normalizeVaccineName(rawName)]
}

// ── Prioridad de ordenamiento ──────────────────────────────────────────────

const STATUS_PRIORITY: Record<VaccineStatus, number> = {
  pending:  0,  // ausente / nunca registrada
  overdue:  1,  // vencida (daysRemaining < 0)
  upcoming: 2,  // próxima a vencer (0 <= daysRemaining <= 30)
  active:   3,  // al día (daysRemaining > 30)
  applied:  4,  // aplicada sin fecha próxima
}

// ── Helpers internos ───────────────────────────────────────────────────────

interface DoseApplication {
  applied_date: string
  next_date: string
  lot: string
  expiration_date?: string
  dose_type?: string
  source: VaccineSource
  vet_name?: string
}

/** Construye un mapa vacuna-normalizada → lista completa de aplicaciones históricas.
 *  Preserva todas las dosis aplicadas en el tiempo sin sobreescribir.
 *  Soporta tanto formato documental JSONB (consultas veterinarias) como columnas relacionales (tutor/móvil). */
function buildAppliedMap(
  records: RecordWithVet[]
): Map<string, DoseApplication[]> {
  const map = new Map<string, DoseApplication[]>()
  const sorted = [...records].sort((a, b) => {
    const dateA = a.visit_date || (a as any).applied_date || (a as any).created_at || ''
    const dateB = b.visit_date || (b as any).applied_date || (b as any).created_at || ''
    return dateB.localeCompare(dateA)
  })

  for (const record of sorted) {
    const isOwnerDeclared = (record.notes && record.notes.includes('[DECLARACION_TUTOR]')) ||
      record.reason?.includes('tutor') ||
      ((record as any).type === 'vaccine' && !(record as any).vet_id) ||
      record.profiles?.full_name === 'Tutor'
    const source: VaccineSource = isOwnerDeclared ? 'owner' : 'vet'
    const vetName = record.profiles?.full_name || (isOwnerDeclared ? 'Tutor' : 'Veterinario')

    const appliedDate = (record as any).applied_date ||
      record.visit_date ||
      ((record as any).created_at ? (record as any).created_at.split('T')[0] : '')

    // Extraer lista de vacunas: array JSONB o campos columnares directos
    let vacList: Array<{ name: string; lot?: string; next_date?: string; expiration_date?: string; dose_type?: string }> = []
    if (Array.isArray(record.vaccines) && record.vaccines.length > 0) {
      vacList = record.vaccines
    } else if ((record as any).type === 'vaccine' || (record as any).title) {
      const recTitle = (record as any).title || record.reason || ''
      if (recTitle) {
        vacList = [{
          name: recTitle,
          lot: (record as any).lot || '',
          next_date: (record as any).next_due_date || (record as any).next_date || '',
        }]
      }
    }

    if (vacList.length === 0) continue

    // Desduplicar dentro del mismo registro
    const processedInRecord = new Set<string>()

    for (const vac of vacList) {
      if (!vac.name) continue
      const expandedNames = expandComboVaccine(vac.name)

      for (const canonicalName of expandedNames) {
        const normKey = canonicalName.toLowerCase()
        if (processedInRecord.has(normKey)) continue
        processedInRecord.add(normKey)

        const app: DoseApplication = {
          applied_date: appliedDate,
          next_date: vac.next_date || (record as any).next_due_date || '',
          lot: vac.lot || (record as any).lot || '',
          expiration_date: (vac as any).expiration_date || '',
          dose_type: (vac as any).dose_type || '',
          source,
          vet_name: vetName,
        }

        const existingList = map.get(normKey) ?? []
        existingList.push(app)
        map.set(normKey, existingList)
      }
    }
  }

  return map
}

/** Calcula el estado y días restantes con normalización segura a medianoche UTC. */
function resolveStatus(
  nextDateStr: string | undefined,
  nowMs: number
): { status: VaccineStatus; daysRemaining?: number } {
  if (!nextDateStr) {
    return { status: 'applied' }
  }
  const cleanNext = nextDateStr.split('T')[0].trim()
  const next = new Date(cleanNext + 'T00:00:00Z')
  if (isNaN(next.getTime())) {
    return { status: 'applied' }
  }

  // Normalizar hoy a medianoche UTC para resta entera exacta de días
  const todayDate = new Date(nowMs)
  const todayUTC = Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth(), todayDate.getUTCDate())
  const nextUTC = Date.UTC(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate())

  const daysRemaining = Math.floor((nextUTC - todayUTC) / (1000 * 60 * 60 * 24))

  if (daysRemaining < 0) return { status: 'overdue', daysRemaining }
  if (daysRemaining <= 30) return { status: 'upcoming', daysRemaining }
  return { status: 'active', daysRemaining }
}

/** Construye un VaccineRow a partir del historial completo de aplicaciones. */
function buildAppliedRow(
  name: string,
  doses: DoseApplication[],
  nowMs: number
): VaccineRow {
  const latest = doses[0]
  const { status, daysRemaining } = resolveStatus(latest.next_date || undefined, nowMs)

  const history: HistoricalDose[] = doses.map((d) => ({
    appliedDate: d.applied_date || undefined,
    nextDate: d.next_date || undefined,
    lot: d.lot || undefined,
    expirationDate: d.expiration_date || undefined,
    doseType: d.dose_type || undefined,
    source: d.source,
    vetName: d.vet_name,
  }))

  return {
    name,
    status,
    appliedDate: latest.applied_date || undefined,
    nextDate: latest.next_date || undefined,
    daysRemaining,
    lot: latest.lot || undefined,
    expirationDate: latest.expiration_date || undefined,
    doseType: latest.dose_type || undefined,
    source: latest.source,
    history,
  }
}

/** Compila una lista de VaccineRow para un tab, ordenadas por prioridad. */
function buildRows(
  schedule: readonly string[],
  appliedMap: Map<string, DoseApplication[]>,
  extras: VaccineRow[],
  nowMs: number
): VaccineRow[] {
  const rows: VaccineRow[] = []

  for (const canonicalName of schedule) {
    const doses = appliedMap.get(canonicalName.toLowerCase())
    if (doses && doses.length > 0) {
      rows.push(buildAppliedRow(canonicalName, doses, nowMs))
    } else {
      rows.push({ name: canonicalName, status: 'pending' })
    }
  }

  // Extras (vacunas aplicadas que no pertenecen a ningún schedule)
  rows.push(...extras)

  // Ordenar por prioridad clínica ascendente
  rows.sort((a, b) => STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status])

  return rows
}

// ── API pública ────────────────────────────────────────────────────────────

/**
 * Computa las filas de vacunas a partir de registros médicos y la especie.
 *
 * @param records  - Registros médicos con campo `vaccines` (RecordWithVet[])
 * @param species  - Especie de la mascota ('dog' | 'cat' | ...)
 * @param nowMs    - Timestamp fijo del servidor (Date.now() en el Server Component)
 * @returns        - { obligatory, recommended } con filas ordenadas por urgencia
 */
export function computeVaccineRows(
  records: RecordWithVet[],
  species: string,
  nowMs: number
): VaccineRows {
  const appliedMap = buildAppliedMap(records)
  const normSpecies = (species || '').trim().toLowerCase()
  const isDog = normSpecies === 'dog'
  const isCat = normSpecies === 'cat'

  const schedule = isDog ? DOG_SCHEDULE : isCat ? CAT_SCHEDULE : { obligatory: [], recommended: [] }
  const knownObligatory = new Set(schedule.obligatory.map(n => n.toLowerCase()))
  const knownRecommended = new Set(schedule.recommended.map(n => n.toLowerCase()))
  const allKnown = new Set([...knownObligatory, ...knownRecommended])

  const extraObligatory: VaccineRow[] = []

  appliedMap.forEach((doses, normName) => {
    const canonicalName = normalizeVaccineName(normName)
    const isKnown = allKnown.has(normName) || allKnown.has(canonicalName.toLowerCase())
    if (!isKnown) {
      extraObligatory.push(buildAppliedRow(canonicalName, doses, nowMs))
    } else if (!isDog && !isCat) {
      extraObligatory.push(buildAppliedRow(canonicalName, doses, nowMs))
    }
  })

  return {
    obligatory: buildRows(schedule.obligatory as readonly string[], appliedMap, extraObligatory, nowMs),
    recommended: buildRows(schedule.recommended as readonly string[], appliedMap, [], nowMs),
  }
}

/**
 * Extrae las alertas clínicas de un conjunto de VaccineRows.
 * Combina obligatory + recommended de ambos tabs.
 */
export function getVaccineAlerts(rows: VaccineRows): VaccineAlerts {
  const all = [...rows.obligatory, ...rows.recommended]
  return {
    overdue:  all.filter(r => r.status === 'overdue'),
    upcoming: all.filter(r => r.status === 'upcoming'),
    pending:  all.filter(r => r.status === 'pending'),
  }
}

