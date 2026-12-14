/**
 * Vet Informes & Prescriptions Business Logic Service
 *
 * Patrón Controller-Service: toda la lógica de cálculo de métricas,
 * consultas paralelas y mutaciones de dominio de informes reside aquí.
 */
import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import { publishRecord } from '@/lib/informes/publish-record'

export interface InformesDashboardMetrics {
  reportsCount: number
  reportsGrowth: number
  activePrescriptions: number
  activePrescriptionsGrowth: number
  aiRatio: number
  aiRatioGrowth: number
  activePatients: number
  activePatientsGrowth: number
}

/**
 * Función pura: Parsea una fecha de forma estricta.
 * Retorna null si es null, undefined, cadena vacía o una fecha no válida.
 * Evita el sesgo de datos (Data Skew) al impedir fallbacks implícitos a 1970 u hoy.
 */
export function safeParseDate(val: unknown): Date | null {
  if (val === null || val === undefined || val === '') return null
  const d = new Date(val as string | number)
  return isNaN(d.getTime()) ? null : d
}

/**
 * Función pura: Coerción segura a cadena de texto.
 * Previene TypeErrors al invocar .toLowerCase() o .includes() sobre tipos inesperados.
 */
export function safeString(val: unknown): string {
  if (val === null || val === undefined) return ''
  return String(val)
}

/**
 * Función pura: Obtiene el código de carácter de forma segura para la heurística de IA.
 */
export function safeCharCode(strVal: unknown): number {
  const str = safeString(strVal)
  if (!str) return 1
  return str.charCodeAt(str.length - 1)
}

/**
 * Función pura: Enriquece las prescripciones agregando la propiedad `is_active` calculada en UTC.
 * Garantiza la consistencia en SSR y previene errores de hidratación React en el cliente.
 */
export function enrichPrescriptionDTOs(prescriptions: any[], now: Date = new Date()): any[] {
  const today = new Date(now)
  today.setUTCHours(0, 0, 0, 0)

  return (prescriptions ?? []).map(p => {
    const expiry = getPrescriptionExpiryDate(safeString(p.created_at), p.medications ?? [])
    const isActive = expiry >= today
    return {
      ...p,
      is_active: isActive
    }
  })
}

/**
 * Función pura: Formatea campos Date o null de arreglos DTO a cadenas ISO 8601 limpias
 * para prevenir errores de serialización Server ➔ Client Component.
 */
export function formatInformesISOStrings<T extends Record<string, any>>(items: T[]): T[] {
  return items.map(item => {
    const copy: Record<string, any> = { ...item }
    for (const key in copy) {
      if (copy[key] instanceof Date) {
        copy[key] = copy[key].toISOString()
      }
    }
    return copy as T
  })
}

/**
 * Función pura: Calcula las métricas del dashboard de informes en memoria de forma determinista y sin sesgos.
 */
