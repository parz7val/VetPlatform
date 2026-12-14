import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import BackLink from '@/components/shared/BackLink'
import { Pill, FileText, Stethoscope, Shield, Clock } from 'lucide-react'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import PrescriptionShareClient from '@/components/vet/prescriptions/PrescriptionShareClient'
import type { Medication } from '@/types'

type PrescriptionDetail = {
  id: string
  pet_id: string
  vet_id: string
  diet_instructions: string | null
  general_notes: string | null
  created_at: string
  medications: Medication[]
  pets: {
    id: string
    name: string
    species: string
    breed: string | null
    birth_date: string | null
    weight: number | null
  } | null
  profiles: {
    full_name: string
    email: string
    phone: string | null
    gender?: string | null
    signature_url?: string | null
    license_number?: string | null
  } | null
}

function getSpeciesLabel(species: string) {
  switch (species) {
    case 'dog': return 'Perro'
    case 'cat': return 'Gato'
    case 'rabbit': return 'Conejo'
    case 'bird': return 'Ave'
    default: return species.charAt(0).toUpperCase() + species.slice(1)
  }
}

export default async function PrescriptionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()

  const isVet = profile?.role === 'veterinarian'

  const { data: prescriptionData } = await admin
    .from('prescriptions')
    .select('*, pets(id, name, species, breed, birth_date, weight, photo_url, owner_id, assigned_vet_id), profiles(full_name, email, phone, gender, signature_url, license_number)')
    .eq('id', id)
    .single()

  if (!prescriptionData) notFound()

  // Anti-BOLA access control check
  const isSuperadmin = profile?.role === 'superadmin'
  const isPrescribingVet = prescriptionData.vet_id === profile?.id
  const petData = prescriptionData.pets as { owner_id?: string; assigned_vet_id?: string } | null
  const isAssignedVet = petData?.assigned_vet_id === profile?.id
  const isPetOwner = petData?.owner_id === profile?.id

  if (!isSuperadmin && !isPrescribingVet && !isAssignedVet && !isPetOwner) {
    notFound()
  }

  const p = prescriptionData as unknown as PrescriptionDetail

  const rawSignaturePath = p.profiles?.signature_url ?? null
  let signatureSignedUrl: string | null = null

  if (rawSignaturePath) {
    const storagePath = rawSignaturePath.startsWith('vet-documents/')
      ? rawSignaturePath.replace(/^vet-documents\//, '')
      : rawSignaturePath

    const { data: signedRes } = await admin.storage
      .from('vet-documents')
      .createSignedUrl(storagePath, 86400)

    if (signedRes?.signedUrl) {
      signatureSignedUrl = signedRes.signedUrl
    }
  }

  const dateFormatted = new Date(p.created_at).toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit'
  })

  const expiryDate = getPrescriptionExpiryDate(p.created_at, p.medications)
  const expiryDateFormatted = expiryDate.toLocaleDateString('es-ES', {
    day: 'numeric', month: 'long', year: 'numeric'
  })
  const isActive = expiryDate > new Date()

  const prescriptionCode = p.id.slice(0, 8).toUpperCase()
  const speciesLabel = p.pets ? getSpeciesLabel(p.pets.species) : 'Mascota'

  return (
    <>
      <style>{`
        .rx-page {
          background: var(--vp-bg);
          min-height: 100vh;
          padding: 24px 16px 60px;
          color: var(--vp-ink);
        }

        /* ── Navigation bar ────────────────────────────── */
        .rx-topbar {
          max-width: 780px;
          margin: 0 auto 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          flex-wrap: wrap;
        }

        .rx-back-link {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-size: 13px;
          font-weight: 500;
          color: var(--vp-muted);
          text-decoration: none;
          transition: color var(--vp-t-fast);
        }
        .rx-back-link:hover {
          color: var(--vp-ink);
        }

        /* ── Prescription Container ────────────────────── */
        .rx-card {
          max-width: 780px;
          margin: 0 auto;
          background: var(--vp-white);
          border-radius: var(--vp-r-lg);
          border: var(--vp-border-width) solid var(--vp-border-md);
          box-shadow: var(--vp-shadow-sm);
          overflow: hidden;
        }

        /* ── Header Branding ───────────────────────────── */
        .rx-header {
          padding: 40px 40px 24px;
          border-bottom: 2px solid var(--vp-brand-soft);
          background: var(--vp-brand-tint);
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 24px;
          flex-wrap: wrap;
        }
        .rx-header-left {
          display: flex;
          align-items: center;
          gap: 16px;
        }
        .rx-header-icon {
          width: 48px;
          height: 48px;
          border-radius: var(--vp-r-sm);
          background: var(--vp-brand);
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--vp-white);
          flex-shrink: 0;
        }
        .rx-header-title {
          font-family: var(--vp-font-display);
          font-size: 22px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
          line-height: 1.2;
        }
        .rx-header-subtitle {
          font-size: 13.5px;
          font-weight: 500;
          color: var(--vp-ink);
          margin: 2px 0 0;
        }
        .rx-header-contact {
          font-size: 11.5px;
          color: var(--vp-muted);
          margin: 1px 0 0;
        }
        .rx-header-right {
          text-align: right;
          font-size: 12px;
        }
        .rx-code-label {
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          color: var(--vp-muted);
          margin: 0 0 2px;
        }
        .rx-code-value {
          font-family: monospace;
          font-size: 18px;
          font-weight: 700;
          color: var(--vp-brand-ink);
          margin: 0 0 8px;
        }
        .rx-meta-row {
          display: flex;
          justify-content: flex-end;
          gap: 6px;
          margin-top: 3px;
        }
        .rx-meta-key {
          color: var(--vp-muted);
          font-weight: 500;
        }
        .rx-meta-val {
          color: var(--vp-ink);
          font-weight: 600;
        }

        /* ── Status Indicator Bar ──────────────────────── */
        .rx-status-banner {
          padding: 10px 40px;
          background: var(--vp-white);
          border-bottom: var(--vp-border-width) solid var(--vp-border);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .rx-status-text {
          display: flex;
          align-items: center;
          gap: 6px;
          font-size: 12px;
          color: var(--vp-muted);
        }

        /* ── Prescription Body ─────────────────────────── */
        .rx-body {
          padding: 32px 40px 40px;
        }

        /* ── Patient Block ─────────────────────────────── */
        .rx-patient-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 16px;
          background: var(--vp-bg);
          border-radius: var(--vp-r-md);
          padding: 16px 20px;
          border: var(--vp-border-width) solid var(--vp-border);
          margin-bottom: 32px;
        }
        .rx-patient-label {
          font-size: 9.5px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--vp-muted);
          margin: 0 0 3px;
        }
        .rx-patient-value {
          font-size: 13.5px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
        }

        /* ── Sections ──────────────────────────────────── */
        .rx-section-title {
          font-family: var(--vp-font-display);
          font-size: 15px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0 0 16px;
          display: flex;
          align-items: center;
          gap: 8px;
          border-bottom: var(--vp-border-width) solid var(--vp-border);
          padding-bottom: 8px;
        }
        .rx-section-title svg {
          color: var(--vp-brand);
        }

        /* ── Medications ───────────────────────────────── */
        .rx-med-list {
          display: flex;
          flex-direction: column;
          gap: 12px;
          margin-bottom: 32px;
        }
        .rx-med-row {
          display: flex;
          gap: 12px;
          align-items: flex-start;
          padding: 14px 16px;
          background: var(--vp-white);
          border: var(--vp-border-width) solid var(--vp-border);
          border-radius: var(--vp-r-sm);
        }
        .rx-med-index {
          width: 24px;
          height: 24px;
          border-radius: var(--vp-r-xs);
          background: var(--vp-brand-soft);
          color: var(--vp-brand-dark);
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: monospace;
          font-size: 12px;
          font-weight: 700;
          flex-shrink: 0;
          margin-top: 1px;
        }
        .rx-med-details {
          flex: 1;
          min-width: 0;
        }
        .rx-med-name {
          font-size: 14.5px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0 0 6px;
        }
        .rx-badge-group {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
        }

        /* ── Notes ─────────────────────────────────────── */
        .rx-notes-card {
          background: var(--vp-white);
          border: var(--vp-border-width) solid var(--vp-border);
          border-left: 3px solid var(--vp-brand);
          border-radius: 0 var(--vp-r-sm) var(--vp-r-sm) 0;
          padding: 12px 16px;
          margin-bottom: 28px;
        }
        .rx-notes-text {
          font-size: 13.5px;
          line-height: 1.6;
          color: var(--vp-ink);
          white-space: pre-line;
          margin: 0;
        }

        /* ── Footer / Signature ────────────────────────── */
        .rx-footer {
          padding: 24px 40px 40px;
          border-top: var(--vp-border-width) dashed var(--vp-border-md);
          background: var(--vp-white);
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 24px;
          flex-wrap: wrap;
        }
        .rx-legal-info {
          font-size: 11px;
          color: var(--vp-muted);
          line-height: 1.5;
          max-width: 360px;
        }
        .rx-legal-info strong {
          color: var(--vp-ink);
        }
        .rx-signature-container {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          min-width: 200px;
          position: relative;
        }
        .rx-signature-img-wrap {
          height: 54px;
          display: flex;
          align-items: flex-end;
          justify-content: center;
          margin-bottom: -10px;
        }
        .rx-signature-img {
          max-height: 52px;
          max-width: 180px;
          object-fit: contain;
          mix-blend-mode: multiply;
        }
        .rx-signature-line {
          border-top: 1px solid var(--vp-ink);
          padding-top: 4px;
          width: 100%;
          margin-top: 0;
        }
        .rx-signature-name {
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
        }
        .rx-signature-role {
          font-size: 11px;
          color: var(--vp-muted);
          margin: 1px 0 0;
        }

        /* ── Print Styles ──────────────────────────────── */
        @media print {
          body * {
            visibility: hidden;
          }
          .rx-card, .rx-card * {
            visibility: visible;
          }
          .rx-card {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            border: none !important;
            box-shadow: none !important;
            border-radius: 0 !important;
          }
          .rx-header {
            padding: 20px 20px 16px;
            border-bottom: 2px solid var(--vp-brand) !important;
          }
          .rx-body {
            padding: 20px;
          }
          .rx-footer {
            padding: 20px;
          }
          .no-print {
            display: none !important;
          }
          .rx-page {
            padding: 0;
            background: #fff;
          }
          .rx-topbar {
            display: none !important;
          }
        }

        /* ── Mobile ────────────────────────────────────── */
        @media (max-width: 640px) {
          .rx-header { 
            padding: 24px 16px 16px; 
            flex-direction: column;
            align-items: stretch;
            gap: 16px;
          }
          .rx-header-right {
            text-align: left;
            border-top: 1px solid var(--vp-brand-soft);
            padding-top: 12px;
          }
          .rx-body { padding: 16px; }
          .rx-status-banner { padding: 8px 16px; }
          .rx-footer { 
            padding: 16px; 
            flex-direction: column;
            align-items: flex-start;
            gap: 20px;
          }
          .rx-signature-container {
            align-self: stretch;
            text-align: center;
          }
        }

        @media (max-width: 600px) {
          .rx-patient-grid {
            grid-template-columns: repeat(2, 1fr);
            padding: 12px 14px;
            gap: 12px 10px;
            margin-bottom: 24px;
          }
        }

        @media (max-width: 400px) {
          .rx-patient-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      <div className="rx-page">
        {/* Topbar Actions */}
        <div className="rx-topbar no-print">
          <BackLink 
            fallbackHref={isVet ? `/vet/pets/${p.pet_id}` : `/owner/pets/${p.pet_id}`}
            fallbackLabel={`Volver a la ficha de ${p.pets?.name}`}
            className="rx-back-link"
          />

          <PrescriptionShareClient
            prescriptionId={p.id}
            prescriptionCode={prescriptionCode}
            petName={p.pets?.name ?? 'Mascota'}
            vetName={p.profiles?.full_name ?? 'Veterinario'}
            expiryDateFormatted={expiryDateFormatted}
          />
        </div>

        {/* Prescription Document Card */}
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
                  : `Vencida desde el ${expiryDateFormatted}`
                }
              </span>
            </div>
          </div>

          {/* Body content */}
          <div className="rx-body">
            {/* Patient grid details */}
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

            {/* Prescribed Medications */}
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
                        <span className="vp-badge vp-badge-coral">
                          Dosis: {m.dose}
                        </span>
                        <span className="vp-badge vp-badge-gray">
                          Vía: {m.route ?? 'Oral'}
                        </span>
                        <span className="vp-badge vp-badge-info">
                          Frecuencia: {m.frequency}
                        </span>
                        <span className="vp-badge vp-badge-warning">
                          Duración: {m.duration}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Diet instructions */}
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

            {/* General notes */}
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
                <p className="rx-signature-name">{p.profiles?.gender === 'female' ? 'Dra.' : 'Dr.'} {p.profiles?.full_name ?? 'Vet. Emisor'}</p>
                <p className="rx-signature-role">
                  {p.profiles?.gender === 'female' ? 'Médica Veterinaria' : 'Médico Veterinario'}
                  {p.profiles?.license_number ? ` • Col. Nº ${p.profiles.license_number}` : ''}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
