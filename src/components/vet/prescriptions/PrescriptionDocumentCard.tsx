import { Pill, FileText, Stethoscope, Shield, Clock } from 'lucide-react'
import type { PrescriptionDetail } from './prescriptionDetailStyles'

interface PrescriptionDocumentCardProps {
  prescription: PrescriptionDetail
  prescriptionCode: string
  speciesLabel: string
  dateFormatted: string
  expiryDateFormatted: string
  isActive: boolean
  signatureSignedUrl: string | null
}

export function PrescriptionDocumentCard({
  prescription: p,
  prescriptionCode,
  speciesLabel,
  dateFormatted,
  expiryDateFormatted,
  isActive,
  signatureSignedUrl,
}: PrescriptionDocumentCardProps) {
  return (
    <div className="rx-card print-area">
      {/* Header Branding */}
      <div className="rx-header">
        <div className="rx-header-left">
          <div className="rx-header-icon">
            <Pill size={22} />
          </div>
          <div>
            <h1 className="rx-header-title">Receta Electrónica</h1>
            <p className="rx-header-subtitle">
              Dr/a. {p.profiles?.full_name ?? 'Veterinario Responsable'}
            </p>
            {p.profiles?.email && (
              <p className="rx-header-contact">Email: {p.profiles.email}</p>
            )}
            {p.profiles?.phone && (
              <p className="rx-header-contact">Tel: {p.profiles.phone}</p>
            )}
          </div>
        </div>

        <div className="rx-header-right">
          <p className="rx-code-label">Identificador</p>
          <p className="rx-code-value">{prescriptionCode}</p>
          <div className="rx-meta-row">
            <span className="rx-meta-key">Emisión:</span>
            <span className="rx-meta-val">{dateFormatted}</span>
          </div>
          <div className="rx-meta-row">
            <span className="rx-meta-key">Vence:</span>
            <span className="rx-meta-val">{expiryDateFormatted}</span>
          </div>
        </div>
      </div>

      {/* Status Banner */}
      <div className="rx-status-banner">
        <span className={`vp-badge ${isActive ? 'vp-badge-success' : 'vp-badge-danger'}`}>
          <span className={`rx-status-dot ${isActive ? 'active' : 'expired'}`} />
          {isActive ? 'Receta Activa' : 'Receta Vencida'}
        </span>
        <div className="rx-status-text">
          <Clock size={13} />
          <span>
            {isActive
              ? `Válida hasta el ${expiryDateFormatted}`
              : `Vencida desde el ${expiryDateFormatted}`}
          </span>
        </div>
      </div>

      {/* Body content */}
      <div className="rx-body">
        <div className="rx-patient-grid">
          <div>
            <p className="rx-patient-label">Paciente</p>
            <p className="rx-patient-value">{p.pets?.name ?? '—'}</p>
          </div>
          <div>
            <p className="rx-patient-label">Especie / Raza</p>
            <p className="rx-patient-value">
              {speciesLabel}
              {p.pets?.breed ? ` (${p.pets.breed})` : ''}
            </p>
          </div>
          <div>
            <p className="rx-patient-label">Peso</p>
            <p className="rx-patient-value">{p.pets?.weight ? `${p.pets.weight} kg` : '—'}</p>
          </div>
          <div>
            <p className="rx-patient-label">Nº Receta</p>
            <p className="rx-patient-value" style={{ fontFamily: 'monospace' }}>{prescriptionCode}</p>
          </div>
        </div>

        <h2 className="rx-section-title">
          <Pill size={15} />
          Fármacos Prescritos
        </h2>

        {p.medications.length === 0 ? (
          <p style={{ fontStyle: 'italic', color: 'var(--vp-muted)', fontSize: '13.5px', marginBottom: '32px' }}>
            No se han registrado medicamentos en esta receta.
          </p>
        ) : (
          <div className="rx-med-list">
            {p.medications.map((m, i) => (
              <div key={i} className="rx-med-row">
                <div className="rx-med-index">{i + 1}</div>
                <div className="rx-med-details">
                  <p className="rx-med-name">{m.name}</p>
                  <div className="rx-badge-group">
                    <span className="vp-badge vp-badge-coral">Dosis: {m.dose}</span>
                    <span className="vp-badge vp-badge-gray">Vía: {m.route ?? 'Oral'}</span>
                    <span className="vp-badge vp-badge-info">Frecuencia: {m.frequency}</span>
                    <span className="vp-badge vp-badge-warning">Duración: {m.duration}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {p.diet_instructions && (
          <>
            <h2 className="rx-section-title">
              <FileText size={15} />
              Instrucciones de Dieta
            </h2>
            <div className="rx-notes-card">
              <p className="rx-notes-text">{p.diet_instructions}</p>
            </div>
          </>
        )}

        {p.general_notes && (
          <>
            <h2 className="rx-section-title">
              <Stethoscope size={15} />
              Notas Adicionales
            </h2>
            <div className="rx-notes-card" style={{ borderLeftColor: 'var(--vp-info-fg)' }}>
              <p className="rx-notes-text">{p.general_notes}</p>
            </div>
          </>
        )}
      </div>

      {/* Footer signature and terms */}
      <div className="rx-footer">
        <div className="rx-legal-info">
          <Shield size={13} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'text-bottom' }} />
          Receta clínica emitida de forma digital por <strong>VetPlatform</strong>.<br />
          Validez sujeta a los términos y regulación del profesional veterinario emisor.<br />
          ID Verificación: <span style={{ fontFamily: 'monospace', fontWeight: 650 }}>{prescriptionCode}</span>
        </div>

        <div className="rx-signature-container">
          {signatureSignedUrl ? (
            <div className="rx-signature-img-wrap">
              <img
                src={signatureSignedUrl}
                alt={`Firma de ${p.profiles?.full_name ?? 'Veterinario'}`}
                className="rx-signature-img"
              />
            </div>
          ) : (
            <div style={{ height: 36 }} />
          )}
          <div className="rx-signature-line">
            <p className="rx-signature-name">
              {p.profiles?.gender === 'female' ? 'Dra.' : 'Dr.'} {p.profiles?.full_name ?? 'Vet. Emisor'}
            </p>
            <p className="rx-signature-role">
              {p.profiles?.gender === 'female' ? 'Médica Veterinaria' : 'Médico Veterinario'}
              {p.profiles?.license_number ? ` • Col. Nº ${p.profiles.license_number}` : ''}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