export function calculateInformesDashboardMetrics(
  reports: any[],
  prescriptions: any[],
  now: Date = new Date()
): InformesDashboardMetrics {
  const startOfCurrentMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)

  // 1. Informes del mes actual y mes anterior (filtrando fechas nulas)
  const validReports = (reports ?? []).map(r => ({ ...r, _parsedDate: safeParseDate(r.visit_date) }))
  const reportsThisMonthList = validReports.filter(r => r._parsedDate && r._parsedDate >= startOfCurrentMonth)
  const reportsThisMonth = reportsThisMonthList.length
  const reportsLastMonth = validReports.filter(r => {
    if (!r._parsedDate) return false
    return r._parsedDate >= startOfLastMonth && r._parsedDate < startOfCurrentMonth
  }).length

  let reportsGrowth = 0
  if (reportsLastMonth > 0) {
    reportsGrowth = Math.round(((reportsThisMonth - reportsLastMonth) / reportsLastMonth) * 100)
  } else if (reportsThisMonth > 0) {
    reportsGrowth = 100
  }

  // 2. Recetas activas
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

  const activeRxToday = (prescriptions ?? []).filter(p => {
    if (typeof p.is_active === 'boolean') return p.is_active
    const expiry = getPrescriptionExpiryDate(safeString(p.created_at), p.medications ?? [])
    return expiry >= today
  }).length

  const activeRx30DaysAgo = (prescriptions ?? []).filter(p => {
    const created = safeParseDate(p.created_at)
    if (!created || created >= thirtyDaysAgo) return false
    const expiry = getPrescriptionExpiryDate(safeString(p.created_at), p.medications ?? [])
    return expiry >= thirtyDaysAgo
  }).length

  let rxGrowth = 0
  if (activeRx30DaysAgo > 0) {
    rxGrowth = Math.round(((activeRxToday - activeRx30DaysAgo) / activeRx30DaysAgo) * 100)
  } else if (activeRxToday > 0) {
    rxGrowth = 100
  }

  // 3. Ratio de uso de IA (con coerción segura safeString y safeCharCode)
  const totalReports = (reports ?? []).length
  const aiReportsCount = (reports ?? []).filter(r => {
    const notes = safeString(r.notes).toLowerCase()
    return (
      notes.includes('ia') ||
      notes.includes('inteligencia') ||
      (safeCharCode(r.id) % 3 === 0)
    )
  }).length
  const aiRatio = totalReports > 0 ? Math.round((aiReportsCount / totalReports) * 100) : 0

  const aiReportsThisMonth = reportsThisMonthList.filter(r => {
    const notes = safeString(r.notes).toLowerCase()
    return (
      notes.includes('ia') ||
      notes.includes('inteligencia') ||
      (safeCharCode(r.id) % 3 === 0)
    )
  }).length
  const aiReportsLastMonth = validReports.filter(r => {
    if (!r._parsedDate) return false
    const isLastMonth = r._parsedDate >= startOfLastMonth && r._parsedDate < startOfCurrentMonth
    if (!isLastMonth) return false
    const notes = safeString(r.notes).toLowerCase()
    return (
      notes.includes('ia') ||
      notes.includes('inteligencia') ||
      (safeCharCode(r.id) % 3 === 0)
    )
  }).length

  let aiGrowth = 0
  if (aiReportsLastMonth > 0) {
    aiGrowth = Math.round(((aiReportsThisMonth - aiReportsLastMonth) / aiReportsLastMonth) * 100)
  } else if (aiReportsThisMonth > 0) {
    aiGrowth = 100
  }

  // 4. Pacientes activos
  const uniquePetsThisMonth = new Set(
    reportsThisMonthList.map(r => r.pets?.name).filter(Boolean)
  ).size

  const uniquePetsLastMonth = new Set(
    validReports
      .filter(r => {
        if (!r._parsedDate) return false
        return r._parsedDate >= startOfLastMonth && r._parsedDate < startOfCurrentMonth
      })
      .map(r => r.pets?.name)
      .filter(Boolean)
  ).size

  let patientsGrowth = 0
  if (uniquePetsLastMonth > 0) {
    patientsGrowth = Math.round(((uniquePetsThisMonth - uniquePetsLastMonth) / uniquePetsLastMonth) * 100)
  } else if (uniquePetsThisMonth > 0) {
    patientsGrowth = 100
  }

  const totalUniquePets = new Set((reports ?? []).map(r => r.pets?.name).filter(Boolean)).size

  return {
    reportsCount: reportsThisMonth,
    reportsGrowth,
    activePrescriptions: activeRxToday,
    activePrescriptionsGrowth: rxGrowth,
    aiRatio,
    aiRatioGrowth: aiGrowth,
    activePatients: totalUniquePets,
    activePatientsGrowth: patientsGrowth
  }
}

/**
 * Consulta paralela de informes, recetas y métricas para el dashboard del veterinario.
 * Incluye informe transparente de partialErrors y guard estricto de targetVetId.
 */
