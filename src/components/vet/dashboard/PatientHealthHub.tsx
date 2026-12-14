// ============================================================
// PatientHealthHub — Server Component (Root)
// Plantilla 4: Widget del Dashboard Principal
//
// ARQUITECTURA:
// - Este es un Server Component: puede invocar directamente
//   el Server Action `getPatientHubData()` durante el render.
// - No contiene estado de React (useState/useEffect).
// - Pasa los datos crudos al PatientHealthHubClient (Client
//   Component) que maneja únicamente el Tab Switcher.
//
// POSICIÓN EN EL DASHBOARD:
// - Montado como widget en /vet/dashboard (vista global).
// - Vista global del veterinario: sin filtro por pet_id.
// - Ocupa el ancho completo de la sección correspondiente.
// ============================================================

import { FileText } from 'lucide-react'
import { getPatientHubData } from '@/app/actions/patient-hub'
import PatientHealthHubClient from './PatientHealthHubClient'

export default async function PatientHealthHub() {
  // ── Parallel data fetch (Waterfall protection) ───────────
  // getPatientHubData() ejecuta Promise.all internamente.
  // Si la autenticación falla, ambos módulos retornan error.
  const { reports, prescriptions } = await getPatientHubData()

  return (
    <div className="phh-card">
      {/* ── Widget Header ───────────────────────────────── */}
      <div className="phh-card-header">
        <div className="phh-card-header-left">
          <FileText size={16} className="phh-card-header-icon" />
          <h2 className="phh-card-title">Informes y Recetas</h2>
        </div>
        <div className="phh-card-header-right">
          {/* Summary badges: show total counts from both modules */}
          {reports.error === null && reports.data.length > 0 && (
            <span
              className="phh-summary-badge"
              title={`${reports.data.length} informes recientes`}
              aria-label={`${reports.data.length} informes recientes`}
            >
              {reports.data.length} inf.
            </span>
          )}
          {prescriptions.error === null && prescriptions.data.length > 0 && (
            <span
              className="phh-summary-badge phh-summary-badge--wellness"
              title={`${prescriptions.data.length} recetas recientes`}
              aria-label={`${prescriptions.data.length} recetas recientes`}
            >
              {prescriptions.data.length} rec.
            </span>
          )}
        </div>
      </div>

      {/* ── Client Component: Tab Switcher + Panels ─────── */}
      <PatientHealthHubClient
        reports={reports.data}
        reportsError={reports.error}
        prescriptions={prescriptions.data}
        prescriptionsError={prescriptions.error}
        defaultTab="clinical"
      />

      {/* ── Styles ──────────────────────────────────────── */}
      <style>{`
        .phh-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 22px 24px;
          box-shadow: var(--vp-shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 0;
          height: 100%;
          min-height: 420px;
        }

        .phh-card-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 20px;
        }

        .phh-card-header-left {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .phh-card-header-icon {
          color: var(--vp-brand);
          flex-shrink: 0;
        }

        .phh-card-title {
          font-family: var(--vp-font-display);
          font-size: 15px;
          font-weight: 750;
          color: var(--vp-ink);
          margin: 0;
        }

        .phh-card-header-right {
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .phh-summary-badge {
          display: inline-flex;
          align-items: center;
          padding: 2px 9px;
          border-radius: var(--vp-r-pill);
          font-family: var(--vp-font-body);
          font-size: 10.5px;
          font-weight: 700;
          background: var(--vp-info);
          color: var(--vp-info-fg);
          border: 1px solid transparent;
        }

        .phh-summary-badge--wellness {
          background: var(--vp-success);
          color: var(--vp-success-fg);
        }
      `}</style>
    </div>
  )
}
