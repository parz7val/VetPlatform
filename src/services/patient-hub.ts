/**
 * Patient Hub Business Logic Service
 *
 * Patrón Controller-Service: toda la lógica del hub de pacientes reside aquí.
 * Los Server Actions en src/app/actions/patient-hub.ts son thin controllers.
 *
 * Principios:
 *  - Waterfall Protection: Promise.all para cargas paralelas.
 *  - Degradación Elegante: cada módulo (reports, prescriptions) tiene su propio error aislado.
 *  - Single-Tenant: toda query filtra estrictamente por vet_id.
 *
 * NOTA: Este servicio usa createAdminClient() (bypass RLS) porque opera con
 * datos médicos del veterinario autenticado, controlados en la capa de autenticación.
 */
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import type {
  PatientHubResult,
  PatientHubReportsResult,
  PatientHubPrescriptionsResult,
  ClinicalReportSummary,
  PrescriptionSummary,
} from '@/types/patient-hub'

const DASHBOARD_WIDGET_LIMIT = 5

// ─────────────────────────────────────────────────────────────────
// Private Auth Helper (Admin client for single-tenant data access)
// ─────────────────────────────────────────────────────────────────

async function authenticateVet(): Promise<{ vetId: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) throw new Error('UNAUTHENTICATED')

  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (error || !profile) throw new Error('PROFILE_NOT_FOUND')
  if (!['veterinarian'].includes(profile.role)) throw new Error('ACCESS_DENIED')

  return { vetId: profile.id }
}

// ─────────────────────────────────────────────────────────────────
// Private Module Fetchers
// ─────────────────────────────────────────────────────────────────

async function fetchClinicalReports(vetId: string): Promise<PatientHubReportsResult> {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('medical_records')
      .select(`
        id,
        visit_date,
        visit_type,
        reason,
        diagnosis,
        pets ( name, species )
      `)
      .eq('vet_id', vetId)
      .order('visit_date', { ascending: false })
      .limit(DASHBOARD_WIDGET_LIMIT)

    if (error) {
      console.error('[fetchClinicalReports] Database error:', { code: error.code, message: error.message, hint: error.hint })
      return { data: [], error: 'FETCH_REPORTS_ERROR' }
    }

    const reports: ClinicalReportSummary[] = (data ?? []).map((row: any) => ({
      id:          row.id,
      visit_date:  row.visit_date,
      visit_type:  row.visit_type ?? 'consultation',
      reason:      row.reason,
      diagnosis:   row.diagnosis ?? null,
      pet_name:    row.pets?.name ?? null,
      pet_species: row.pets?.species ?? null,
    }))

    return { data: reports, error: null }
  } catch (err) {
    console.error('[fetchClinicalReports] Unexpected error:', err)
    return { data: [], error: 'FETCH_REPORTS_UNEXPECTED_ERROR' }
  }
}

async function fetchPrescriptions(vetId: string): Promise<PatientHubPrescriptionsResult> {
  try {
    const admin = createAdminClient()
    const { data, error } = await admin
      .from('prescriptions')
      .select(`
        id,
        created_at,
        medications,
        diet_instructions,
        pets ( name )
      `)
      .eq('vet_id', vetId)
      .order('created_at', { ascending: false })
      .limit(DASHBOARD_WIDGET_LIMIT)

    if (error) {
      console.error('[fetchPrescriptions] Database error:', { code: error.code, message: error.message, hint: error.hint })
      return { data: [], error: 'FETCH_PRESCRIPTIONS_ERROR' }
    }

    const prescriptions: PrescriptionSummary[] = (data ?? []).map((row: any) => {
      const meds: any[] = Array.isArray(row.medications) ? row.medications : []
      const firstMed = meds[0] ?? null
      return {
        id:                      row.id,
        created_at:              row.created_at,
        primary_medication_name: firstMed?.name ?? null,
        primary_medication_dose: firstMed?.dose ?? null,
        medications_count:       meds.length,
        pet_name:                row.pets?.name ?? null,
        diet_instructions:       row.diet_instructions ?? null,
      }
    })

    return { data: prescriptions, error: null }
  } catch (err) {
    console.error('[fetchPrescriptions] Unexpected error:', err)
    return { data: [], error: 'FETCH_PRESCRIPTIONS_UNEXPECTED_ERROR' }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: getPatientHubData
// ─────────────────────────────────────────────────────────────────

/**
 * Carga en PARALELO los módulos de Informes y Recetas (Waterfall Protection).
 * Si cualquier módulo falla, retorna su error aislado sin afectar al otro.
 */
export async function getPatientHubData(): Promise<PatientHubResult> {
  let vetId: string
  try {
    const auth = await authenticateVet()
    vetId = auth.vetId
  } catch (err: any) {
    const authError = err?.message ?? 'AUTH_ERROR'
    console.warn('[getPatientHubData] Authentication warning:', authError)
    return {
      reports:       { data: [], error: authError },
      prescriptions: { data: [], error: authError },
    }
  }

  const [reportsResult, prescriptionsResult] = await Promise.all([
    fetchClinicalReports(vetId),
    fetchPrescriptions(vetId),
  ])

  return {
    reports:       reportsResult,
    prescriptions: prescriptionsResult,
  }
}
