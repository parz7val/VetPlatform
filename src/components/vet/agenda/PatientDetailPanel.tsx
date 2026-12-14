'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Clock, Activity, Shield, ChevronRight, FileText, X, User } from 'lucide-react'
import type { PatientDetail, DetailTab } from './types'
import { APPT_TYPE_CONFIG, STATUS_CONFIG, speciesEmoji } from './utils'

interface PatientDetailPanelProps {
  patient: PatientDetail
  onClose: () => void
}

const DETAIL_TABS: { key: DetailTab; label: string }[] = [
  { key: 'historial',   label: 'Historial'  },
  { key: 'documentos',  label: 'Documentos' },
  { key: 'notas',       label: 'Notas'      },
]

// ── Sub-components ────────────────────────────────────────────────────────────

function InfoRow({
  Icon,
  label,
  value,
}: {
  Icon: React.ElementType
  label: string
  value: string
}) {
  return (
    <div className="pdp-info-row">
      <Icon size={14} strokeWidth={2} style={{ color: 'var(--vp-brand)', flexShrink: 0, marginTop: 1 }} />
      <div className="pdp-info-content">
        <span className="pdp-info-label">{label}</span>
        <span className="pdp-info-value">{value}</span>
      </div>
    </div>
  )
}





// ── Main component ────────────────────────────────────────────────────────────
export default function PatientDetailPanel({ patient, onClose }: PatientDetailPanelProps) {
  const [activeTab, setActiveTab] = useState<DetailTab>('historial')

  const typeCfg   = APPT_TYPE_CONFIG[patient.appointmentType] ?? APPT_TYPE_CONFIG.consultation
  const statusCfg = STATUS_CONFIG[patient.status] ?? STATUS_CONFIG.confirmed
  const endTime   = (() => {
    const [h, m] = patient.startTime.split(':').map(Number)
    const total  = h * 60 + m + patient.durationMinutes
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  })()

  const now = new Date()
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const isFuture = Boolean(patient.date && patient.date > todayStr)

  return (
    <div className="pdp-card">
      {/* ── Close button ── */}
      <button className="pdp-close" onClick={onClose} aria-label="Cerrar panel">
        <X size={15} strokeWidth={2} />
      </button>

      {/* ── Patient & Owner avatars + identity ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, borderBottom: '1px solid var(--vp-border)', paddingBottom: 16 }}>
        {/* Pet Row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Link href={`/vet/pets/${patient.id}?returnTo=/vet/appointments`} style={{ display: 'block', flexShrink: 0, textDecoration: 'none' }}>
            <div style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: 'var(--vp-coral-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              border: '1.5px solid var(--vp-border)',
            }}>
              {patient.photoUrl ? (
                <img src={patient.photoUrl} alt={patient.name} className="pdp-avatar-img" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              ) : (
                <span className="pdp-avatar-emoji" style={{ fontSize: 26, lineHeight: 1 }}>{speciesEmoji(patient.species)}</span>
              )}
            </div>
          </Link>
          <div className="pdp-identity" style={{ minWidth: 0, flex: 1 }}>
            <Link href={`/vet/pets/${patient.id}?returnTo=/vet/appointments`} className="pdp-pet-name" style={{ color: 'var(--vp-coral)', textDecoration: 'none', display: 'inline-block', fontWeight: 700 }}>
              {patient.name}
            </Link>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>
              Expediente Mascota →
            </p>
          </div>
        </div>

        {/* Tutor Row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {patient.ownerId ? (
            <Link href={`/vet/patients?id=${patient.ownerId}&returnTo=/vet/appointments`} style={{ display: 'block', flexShrink: 0, textDecoration: 'none' }}>
              <div style={{
                width: 52,
                height: 52,
                borderRadius: 12,
                background: 'var(--vp-brand-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                border: '1.5px solid var(--vp-border)',
              }}>
                {patient.ownerAvatarUrl ? (
                  <img src={patient.ownerAvatarUrl} alt={patient.ownerName} className="pdp-avatar-img" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                ) : (
                  <span style={{ fontSize: 20, fontWeight: 'bold', color: 'var(--vp-brand)' }}>
                    {patient.ownerName?.[0]?.toUpperCase() || <User size={24} />}
                  </span>
                )}
              </div>
            </Link>
          ) : (
            <div style={{
              width: 52,
              height: 52,
              borderRadius: 12,
              background: 'var(--vp-brand-soft)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              border: '1.5px solid var(--vp-border)',
            }}>
              <span style={{ fontSize: 20, fontWeight: 'bold', color: 'var(--vp-brand)' }}>
                {patient.ownerName?.[0]?.toUpperCase() || <User size={24} />}
              </span>
            </div>
          )}
          <div className="pdp-identity" style={{ minWidth: 0, flex: 1 }}>
            {patient.ownerId ? (
              <Link href={`/vet/patients?id=${patient.ownerId}&returnTo=/vet/appointments`} className="pdp-pet-name" style={{ color: 'var(--vp-ink)', textDecoration: 'none', display: 'inline-block', fontSize: 16, fontWeight: 700 }}>
                {patient.ownerName}
              </Link>
            ) : (
              <h3 style={{ font: 'var(--vp-font-display)', fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)', margin: 0 }}>
                {patient.ownerName}
              </h3>
            )}
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>
              {patient.ownerId ? 'Perfil Tutor →' : 'Tutor'}
            </p>
          </div>
        </div>
      </div>

      {/* ── Status badge ── */}
      <div className="pdp-badge-row">
        <span
          className="pdp-status-badge"
          style={{ background: statusCfg.bg, color: statusCfg.color }}
        >
          <span className="pdp-status-dot" style={{ background: statusCfg.color }} />
          {statusCfg.label}
        </span>
        <span
          className="pdp-type-badge"
          style={{ background: typeCfg.bg, color: typeCfg.accent }}
        >
          {typeCfg.label}
        </span>
        {patient.isVirtual && (
          <span className="pdp-virtual-badge">Virtual</span>
        )}
      </div>

      {/* ── Primary info block ── */}
      <div className="pdp-info-block">
        <InfoRow
          Icon={Clock}
          label="Horario"
          value={`${patient.startTime} – ${endTime} (${patient.durationMinutes} min)`}
        />
        <InfoRow
          Icon={Activity}
          label="Motivo"
          value={patient.reason}
        />
        <InfoRow
          Icon={Shield}
          label="Seguro"
          value={patient.insurance ?? 'Sin seguro registrado'}
        />
      </div>

      {/* ── CTAs: Atender paciente / Ver detalle ── */}
      {patient.status === 'expired' ? (
        <button
          disabled
          className="pdp-cta-disabled"
        >
          Cita Expirada (Inasistida)
        </button>
      ) : isFuture ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button
            disabled
            className="pdp-cta-disabled"
            style={{ background: '#cbd5e1', color: '#64748b', cursor: 'not-allowed' }}
            title="La consulta estará disponible el día de la cita"
          >
            Consulta disponible el día de la cita
          </button>
          <Link
            href={`/vet/appointments/${patient.appointmentId}?returnTo=/vet/appointments`}
            className="pdp-cta-secondary"
            aria-label={`Ver detalle de la cita de ${patient.name}`}
          >
            Ver detalle
          </Link>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <button
            onClick={() => window.open(`/vet/consultation/${patient.appointmentId}`, '_blank')}
            className="pdp-cta-primary"
            aria-label={`Iniciar consulta con ${patient.name}`}
          >
            Iniciar consulta
          </button>
          <Link
            href={`/vet/appointments/${patient.appointmentId}?returnTo=/vet/appointments`}
            className="pdp-cta-secondary"
            aria-label={`Ver detalle de la cita de ${patient.name}`}
          >
            Ver detalle
          </Link>
        </div>
      )}

      {/* ── Detail tabs ── */}
      <div className="pdp-tabs" role="tablist">
        {DETAIL_TABS.map(tab => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            className={`pdp-tab${activeTab === tab.key ? ' pdp-tab--active' : ''}`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Tab content ── */}
      <div className="pdp-tab-content" role="tabpanel">



        {activeTab === 'historial' && (
          <div className="pdp-empty-tab">
            <FileText size={28} strokeWidth={1.5} style={{ color: 'var(--vp-hint)' }} />
            <p>Historial completo disponible en el expediente del paciente.</p>
            <Link href={`/vet/pets/${patient.id}?returnTo=/vet/appointments`} className="pdp-section-link" style={{ marginTop: 0 }}>
              Ver expediente <ChevronRight size={12} strokeWidth={2.5} />
            </Link>
          </div>
        )}

        {(activeTab === 'documentos' || activeTab === 'notas') && (
          <div className="pdp-empty-tab">
            <FileText size={28} strokeWidth={1.5} style={{ color: 'var(--vp-hint)' }} />
            <p>No hay {activeTab === 'documentos' ? 'documentos' : 'notas'} registrados para esta cita.</p>
          </div>
        )}
      </div>

      <style>{`
        .pdp-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 16px;
          padding: 20px;
          box-shadow: var(--vp-shadow-sm);
          display: flex;
          flex-direction: column;
          gap: 14px;
          position: relative;
          overflow-y: auto;
          max-height: 100%;
        }

        /* ── Close ── */
        .pdp-close {
          position: absolute;
          top: 14px;
          right: 14px;
          width: 28px;
          height: 28px;
          border-radius: 8px;
          border: 1px solid var(--vp-border);
          background: var(--vp-bg);
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--vp-muted);
          transition: border-color var(--vp-t-fast), color var(--vp-t-fast);
        }
        .pdp-close:hover { border-color: var(--vp-brand); color: var(--vp-brand); }

        /* ── Avatar row ── */
        .pdp-avatar-row {
          display: flex;
          align-items: center;
          gap: 12px;
          padding-right: 32px;
        }

        .pdp-avatar {
          width: 52px;
          height: 52px;
          border-radius: 50%;
          background: var(--vp-brand-soft);
          border: 2px solid var(--vp-brand-soft);
          overflow: hidden;
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .pdp-avatar-img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .pdp-avatar-emoji {
          font-size: 26px;
          line-height: 1;
        }

        .pdp-identity { flex: 1; min-width: 0; }

        .pdp-pet-name {
          font-family: var(--vp-font-display);
          font-size: 19px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
          letter-spacing: -0.02em;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pdp-owner-name {
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-muted);
          margin: 2px 0 0;
        }

        /* ── Badges ── */
        .pdp-badge-row {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        .pdp-status-badge,
        .pdp-type-badge,
        .pdp-virtual-badge {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          font-family: var(--vp-font-body);
          font-size: 11.5px;
          font-weight: 600;
          padding: 4px 10px;
          border-radius: 100px;
        }

        .pdp-status-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          flex-shrink: 0;
        }

        .pdp-virtual-badge {
          background: var(--vp-info);
          color: var(--vp-info-fg);
        }

        /* ── Info block ── */
        .pdp-info-block {
          background: var(--vp-bg);
          border-radius: 12px;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .pdp-info-row {
          display: flex;
          align-items: flex-start;
          gap: 9px;
        }

        .pdp-info-content {
          display: flex;
          flex-direction: column;
          gap: 1px;
        }

        .pdp-info-label {
          font-family: var(--vp-font-body);
          font-size: 10.5px;
          font-weight: 600;
          color: var(--vp-muted);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }

        .pdp-info-value {
          font-family: var(--vp-font-body);
          font-size: 13px;
          color: var(--vp-ink);
          line-height: 1.4;
        }

        /* ── CTA buttons ── */
        .pdp-cta-primary {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
          border-radius: 12px;
          background: var(--vp-brand);
          color: #fff;
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 700;
          text-decoration: none;
          transition: background var(--vp-t-fast), transform 0.1s;
          box-shadow: 0 2px 8px rgba(59, 169, 156,0.3);
        }
        .pdp-cta-primary:hover { background: var(--vp-brand-dark); transform: translateY(-1px); }

        .pdp-cta-secondary {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
          border-radius: 12px;
          background: transparent;
          border: 1px solid var(--vp-brand);
          color: var(--vp-brand);
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 600;
          text-decoration: none;
          transition: background var(--vp-t-fast);
        }
        .pdp-cta-secondary:hover { background: var(--vp-brand-soft); }

        .pdp-cta-disabled {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 10px;
          border-radius: 12px;
          background: #d1d5db;
          color: #9ca3af;
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 700;
          cursor: not-allowed;
          border: none;
        }

        /* ── Detail tabs ── */
        .pdp-tabs {
          display: flex;
          background: var(--vp-bg);
          border-radius: 10px;
          padding: 3px;
          gap: 2px;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .pdp-tabs::-webkit-scrollbar { display: none; }

        .pdp-tab {
          flex: 1;
          min-width: max-content;
          padding: 5px 10px;
          border-radius: 7px;
          border: none;
          font-family: var(--vp-font-body);
          font-size: 11.5px;
          font-weight: 500;
          color: var(--vp-muted);
          background: transparent;
          cursor: pointer;
          white-space: nowrap;
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
        }
        .pdp-tab:hover:not(.pdp-tab--active) { background: var(--vp-white); color: var(--vp-ink); }
        .pdp-tab--active {
          background: var(--vp-white);
          color: var(--vp-brand);
          font-weight: 700;
          box-shadow: 0 1px 3px rgba(0,0,0,0.07);
        }

        .pdp-tab-content {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        /* ── Collapsible sections ── */
        .pdp-section {
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          overflow: hidden;
        }

        .pdp-section-hdr {
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 10px 13px;
          border: none;
          background: var(--vp-bg);
          cursor: pointer;
          transition: background var(--vp-t-fast);
        }
        .pdp-section-hdr:hover { background: var(--vp-brand-tint); }

        .pdp-section-hdr-left {
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .pdp-section-title {
          font-family: var(--vp-font-body);
          font-size: 12.5px;
          font-weight: 600;
          color: var(--vp-ink);
        }

        .pdp-section-chevron {
          color: var(--vp-muted);
          transition: transform var(--vp-t-fast);
          flex-shrink: 0;
        }
        .pdp-section-chevron--open { transform: rotate(90deg); }

        .pdp-section-body {
          padding: 8px 12px 10px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          background: var(--vp-white);
          border-top: 1px solid var(--vp-border);
        }

        .pdp-section-link {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          font-family: var(--vp-font-body);
          font-size: 11.5px;
          font-weight: 600;
          color: var(--vp-brand);
          text-decoration: none;
          margin-top: 4px;
          transition: opacity var(--vp-t-fast);
        }
        .pdp-section-link:hover { opacity: 0.75; }

        /* ── Placeholder items ── */
        .pdp-placeholder-item {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 6px 0;
          border-bottom: 1px solid var(--vp-border);
        }
        .pdp-placeholder-item:last-child { border-bottom: none; }

        .pdp-placeholder-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--vp-brand-soft);
          border: 1.5px solid var(--vp-brand);
          flex-shrink: 0;
        }

        .pdp-placeholder-text {
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-ink);
          flex: 1;
        }

        /* ── Empty tab ── */
        .pdp-empty-tab {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          padding: 24px 0;
          text-align: center;
        }
        .pdp-empty-tab p {
          font-family: var(--vp-font-body);
          font-size: 12.5px;
          color: var(--vp-muted);
          margin: 0;
          max-width: 180px;
        }
      `}</style>
    </div>
  )
}
