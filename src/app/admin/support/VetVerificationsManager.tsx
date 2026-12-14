'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { User, FileText, Eye, EyeOff, CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react'
import { getSignedStorageUrlAction, updateVetReviewStatusAction } from '@/app/actions/vet-verifications'

type VetProfile = {
  id: string
  user_id: string
  full_name: string | null
  email: string | null
  phone: string | null
  license_number: string | null
  university: string | null
  specialty: string | null
  experience_years: number | null
  identity_doc_url: string | null
  identity_doc_back_url: string | null
  selfie_url: string | null
  college_cert_url: string | null
  avatar_url: string | null
  review_status: 'draft' | 'pending_review' | 'approved' | 'rejected'
  created_at: string
}

const STATUS_LABEL = {
  pending_review: { label: 'Pendiente',   bg: '#fff8e6', color: '#b07800', Icon: Clock },
  approved:       { label: 'Aprobado',    bg: '#edfaf1', color: '#1a7a3c', Icon: CheckCircle2 },
  rejected:       { label: 'Rechazado',   bg: '#fef2f2', color: '#dc2626', Icon: XCircle },
  draft:          { label: 'Borrador',    bg: '#f5f5f5', color: '#666',    Icon: FileText },
}

async function getSignedUrl(storagePath: string): Promise<string | null> {
  return getSignedStorageUrlAction(storagePath)
}

function DocLink({ url, label }: { url: string | null; label: string }) {
  const [signed, setSigned] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [open, setOpen] = useState(false)

  const toggle = async () => {
    if (open) { setOpen(false); return }
    if (!url) return
    setLoading(true)
    const s = await getSignedUrl(url)
    setSigned(s)
    setLoading(false)
    setOpen(true)
  }

  if (!url) return <span className="text-xs text-gray-400 italic">No subido</span>

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        className="flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:underline"
      >
        {loading ? <Loader2 size={12} className="animate-spin" /> : open ? <EyeOff size={12} /> : <Eye size={12} />}
        {label}
      </button>
      {open && signed && (
        <a href={signed} target="_blank" rel="noopener noreferrer" className="block mt-2">
          <img
            src={signed}
            alt={label}
            className="max-h-48 rounded-lg border border-gray-200 object-contain"
          />
        </a>
      )}
    </div>
  )
}

function AdminVetAvatar({ url }: { url: string }) {
  const [signed, setSigned] = useState<string | null>(null)

  // extract pos before signing — ?pos= must not reach the storage SDK
  const cleanPath = url.split('?')[0]
  let posX = 50, posY = 50
  if (url.includes('?pos=')) {
    const parts = url.split('?pos=')[1].split(',')
    posX = Number(parts[0]) || 50
    posY = Number(parts[1]) || 50
  }

  useEffect(() => {
    let active = true
    getSignedUrl(cleanPath).then(s => {
      if (active) setSigned(s)
    })
    return () => { active = false }
  }, [cleanPath])

  if (!signed) {
    return <div className="w-10 h-10 rounded-xl bg-gray-100 animate-pulse flex-shrink-0" />
  }

  return (
    <img
      src={signed}
      alt="Avatar"
      className="w-10 h-10 rounded-xl flex-shrink-0 object-cover border border-gray-200"
      style={{ objectPosition: `${posX}% ${posY}%` }}
    />
  )
}

