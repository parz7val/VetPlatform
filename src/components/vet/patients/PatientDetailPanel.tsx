'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  User, Mail, SquarePen, Star, StarOff,
  PawPrint, Plus, Clock, Copy, Check, Trash2, RefreshCw
} from 'lucide-react'
import type { OwnerWithData } from '@/app/vet/(protected)/patients/page'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { revokeInvitationAction, cancelAccessRequestAction } from '@/app/actions/patients'
import { formatDate as formatUtilDate, formatDateTime } from '@/lib/utils/date'

const SPECIES_LABELS: Record<string, string> = {
  dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Otro',
}

function formatDate(iso: string | null) {
  return formatUtilDate(iso, { customOptions: { day: '2-digit', month: 'short', year: 'numeric' } }, '—')
}

function OwnerAvatarLarge({ name, avatarUrl }: { name: string | null; avatarUrl: string | null }) {
  const initials = (name ?? 'P')[0]?.toUpperCase() ?? 'P'
  return (
    <div style={{
      width: 64, height: 64, borderRadius: '50%', flexShrink: 0,
      background: avatarUrl ? 'transparent' : 'var(--vp-coral-soft)',
      color: 'var(--vp-coral)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontWeight: 800, fontSize: 26,
      fontFamily: 'var(--vp-font-body)',
      overflow: 'hidden',
      border: '3px solid var(--vp-border)',
    }}>
      {avatarUrl
        ? <img src={avatarUrl} alt={name ?? ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : initials
      }
    </div>
  )
}

function EmptyState() {
  return (
    <div style={{
      background: 'var(--vp-white)',
      border: '1px solid var(--vp-border)',
      borderRadius: 18,
      padding: '56px 24px',
      textAlign: 'center',
    }}>
      <div style={{
        width: 56, height: 56, borderRadius: 16,
        background: 'var(--vp-brand-soft)', color: 'var(--vp-brand)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 16px',
      }}>
        <User size={26} strokeWidth={1.5} />
      </div>
      <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 14, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
        Selecciona un paciente
      </p>
      <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
        Haz clic en cualquier fila de la tabla para ver el perfil del tutor aquí.
      </p>
    </div>
  )
}

type Props = {
  owner: OwnerWithData | null
  vetProfileId: string
  onToggleAffiliate: (ownerId: string, currently: boolean) => Promise<void>
}

export default function PatientDetailPanel({ owner, vetProfileId, onToggleAffiliate }: Props) {
  const [affiliating, setAffilating] = useState(false)
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  if (!owner) return <EmptyState />

  const handleCopyLink = async () => {
    if (!owner.token) return
    const inviteLink = `${window.location.origin}/auth/invite?token=${owner.token}`
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch (err) {
      console.error('Copy link error:', err)
    }
  }

  const handleResendInvitation = async () => {
    if (!owner.invitation_id) return
    setLoading(true)
    setActionError(null)
    try {
      const res = await fetch('/api/vet/resend-invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ invitation_id: owner.invitation_id })
      })
      const data = await res.json()
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Error al reenviar la invitación')
      }
      alert('Invitación reenviada con éxito y fecha de expiración extendida.')
    } catch (err: any) {
      console.error(err)
      setActionError(err.message || 'Error al reenviar la invitación')
    } finally {
      setLoading(false)
    }
  }

  const handleRevokeInvitation = async () => {
    if (!owner.invitation_id) return
    if (!confirm('¿Estás seguro de que deseas revocar esta invitación? El tutor ya no podrá registrarse con este enlace.')) return
    setLoading(true)
    setActionError(null)
    try {
      const res = await revokeInvitationAction(owner.invitation_id)
      if (!res.success) {
        throw new Error(res.error || 'Error al revocar la invitación')
      }
    } catch (err: any) {
      console.error(err)
      setActionError(err.message || 'Error al revocar la invitación')
    } finally {
      setLoading(false)
    }
  }

  const handleCancelAccessRequest = async () => {
    if (!owner.access_request_id) return
    if (!confirm('¿Estás seguro de que deseas cancelar esta solicitud de acceso?')) return
    setLoading(true)
    setActionError(null)
    try {
      const res = await cancelAccessRequestAction(owner.access_request_id)
      if (!res.success) {
        throw new Error(res.error || 'Error al cancelar la solicitud')
      }
    } catch (err: any) {
      console.error(err)
      setActionError(err.message || 'Error al cancelar la solicitud')
    } finally {
      setLoading(false)
    }
  }

  if (owner.status === 'pending_invite') {
    const expiresAtStr = owner.expires_at ? formatDateTime(owner.expires_at) : '—'

    return (
      <div className="pdp-card" id={`patient-detail-${owner.id}`}>
        <div className="pdp-header" style={{ paddingBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%', flexShrink: 0,
              background: '#fff3cd', color: '#856404',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '3px solid #ffeeba',
            }}>
              <Mail size={30} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{
                fontFamily: 'var(--vp-font-body)', fontSize: 9, fontWeight: 700,
                background: '#fff3cd', color: '#856404',
                border: '1px solid #ffeeba', borderRadius: 6,
                padding: '2px 7px', display: 'inline-block', marginBottom: 4
              }}>
                Invitación pendiente
              </span>
              <h2 style={{
                fontFamily: 'var(--vp-font-display)', fontSize: 18, fontWeight: 800,
                color: 'var(--vp-ink)', margin: 0,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {owner.email}
              </h2>
            </div>
          </div>
        </div>

        <div className="pdp-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{
              background: '#fffcf5', border: '1px solid #ffeeba', borderRadius: 12,
              padding: '12px 14px', fontFamily: 'var(--vp-font-body)', fontSize: 12,
              color: '#856404', lineHeight: 1.5
            }}>
              Se ha enviado un correo de invitación a este tutor. Una vez que acepte la invitación, podrás ver sus datos clínicos y mascotas aquí.
            </div>

            <div style={{ background: 'var(--vp-bg)', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vp-border)', paddingBottom: 8, marginBottom: 8 }}>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)' }}>Email destinatario</span>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)' }}>{owner.email}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid var(--vp-border)', paddingBottom: 8, marginBottom: 8 }}>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)' }}>Enviada el</span>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)' }}>{formatDate(owner.created_at)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', paddingBottom: 4 }}>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)' }}>Expira el</span>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)', textAlign: 'right' }}>{expiresAtStr}</span>
              </div>
            </div>

            {actionError && (
              <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-coral)', margin: 0 }}>
                {actionError}
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              <button
                className="btn-vp"
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                  padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 700,
                  background: copied ? '#28a745' : 'var(--vp-coral)',
                  color: '#fff', border: 'none', cursor: 'pointer', transition: 'background .15s'
                }}
                onClick={handleCopyLink}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? '¡Enlace copiado!' : 'Copiar enlace de invitación'}
              </button>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '9px 12px', borderRadius: 10, fontSize: 12, fontWeight: 600,
                    background: 'transparent', color: 'var(--vp-ink)',
                    border: '1.5px solid var(--vp-border)', cursor: 'pointer',
                    transition: 'border-color .15s, background .15s'
                  }}
                  onClick={handleResendInvitation}
                  disabled={loading}
                >
                  <RefreshCw size={14} className={loading ? 'spin-anim' : ''} />
                  Reenviar
                </button>

                <button
                  style={{
                    flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                    padding: '9px 12px', borderRadius: 10, fontSize: 12, fontWeight: 600,
                    background: 'transparent', color: '#dc3545',
                    border: '1.5px solid #f8d7da', cursor: 'pointer',
                    transition: 'border-color .15s, background .15s'
                  }}
                  onClick={handleRevokeInvitation}
                  disabled={loading}
                >
                  <Trash2 size={14} />
                  Revocar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (owner.status === 'pending_access') {
    return (
      <div className="pdp-card" id={`patient-detail-${owner.id}`}>
        <div className="pdp-header" style={{ paddingBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
            <div style={{
              width: 64, height: 64, borderRadius: '50%', flexShrink: 0,
              background: '#cce5ff', color: '#004085',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              border: '3px solid #b8daff',
            }}>
              <Clock size={30} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <span style={{
                fontFamily: 'var(--vp-font-body)', fontSize: 9, fontWeight: 700,
                background: '#cce5ff', color: '#004085',
                border: '1px solid #b8daff', borderRadius: 6,
                padding: '2px 7px', display: 'inline-block', marginBottom: 4
              }}>
                Acceso solicitado
              </span>
              <h2 style={{
                fontFamily: 'var(--vp-font-display)', fontSize: 18, fontWeight: 800,
                color: 'var(--vp-ink)', margin: 0,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {owner.full_name ?? 'Tutor solicitado'}
              </h2>
            </div>
          </div>
        </div>

        <div className="pdp-body">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{
              background: '#f8f9fa', border: '1px solid var(--vp-border)', borderRadius: 12,
              padding: '12px 14px', fontFamily: 'var(--vp-font-body)', fontSize: 12,
              color: 'var(--vp-muted)', lineHeight: 1.5
            }}>
              Esperando consentimiento del tutor. El tutor ha recibido una notificación en su panel para autorizar tu acceso.
            </div>

            <div style={{ background: 'var(--vp-bg)', borderRadius: 12, padding: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderBottom: '1px solid var(--vp-border)', paddingBottom: 8, marginBottom: 8 }}>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)', flexShrink: 0 }}>Tutor</span>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)', minWidth: 0, wordBreak: 'break-word', textAlign: 'right' }}>{owner.full_name ?? 'Sin nombre'}</span>
              </div>
              {owner.email && (
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, borderBottom: '1px solid var(--vp-border)', paddingBottom: 8, marginBottom: 8 }}>
                  <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)', flexShrink: 0 }}>Email</span>
                  <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)', minWidth: 0, wordBreak: 'break-all', textAlign: 'right' }}>{owner.email}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, paddingBottom: 4 }}>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-muted)', flexShrink: 0 }}>Solicitado el</span>
                <span style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600, color: 'var(--vp-ink)', minWidth: 0, textAlign: 'right' }}>{formatDate(owner.created_at)}</span>
              </div>
            </div>

            {actionError && (
              <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 12, color: 'var(--vp-coral)', margin: 0 }}>
                {actionError}
              </p>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 6 }}>
              <button
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                  padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 700,
                  background: 'transparent', color: '#dc3545',
                  border: '1.5px solid #f8d7da', cursor: 'pointer',
                  transition: 'border-color .15s, background .15s'
                }}
                onClick={handleCancelAccessRequest}
                disabled={loading}
              >
                <Trash2 size={15} />
                Cancelar solicitud de acceso
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const activePets = owner.pets.filter(p => p.is_active !== false)

  async function handleAffiliate() {
    if (!owner) return
    setAffilating(true)
    await onToggleAffiliate(owner.id, owner.isAffiliated)
    setAffilating(false)
  }

  return (
    <>
      <style>{`
        .pdp-card {
          background: var(--vp-white);
          border: 1px solid var(--vp-border);
          border-radius: 18px;
          overflow: hidden;
        }
        .pdp-header {
          padding: 22px;
          border-bottom: 1px solid var(--vp-border);
        }
        .pdp-body { padding: 20px 22px; }
        .pdp-pet-card {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          border: 1px solid var(--vp-border);
          border-radius: 12px;
          text-decoration: none;
          transition: border-color .15s, background .15s, transform .15s;
          margin-bottom: 8px;
        }
        .pdp-pet-card:hover {
          border-color: var(--vp-coral);
          background: #fff5f3;
          transform: translateY(-1px);
        }
        .pdp-affiliate-btn {
          display: inline-flex; align-items: center; gap: 6px;
          padding: 7px 14px; border-radius: 10px;
          font-family: var(--vp-font-body); font-size: 12px; font-weight: 700;
          cursor: pointer; border: 1.5px solid;
          transition: background .15s, color .15s, border-color .15s;
        }
        .pdp-affiliate-btn.is-affiliated {
          background: #fff5f3;
          color: var(--vp-coral);
          border-color: var(--vp-coral);
        }
        .pdp-affiliate-btn:not(.is-affiliated) {
          background: transparent;
          color: var(--vp-muted);
          border-color: var(--vp-border);
        }
        .pdp-affiliate-btn:hover { border-color: var(--vp-coral); color: var(--vp-coral); }
        @keyframes pdp-spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .spin-anim {
          animation: pdp-spin 1s linear infinite;
          display: inline-block;
        }
      `}</style>

      <div className="pdp-card" id={`patient-detail-${owner.id}`}>

        {/* ── Header ──────────────────────────────────────────── */}
        <div className="pdp-header">
          {/* Profile row */}
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <OwnerAvatarLarge name={owner.full_name} avatarUrl={owner.avatar_url} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 style={{
                fontFamily: 'var(--vp-font-display)', fontSize: 18, fontWeight: 800,
                color: 'var(--vp-ink)', margin: '0 0 2px',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {owner.full_name ?? 'Sin nombre'}
              </h2>
              <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 11, color: 'var(--vp-muted)', margin: '0 0 10px' }}>
                ID: {owner.id.slice(0, 8).toUpperCase()}
              </p>

              {/* Actions */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {/* Affiliate toggle */}
                <button
                  className={`pdp-affiliate-btn${owner.isAffiliated ? ' is-affiliated' : ''}`}
                  onClick={handleAffiliate}
                  disabled={affiliating}
                  id={`detail-affiliate-btn-${owner.id}`}
                  title={owner.isAffiliated ? 'Quitar de mis afiliados' : 'Afiliar a mi clínica'}
                >
                  {owner.isAffiliated
                    ? <><Star size={13} fill="currentColor" strokeWidth={0} /> Afiliado</>
                    : <><StarOff size={13} strokeWidth={1.75} /> Afiliar</>
                  }
                </button>

                {/* Edit — placeholder for future modal */}
                <button
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: 6,
                    padding: '7px 14px', borderRadius: 10,
                    fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 700,
                    cursor: 'pointer',
                    background: 'transparent',
                    color: 'var(--vp-muted)',
                    border: '1.5px solid var(--vp-border)',
                    transition: 'border-color .15s, color .15s',
                  }}
                  id={`detail-edit-btn-${owner.id}`}
                  onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--vp-ink)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--vp-ink)' }}
                  onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--vp-border)'; (e.currentTarget as HTMLButtonElement).style.color = 'var(--vp-muted)' }}
                >
                  <SquarePen size={13} strokeWidth={2} /> Editar
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── Tab Bodies ───────────────────────────────────────── */}
        <div className="pdp-body">
          <div>
            {activePets.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px 0' }}>
                <PawPrint size={32} strokeWidth={1.25} style={{ color: 'var(--vp-muted)', margin: '0 auto 10px' }} />
                <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 13, color: 'var(--vp-muted)', margin: 0 }}>
                  Este tutor no tiene mascotas activas.
                </p>
              </div>
            ) : (
              activePets.map(pet => (
                <Link
                  key={pet.id}
                  href={`/vet/pets/${pet.id}?returnTo=/vet/patients`}
                  className="pdp-pet-card"
                  id={`detail-pet-link-${pet.id}`}
                >
                  {/* Pet avatar */}
                  <div style={{
                    width: 40, height: 40, borderRadius: 10, flexShrink: 0,
                    background: 'var(--vp-brand-soft)', color: 'var(--vp-brand)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    overflow: 'hidden',
                  }}>
                    {pet.photo_url
                      ? <img src={pet.photo_url} alt={pet.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      : <PetSpeciesSVG species={pet.species} size={18} />
                    }
                  </div>

                  {/* Pet info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      fontFamily: 'var(--vp-font-body)', fontSize: 13, fontWeight: 700,
                      color: 'var(--vp-ink)', margin: 0,
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {pet.name}
                    </p>
                    <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 11, color: 'var(--vp-muted)', margin: '1px 0 0' }}>
                      {SPECIES_LABELS[pet.species] ?? pet.species}
                      {pet.breed ? ` · ${pet.breed}` : ''}
                    </p>
                  </div>

                  {/* Affiliation badge */}
                  {pet.assigned_vet_id === vetProfileId && (
                    <span style={{
                      fontFamily: 'var(--vp-font-body)', fontSize: 10, fontWeight: 700,
                      background: '#fff5f3', color: 'var(--vp-coral)',
                      borderRadius: 6, padding: '2px 7px', flexShrink: 0,
                    }}>
                      Asignada
                    </span>
                  )}

                  <span style={{ color: 'var(--vp-coral)', fontSize: 16, flexShrink: 0 }}>→</span>
                </Link>
              ))
            )}

            {/* Add pet link */}
            <Link
              href={`/vet/pets/new?owner_id=${owner.id}&returnTo=/vet/patients`}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                padding: '10px',
                border: '1.5px dashed var(--vp-border)',
                borderRadius: 12, marginTop: 6,
                fontFamily: 'var(--vp-font-body)', fontSize: 12, fontWeight: 600,
                color: 'var(--vp-muted)', textDecoration: 'none',
                transition: 'border-color .15s, color .15s',
              }}
              id="detail-add-pet-link"
              onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.borderColor = 'var(--vp-coral)'; (e.currentTarget as HTMLAnchorElement).style.color = 'var(--vp-coral)' }}
              onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.borderColor = 'var(--vp-border)'; (e.currentTarget as HTMLAnchorElement).style.color = 'var(--vp-muted)' }}
            >
              <Plus size={13} /> Agregar mascota
            </Link>
          </div>
        </div>
      </div>
    </>
  )
}