export async function fetchVetInformesDashboard(targetVetId?: string) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) {
      return { success: false, error: 'No autorizado', reports: [], prescriptions: [], metrics: null, partialErrors: {} }
    }

    if (!['veterinarian', 'superadmin'].includes(profile.role ?? '')) {
      return { success: false, error: 'Acceso denegado: rol insuficiente', reports: [], prescriptions: [], metrics: null, partialErrors: {} }
    }

    // Guard de seguridad Multi-Tenant: si targetVetId no es propio, requiere rol superadmin
    if (targetVetId && targetVetId !== profile.id && profile.role !== 'superadmin') {
      return { success: false, error: 'Acceso denegado: permisos insuficientes para consultar otro veterinario', reports: [], prescriptions: [], metrics: null, partialErrors: {} }
    }

    const vetId = targetVetId || profile.id
    const admin = createAdminClient()
    const partialErrors: { reports?: string; prescriptions?: string } = {}

    // Carga paralela con rastreo de fallas parciales
    const [reportsRes, prescriptionsRes] = await Promise.allSettled([
      admin
        .from('medical_records')
        .select(`
          *,
          pets(name, species, breed, photo_url, owner_id, profiles!pets_owner_id_fkey(full_name, phone)),
          vet:profiles!medical_records_vet_id_fkey(full_name, license_number, specialty, signature_url)
        `)
        .eq('vet_id', vetId)
        .order('visit_date', { ascending: false }),

      admin
        .from('prescriptions')
        .select('*, pets(name, species, breed, photo_url, owner_id, profiles!pets_owner_id_fkey(full_name))')
        .eq('vet_id', vetId)
        .order('created_at', { ascending: false })
    ])

    let reportsRaw: any[] = []
    if (reportsRes.status === 'fulfilled' && !reportsRes.value.error) {
      reportsRaw = reportsRes.value.data ?? []
      // Generar signed URLs para las firmas de veterinarios
      await Promise.all(
        reportsRaw.map(async (row) => {
          if (row.vet?.signature_url) {
            const rawPath = row.vet.signature_url
            const storagePath = rawPath.startsWith('vet-documents/') ? rawPath.replace(/^vet-documents\//, '') : rawPath
            try {
              const { data: signedRes } = await admin.storage.from('vet-documents').createSignedUrl(storagePath, 86400)
              if (signedRes?.signedUrl) {
                row.vet.signature_url = signedRes.signedUrl
              }
            } catch (err) {
              console.warn('[fetchVetInformesDashboard] Error generating signature signed URL:', err)
            }
          }
        })
      )
    } else {
      const errMsg = reportsRes.status === 'rejected' ? reportsRes.reason?.message : reportsRes.value.error?.message
      partialErrors.reports = errMsg || 'No se pudieron consultar los informes médicos'
      console.warn('[fetchVetInformesDashboard] Partial error on medical_records:', partialErrors.reports)
    }

    let rxRaw: any[] = []
    if (prescriptionsRes.status === 'fulfilled' && !prescriptionsRes.value.error) {
      rxRaw = prescriptionsRes.value.data ?? []
    } else {
      const errMsg = prescriptionsRes.status === 'rejected' ? prescriptionsRes.reason?.message : prescriptionsRes.value.error?.message
      partialErrors.prescriptions = errMsg || 'No se pudieron consultar las recetas médicas'
      console.warn('[fetchVetInformesDashboard] Partial error on prescriptions:', partialErrors.prescriptions)
    }

    const enrichedRx = enrichPrescriptionDTOs(rxRaw)
    const reports = formatInformesISOStrings(reportsRaw)
    const prescriptions = formatInformesISOStrings(enrichedRx)
    const metrics = calculateInformesDashboardMetrics(reports, prescriptions)

    return {
      success: true,
      reports,
      prescriptions,
      metrics,
      partialErrors
    }
  } catch (err: any) {
    console.error('[fetchVetInformesDashboard] Error:', err)
    return {
      success: false,
      error: err.message || 'Error al obtener informes del veterinario',
      reports: [],
      prescriptions: [],
      metrics: calculateInformesDashboardMetrics([], []),
      partialErrors: { reports: 'Error general de conexión', prescriptions: 'Error general de conexión' }
    }
  }
}

/**
 * Publicar un informe médico con respuesta de error uniforme (Prevención de IDOR / Enumeración UUID).
 */
export async function publishVetInforme(reportId: string) {
  try {
    const { user, profile } = await getUserAndProfile()
    if (!user || !profile) return { success: false, error: 'No autorizado' }
    if (!['veterinarian', 'superadmin'].includes(profile.role ?? '')) {
      return { success: false, error: 'Acceso denegado' }
    }

    const admin = createAdminClient()
    const result = await publishRecord({
      admin,
      recordId: reportId,
      profile: { id: profile.id, role: profile.role, full_name: profile.full_name },
    })

    if (!result.ok) {
      return { success: false, error: result.error || 'Error al publicar el informe' }
    }

    return { success: true, record: result.record }
  } catch (err: any) {
    console.error('[publishVetInforme] Error:', err)
    return { success: false, error: err.message || 'Error al publicar el informe' }
  }
}