export default function VetVerificationsManager({ vets }: { vets: VetProfile[] }) {
  const router = useRouter()
  const [filter, setFilter] = useState<'all' | VetProfile['review_status']>('pending_review')
  const [busy, setBusy] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)

  const visible = filter === 'all' ? vets : vets.filter(v => v.review_status === filter)

  const updateStatus = async (userId: string, review_status: VetProfile['review_status']) => {
    setBusy(userId)
    await updateVetReviewStatusAction(userId, review_status)
    router.refresh()
    setBusy(null)
  }

  return (
    <div>
      {/* Filtros */}
      <div className="flex flex-wrap gap-2 mb-5">
        {(['all', 'pending_review', 'approved', 'rejected', 'draft'] as const).map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className="px-3 py-1.5 rounded-full text-xs font-semibold border transition"
            style={{
              borderColor: filter === f ? 'var(--vp-coral)' : 'var(--vp-border)',
              background:  filter === f ? 'var(--vp-coral-soft)' : '#fff',
              color:       filter === f ? 'var(--vp-coral-dark)' : 'var(--vp-muted)',
            }}
          >
            {f === 'all' ? 'Todas' : STATUS_LABEL[f].label}
            <span className="ml-1.5 opacity-60">
              ({f === 'all' ? vets.length : vets.filter(v => v.review_status === f).length})
            </span>
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="bg-white rounded-2xl border p-12 text-center" style={{ borderColor: 'var(--vp-border)' }}>
          <p className="text-sm" style={{ color: 'var(--vp-muted)' }}>No hay solicitudes en esta vista</p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map(v => {
            const st = STATUS_LABEL[v.review_status]
            const isOpen = openId === v.id

            return (
              <div key={v.id} className="bg-white rounded-2xl border overflow-hidden" style={{ borderColor: 'var(--vp-border)' }}>
                {/* Header row */}
                <button
                  onClick={() => setOpenId(isOpen ? null : v.id)}
                  className="w-full px-5 py-4 flex items-center gap-4 text-left"
                >
                  {v.avatar_url ? (
                    <AdminVetAvatar url={v.avatar_url} />
                  ) : (
                    <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                      style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}>
                      <User size={18} strokeWidth={1.75} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold truncate" style={{ color: 'var(--vp-ink)' }}>
                        {v.full_name ?? 'Sin nombre'} · {v.license_number ?? 'Sin colegiado'}
                      </p>
                      <span className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{ background: st.bg, color: st.color }}>
                        {st.label}
                      </span>
                    </div>
                    <p className="text-xs mt-1" style={{ color: 'var(--vp-muted)' }}>
                      {v.email} · {new Date(v.created_at).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </p>
                  </div>
                  <span style={{ color: 'var(--vp-hint)', flexShrink: 0 }}>{isOpen ? '−' : '›'}</span>
                </button>

                {isOpen && (
                  <div className="px-5 pb-5 border-t" style={{ borderColor: 'var(--vp-border)' }}>

                    {/* Info profesional */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 my-4 text-xs" style={{ color: 'var(--vp-muted)' }}>
                      {v.phone        && <div><strong>Teléfono:</strong> {v.phone}</div>}
                      {v.university   && <div><strong>Universidad:</strong> {v.university}</div>}
                      {v.specialty    && <div><strong>Especialidad:</strong> {v.specialty}</div>}
                      {v.experience_years !== null && <div><strong>Experiencia:</strong> {v.experience_years} años</div>}
                    </div>

                    {/* Documentos */}
                    <p className="text-xs font-semibold mb-3" style={{ color: 'var(--vp-muted)' }}>DOCUMENTOS</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
                      <DocLink url={v.identity_doc_url}      label="DNI (frente)" />
                      <DocLink url={v.identity_doc_back_url} label="DNI (reverso)" />
                      <DocLink url={v.selfie_url}            label="Selfie" />
                      <DocLink url={v.college_cert_url}      label="Colegiado" />
                    </div>

                    {/* Acciones */}
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => updateStatus(v.user_id, 'approved')}
                        disabled={busy === v.user_id || v.review_status === 'approved'}
                        className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 transition disabled:opacity-40"
                      >
                        {busy === v.user_id ? <Loader2 size={12} className="animate-spin inline" /> : '✓ Aprobar'}
                      </button>
                      <button
                        onClick={() => updateStatus(v.user_id, 'rejected')}
                        disabled={busy === v.user_id || v.review_status === 'rejected'}
                        className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition disabled:opacity-40"
                      >
                        ✗ Rechazar
                      </button>
                      <button
                        onClick={() => updateStatus(v.user_id, 'pending_review')}
                        disabled={busy === v.user_id || v.review_status === 'pending_review'}
                        className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100 transition disabled:opacity-40"
                      >
                        Volver a pendiente
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
