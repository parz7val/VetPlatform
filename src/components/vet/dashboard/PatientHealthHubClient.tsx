'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  FileText,
  Pill,
  Calendar,
  ChevronRight,
  AlertTriangle,
  Sparkles,
  ClipboardList,
} from 'lucide-react'
import type {
  ClinicalReportSummary,
  PrescriptionSummary,
  PatientHubTab,
} from '@/types/patient-hub'
import { VISIT_TYPE_LABELS, getVisitTypeBadgeVariant } from '@/types/patient-hub'

// ============================================================
// PatientHealthHubClient — Client Component
//
// Responsabilidad única: manejar el estado del Tab Switcher
// y renderizar el panel activo. No contiene lógica de negocio
// ni fetching de datos — todos los datos llegan como props
// desde el Server Component padre (PatientHealthHub.tsx).
// ============================================================

// ── Sub-component: Clinical Reports Panel ─────────────────

interface ClinicalReportsPanelProps {
  reports: ClinicalReportSummary[]
  error: string | null
}

function ClinicalReportsPanel({ reports, error }: ClinicalReportsPanelProps) {
  if (error) {
    return (
      <div className="phh-error-state" role="alert" aria-live="polite">
        <AlertTriangle size={28} className="phh-error-icon" strokeWidth={1.5} />
        <p className="phh-error-title">No se pudieron cargar los informes</p>
        <p className="phh-error-subtitle">
          Intenta recargar la página. Si el problema persiste, contacta soporte.
        </p>
        <Link href="/vet/informes" className="phh-cta-link phh-cta-link--error">
          Ir a Informes →
        </Link>
      </div>
    )
  }

  if (reports.length === 0) {
    return (
      <div className="phh-empty-state">
        <ClipboardList size={32} className="phh-empty-icon" strokeWidth={1.5} />
        <p className="phh-empty-title">Sin informes registrados</p>
        <p className="phh-empty-subtitle">
          Los informes clínicos que emitas aparecerán aquí.
        </p>
        <Link href="/vet/informes/new" className="phh-cta-link">
          Crear primer informe →
        </Link>
      </div>
    )
  }

  return (
    <div className="phh-panel-content">
      <ul className="phh-list" role="list" aria-label="Informes clínicos recientes">
        {reports.map((report) => {
          const label = VISIT_TYPE_LABELS[report.visit_type] ?? 'General'
          const variant = getVisitTypeBadgeVariant(report.visit_type)
          const dateFormatted = new Date(report.visit_date + 'T12:00:00').toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })

          return (
            <li key={report.id}>
              <Link
                href={`/vet/informes/${report.id}`}
                className="phh-list-item"
                aria-label={`Informe: ${report.reason} – ${report.pet_name ?? 'Paciente'}`}
              >
                <div className="phh-list-item-left">
                  <div className={`phh-item-icon phh-item-icon--${variant}`}>
                    <FileText size={14} />
                  </div>
                  <div className="phh-item-details">
                    <p className="phh-item-primary">{report.reason}</p>
                    <p className="phh-item-secondary">
                      {report.pet_name ?? 'Paciente'} ·{' '}
                      <span className={`phh-badge phh-badge--${variant}`}>{label}</span>
                    </p>
                  </div>
                </div>
                <div className="phh-list-item-right">
                  <span className="phh-item-date">
                    <Calendar size={10} style={{ display: 'inline', marginRight: 3, verticalAlign: 'middle' }} />
                    {dateFormatted}
                  </span>
                  <ChevronRight size={14} className="phh-item-chevron" />
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="phh-footer">
        <Link href="/vet/informes" className="phh-cta-link" id="phh-link-all-reports">
          Ver todos los informes →
        </Link>
      </div>
    </div>
  )
}

// ── Sub-component: Prescriptions Panel ────────────────────

interface PrescriptionsPanelProps {
  prescriptions: PrescriptionSummary[]
  error: string | null
}

function PrescriptionsPanel({ prescriptions, error }: PrescriptionsPanelProps) {
  // Graceful degradation: if the prescriptions service (AI module) fails,
  // render a controlled error UI without crashing the entire hub.
  if (error) {
    return (
      <div
        className="phh-error-state phh-error-state--ai"
        role="alert"
        aria-live="polite"
        aria-label="Módulo de recetas no disponible"
      >
        <Sparkles size={28} className="phh-ai-error-icon" strokeWidth={1.5} />
        <p className="phh-error-title phh-error-title--ai">
          Módulo de recetas no disponible
        </p>
        <p className="phh-error-subtitle">
          El servicio de bienestar está temporalmente fuera de servicio. El historial clínico sigue disponible.
        </p>
        {/* No retry button: avoids cascading calls on AI service failure */}
      </div>
    )
  }

  if (prescriptions.length === 0) {
    return (
      <div className="phh-empty-state">
        <Pill size={32} className="phh-empty-icon" strokeWidth={1.5} />
        <p className="phh-empty-title">Sin recetas emitidas</p>
        <p className="phh-empty-subtitle">
          Las recetas electrónicas que emitas aparecerán aquí.
        </p>
        <Link href="/vet/pets" className="phh-cta-link">
          Emitir primera receta →
        </Link>
      </div>
    )
  }

  return (
    <div className="phh-panel-content">
      <ul className="phh-list" role="list" aria-label="Recetas electrónicas recientes">
        {prescriptions.map((prescription) => {
          const dateFormatted = new Date(prescription.created_at).toLocaleDateString('es-ES', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })

          return (
            <li key={prescription.id}>
              <Link
                href={`/vet/prescriptions/${prescription.id}`}
                className="phh-list-item"
                aria-label={`Receta para ${prescription.pet_name ?? 'Paciente'}: ${prescription.primary_medication_name ?? 'Medicamento'}`}
              >
                <div className="phh-list-item-left">
                  <div className="phh-item-icon phh-item-icon--wellness">
                    <Pill size={14} />
                  </div>
                  <div className="phh-item-details">
                    <p className="phh-item-primary">
                      {prescription.primary_medication_name ?? 'Medicamento'}
                      {prescription.primary_medication_dose && (
                        <span className="phh-item-dose"> {prescription.primary_medication_dose}</span>
                      )}
                    </p>
                    <p className="phh-item-secondary">
                      {prescription.pet_name ?? 'Paciente'}
                      {prescription.medications_count > 1 && (
                        <> · <span className="phh-badge phh-badge--default">+{prescription.medications_count - 1} más</span></>
                      )}
                    </p>
                  </div>
                </div>
                <div className="phh-list-item-right">
                  <span className="phh-item-date">
                    <Calendar size={10} style={{ display: 'inline', marginRight: 3, verticalAlign: 'middle' }} />
                    {dateFormatted}
                  </span>
                  <ChevronRight size={14} className="phh-item-chevron" />
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="phh-footer">
        <Link href="/vet/informes" className="phh-cta-link" id="phh-link-all-prescriptions">
          Ver todas las recetas →
        </Link>
      </div>
    </div>
  )
}

// ── Main Client Component ──────────────────────────────────

export interface PatientHealthHubClientProps {
  reports: ClinicalReportSummary[]
  reportsError: string | null
  prescriptions: PrescriptionSummary[]
  prescriptionsError: string | null
  defaultTab?: PatientHubTab
}

export default function PatientHealthHubClient({
  reports,
  reportsError,
  prescriptions,
  prescriptionsError,
  defaultTab = 'clinical',
}: PatientHealthHubClientProps) {
  const [activeTab, setActiveTab] = useState<PatientHubTab>(defaultTab)

  const tabs: { id: PatientHubTab; label: string; count: number; hasError: boolean }[] = [
    {
      id: 'clinical',
      label: 'Informes Clínicos',
      count: reportsError ? 0 : reports.length,
      hasError: !!reportsError,
    },
    {
      id: 'wellness',
      label: 'Bienestar y Recetas',
      count: prescriptionsError ? 0 : prescriptions.length,
      hasError: !!prescriptionsError,
    },
  ]

  return (
    <div className="phh-hub" role="region" aria-label="Informes Clínicos y Recetas">
      {/* ── Tab Switcher ───────────────────────────────────── */}
      <div
        className="phh-tabs"
        role="tablist"
        aria-label="Módulos de salud del paciente"
      >
        {tabs.map((tab) => (
          <button
            key={tab.id}
            role="tab"
            id={`phh-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`phh-panel-${tab.id}`}
            onClick={() => setActiveTab(tab.id)}
            className={`phh-tab ${activeTab === tab.id ? 'phh-tab--active' : ''}`}
          >
            {tab.id === 'clinical' ? (
              <FileText size={13} className="phh-tab-icon" />
            ) : (
              <Pill size={13} className="phh-tab-icon" />
            )}
            <span>{tab.label}</span>
            {tab.hasError ? (
              <span className="phh-tab-badge phh-tab-badge--error" title="Error en este módulo">
                !
              </span>
            ) : tab.count > 0 ? (
              <span className="phh-tab-badge">{tab.count}</span>
            ) : null}
          </button>
        ))}
      </div>

      {/* ── Panel: Informes Clínicos ───────────────────────── */}
      <div
        role="tabpanel"
        id="phh-panel-clinical"
        aria-labelledby="phh-tab-clinical"
        hidden={activeTab !== 'clinical'}
        className="phh-panel"
      >
        <ClinicalReportsPanel reports={reports} error={reportsError} />
      </div>

      {/* ── Panel: Bienestar y Recetas ─────────────────────── */}
      <div
        role="tabpanel"
        id="phh-panel-wellness"
        aria-labelledby="phh-tab-wellness"
        hidden={activeTab !== 'wellness'}
        className="phh-panel"
      >
        <PrescriptionsPanel prescriptions={prescriptions} error={prescriptionsError} />
      </div>

      {/* ── Styles ─────────────────────────────────────────── */}
      <style>{`
        /* ── Hub container ── */
        .phh-hub {
          display: flex;
          flex-direction: column;
          gap: 0;
          height: 100%;
        }

        /* ── Tab Switcher ── */
        .phh-tabs {
          display: flex;
          gap: 4px;
          padding: 0 0 16px 0;
          border-bottom: 1px solid var(--vp-border);
          margin-bottom: 16px;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .phh-tabs::-webkit-scrollbar {
          display: none;
        }

        .phh-tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 14px;
          border-radius: var(--vp-r-pill);
          border: none;
          cursor: pointer;
          font-family: var(--vp-font-body);
          font-size: 12.5px;
          font-weight: 600;
          color: var(--vp-muted);
          background: transparent;
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
          white-space: nowrap;
        }
        .phh-tab:hover:not(.phh-tab--active) {
          background: var(--vp-surface);
          color: var(--vp-ink);
        }
        .phh-tab--active {
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
        }
        .phh-tab-icon {
          flex-shrink: 0;
        }

        .phh-tab-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: var(--vp-r-pill);
          font-size: 10px;
          font-weight: 700;
          background: var(--vp-surface);
          color: var(--vp-muted);
          border: 1px solid var(--vp-border);
        }
        .phh-tab--active .phh-tab-badge {
          background: var(--vp-brand-soft);
          color: var(--vp-brand);
          border-color: transparent;
        }
        .phh-tab-badge--error {
          background: var(--vp-danger);
          color: var(--vp-danger-fg);
          border-color: transparent;
        }

        /* ── Panel ── */
        .phh-panel {
          flex: 1;
          display: flex;
          flex-direction: column;
          min-height: 0;
          animation: phh-fade-in 0.2s ease;
        }
        .phh-panel[hidden] {
          display: none;
        }
        @keyframes phh-fade-in {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: none; }
        }

        .phh-panel-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
          flex: 1;
        }

        /* ── List ── */
        .phh-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .phh-list-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 12px;
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          text-decoration: none;
          transition: border-color var(--vp-t-fast), background var(--vp-t-fast), box-shadow var(--vp-t-fast);
          cursor: pointer;
        }
        .phh-list-item:hover {
          border-color: var(--vp-brand);
          background: var(--vp-brand-tint);
          box-shadow: var(--vp-shadow-card-hover);
        }

        .phh-list-item-left {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1;
        }

        .phh-item-icon {
          width: 30px;
          height: 30px;
          border-radius: 8px;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .phh-item-icon--urgent {
          background: var(--vp-danger);
          color: var(--vp-danger-fg);
        }
        .phh-item-icon--default {
          background: var(--vp-info);
          color: var(--vp-info-fg);
        }
        .phh-item-icon--wellness {
          background: var(--vp-success);
          color: var(--vp-success-fg);
        }

        .phh-item-details {
          min-width: 0;
          flex: 1;
        }

        .phh-item-primary {
          font-family: var(--vp-font-body);
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .phh-item-dose {
          font-weight: 400;
          color: var(--vp-muted);
          font-size: 12px;
        }

        .phh-item-secondary {
          font-family: var(--vp-font-body);
          font-size: 11.5px;
          color: var(--vp-muted);
          margin: 2px 0 0;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .phh-list-item-right {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 4px;
          flex-shrink: 0;
          padding-left: 8px;
        }

        .phh-item-date {
          font-family: var(--vp-font-body);
          font-size: 10.5px;
          color: var(--vp-muted);
          white-space: nowrap;
        }

        .phh-item-chevron {
          color: var(--vp-hint);
          transition: color var(--vp-t-fast), transform var(--vp-t-fast);
        }
        .phh-list-item:hover .phh-item-chevron {
          color: var(--vp-brand);
          transform: translateX(2px);
        }

        /* ── Badges ── */
        .phh-badge {
          display: inline-flex;
          align-items: center;
          padding: 1px 7px;
          border-radius: var(--vp-r-pill);
          font-size: 10px;
          font-weight: 600;
        }
        .phh-badge--urgent {
          background: var(--vp-danger);
          color: var(--vp-danger-fg);
        }
        .phh-badge--default {
          background: var(--vp-info);
          color: var(--vp-info-fg);
        }

        /* ── Footer CTA ── */
        .phh-footer {
          display: flex;
          justify-content: flex-start;
          padding-top: 4px;
        }

        .phh-cta-link {
          font-family: var(--vp-font-body);
          font-size: 12px;
          font-weight: 700;
          color: var(--vp-brand);
          text-decoration: none;
          transition: color var(--vp-t-fast);
        }
        .phh-cta-link:hover {
          color: var(--vp-brand-dark);
          text-decoration: underline;
        }
        .phh-cta-link--error {
          color: var(--vp-muted);
        }

        /* ── Empty State ── */
        .phh-empty-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 36px 16px;
          border: 1px dashed var(--vp-border);
          border-radius: 12px;
          text-align: center;
          flex: 1;
        }

        .phh-empty-icon {
          color: var(--vp-hint);
        }

        .phh-empty-title {
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
        }

        .phh-empty-subtitle {
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-muted);
          margin: 0;
          max-width: 260px;
          line-height: 1.5;
        }

        /* ── Error State ── */
        .phh-error-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 10px;
          padding: 36px 16px;
          border: 1px dashed var(--vp-danger-fg);
          border-radius: 12px;
          background: var(--vp-danger);
          text-align: center;
          flex: 1;
        }
        .phh-error-state--ai {
          border-color: var(--vp-info-fg);
          background: var(--vp-info);
        }

        .phh-error-icon {
          color: var(--vp-danger-fg);
        }
        .phh-ai-error-icon {
          color: var(--vp-info-fg);
        }

        .phh-error-title {
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 700;
          color: var(--vp-danger-fg);
          margin: 0;
        }
        .phh-error-title--ai {
          color: var(--vp-info-fg);
        }

        .phh-error-subtitle {
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-muted);
          margin: 0;
          max-width: 280px;
          line-height: 1.5;
        }
      `}</style>
    </div>
  )
}
