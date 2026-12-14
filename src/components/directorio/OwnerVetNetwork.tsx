'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Users, MessageSquare, Calendar, Star, Loader2, Stethoscope, Store, Search } from 'lucide-react'

type VetNetworkItem = {
  pet_id: string
  pet_name: string
  pet_species: string
  pet_photo_url: string | null
  vet_profile_id: string | null
  vet_name: string | null
  vet_avatar_url: string | null
  clinic_name: string
  clinic_slug: string
  completed_appointments_count: number
  average_rating: number
}

export default function OwnerVetNetwork() {
  const router = useRouter()
  const [network, setNetwork] = useState<VetNetworkItem[]>([])
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState('')
  const [contactingId, setContactingId] = useState<string | null>(null)

  useEffect(() => {
    async function loadNetwork() {
      try {
        const res = await fetch('/api/owner/vet-network')
        if (!res.ok) {
          throw new Error('Error al cargar la red veterinaria')
        }
        const data = await res.json()
        setNetwork(data.network || [])
      } catch (err: any) {
        setErrorMsg(err.message || 'Error de conexión')
      } finally {
        setLoading(false)
      }
    }
    loadNetwork()
  }, [])

  const handleContact = async (vetId: string, petId: string, vetName?: string | null, targetIdKey?: string) => {
    if (!targetIdKey) return
    setContactingId(targetIdKey)
    try {
      const listRes = await fetch('/api/conversations?status=open')
      const listData = await listRes.json().catch(() => ({})) as { conversations?: any[] }

      const existing = (listData.conversations ?? []).find(c => 
        c.vet_id === vetId && c.pet_id === petId
      )

      if (existing) {
        router.push(`/owner/messages/${existing.id}`)
        return
      }

      const subject = `Consulta: Dr(a). ${vetName ?? 'Veterinario'}`
      const body = `Hola Dr(a). ${vetName ?? 'Veterinario'}, me gustaría realizar una consulta sobre mi mascota.`
      
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vet_id: vetId,
          pet_id: petId,
          subject,
          body,
        })
      })

      if (!res.ok) {
        const errData = await res.json().catch(() => ({})) as { error?: string }
        throw new Error(errData.error ?? 'Error al iniciar la conversación')
      }

      const data = await res.json() as { conversation: { id: string } }
      router.push(`/owner/messages/${data.conversation.id}`)
    } catch (err: any) {
      alert(err.message ?? 'No se pudo iniciar el chat')
    } finally {
      setContactingId(null)
    }
  }

  if (loading) {
    return (
      <div style={{ padding: '36px 0', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10 }}>
        <Loader2 size={20} className="animate-spin text-vp-coral" />
        <span style={{ fontSize: 13, color: 'var(--vp-muted)' }}>Cargando tu red veterinaria...</span>
      </div>
    )
  }

  if (errorMsg) {
    return null
  }

  if (network.length === 0) {
    return (
      <div className="vp-card flex flex-col" style={{ padding: 0 }}>
        <div className="flex flex-col items-center justify-center text-center" style={{ padding: '40px 24px 24px' }}>
          <div style={{
            width: 48, height: 48, borderRadius: '50%', background: 'var(--vp-bg)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16
          }}>
            <Users size={20} color="var(--vp-muted)" />
          </div>
          <h3 className="vp-h3" style={{ margin: '0 0 6px' }}>Mi Red Veterinaria</h3>
          <p className="vp-sm" style={{ maxWidth: 380, margin: 0, lineHeight: 1.5 }}>
            Aún no tienes veterinarios asignados. Vincula tus mascotas con clínicas del directorio para verlas aquí.
          </p>
        </div>
        
        <div style={{ borderTop: '1px dashed var(--vp-border-md)', padding: '20px 24px' }}>
          <Link
            href="/directorio"
            className="vp-btn w-full justify-center"
            style={{
              background: 'var(--vp-surface)',
              color: 'var(--vp-ink)',
              borderRadius: 'var(--vp-r-md)',
              padding: '14px 20px',
              fontSize: '14px',
              fontWeight: 600,
              border: 'none',
              transition: 'background var(--vp-t-fast)',
            }}
          >
            <Search size={16} style={{ color: 'var(--vp-coral)' }} />
            <span>Buscar nueva clínica</span>
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, paddingBottom: 4 }}>
        <Users size={18} className="text-vp-coral" />
        <h2 className="vp-h2" style={{ margin: 0 }}>
          Mi Red Veterinaria
        </h2>
      </div>

      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
        {network.map((item, idx) => {
          const keyBase = `${item.pet_id}-${item.vet_profile_id}`
          const isVetAssigned = !!item.vet_profile_id
          const petInitial = item.pet_name[0]?.toUpperCase() ?? '🐾'

          return (
            <div key={idx} className="vp-card flex flex-col gap-4">
              {/* Pet & Vet header */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                {/* Pet Column */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                  {item.pet_photo_url ? (
                    <img
                      src={item.pet_photo_url}
                      alt={item.pet_name}
                      style={{ width: 44, height: 44, borderRadius: 'var(--vp-r-sm)', objectFit: 'cover', border: 'var(--vp-border-width) solid var(--vp-border-md)' }}
                    />
                  ) : (
                    <div style={{
                      width: 44, height: 44, borderRadius: 'var(--vp-r-sm)', background: 'var(--vp-coral-soft)',
                      color: 'var(--vp-coral-dark)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, border: 'var(--vp-border-width) solid var(--vp-border-md)'
                    }}>
                      {petInitial}
                    </div>
                  )}
                  <div style={{ minWidth: 0 }}>
                    <h3 className="vp-h3" style={{ margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13.5 }}>
                      {item.pet_name}
                    </h3>
                    <span style={{
                      fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 99,
                      background: 'var(--vp-bg)', color: 'var(--vp-muted)', textTransform: 'capitalize'
                    }}>
                      {item.pet_species === 'dog' ? 'perro' : item.pet_species === 'cat' ? 'gato' : item.pet_species}
                    </span>
                  </div>
                </div>

                {/* Flow Connector Arrow */}
                <div style={{ alignSelf: 'center', color: 'var(--vp-border-md)', fontSize: 16, fontWeight: 300, userSelect: 'none' }}>⇄</div>

                {/* Vet Column */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1.2, justifyContent: 'flex-end', textAlign: 'right' }}>
                  <div style={{ minWidth: 0 }}>
                    <h4 className="vp-h3" style={{ margin: '0 0 2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13.5, color: isVetAssigned ? 'var(--vp-ink)' : 'var(--vp-muted)' }}>
                      {isVetAssigned ? item.vet_name : 'Sin vet asignado'}
                    </h4>
                    <span style={{ fontSize: 11, color: 'var(--vp-muted)', display: 'flex', alignItems: 'center', gap: 4, justifyContent: 'flex-end' }}>
                      <Store size={11} className="text-vp-coral" />
                      {item.clinic_name}
                    </span>
                  </div>
                  {isVetAssigned && item.vet_avatar_url ? (
                    <img
                      src={item.vet_avatar_url}
                      alt={item.vet_name ?? 'Vet'}
                      style={{ width: 44, height: 44, borderRadius: 'var(--vp-r-sm)', objectFit: 'cover', border: 'var(--vp-border-width) solid var(--vp-border-md)' }}
                    />
                  ) : (
                    <div style={{
                      width: 44, height: 44, borderRadius: 'var(--vp-r-sm)', background: 'var(--vp-bg)',
                      color: 'var(--vp-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontWeight: 700, border: 'var(--vp-border-width) solid var(--vp-border-md)'
                    }}>
                      <Stethoscope size={18} />
                    </div>
                  )}
                </div>
              </div>

              {/* Stats dashboard */}
              {isVetAssigned && (
                <div style={{
                  display: 'flex', gap: 12, padding: '10px 14px', background: 'var(--vp-bg)',
                  borderRadius: 'var(--vp-r-sm)', border: 'var(--vp-border-width) solid var(--vp-border)'
                }}>
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span className="vp-label" style={{ fontSize: 8.5 }}>
                      Citas completadas
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Calendar size={13} className="text-vp-coral" />
                      {item.completed_appointments_count}
                    </span>
                  </div>
                  <div style={{ width: '0.5px', background: 'var(--vp-border-md)', alignSelf: 'stretch' }} />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <span className="vp-label" style={{ fontSize: 8.5 }}>
                      Valoración
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--vp-ink)', display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Star size={13} fill="#f59e0b" color="#f59e0b" />
                      {item.average_rating > 0 ? `${item.average_rating.toFixed(1)} / 5.0` : 'Sin valorar'}
                    </span>
                  </div>
                </div>
              )}

              {/* Action buttons & disclaimer */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 'auto', paddingTop: 4 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  {isVetAssigned ? (
                    <button
                      onClick={() => handleContact(item.vet_profile_id!, item.pet_id, item.vet_name, `${keyBase}-vet`)}
                      disabled={contactingId !== null}
                      className="vp-btn vp-btn-primary w-full justify-center text-xs py-2.5"
                    >
                      {contactingId === `${keyBase}-vet` ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <MessageSquare size={13} />
                      )}
                      <span>Mensaje a Veterinario</span>
                    </button>
                  ) : (
                    <Link
                      href="/directorio"
                      className="vp-btn vp-btn-secondary w-full justify-center text-xs py-2.5 text-center no-underline"
                    >
                      Buscar Veterinario
                    </Link>
                  )}
                </div>
                
                <span className="vp-sm" style={{
                  fontSize: 10.5, textAlign: 'center',
                  fontStyle: 'italic', display: 'block', color: 'var(--vp-muted)'
                }}>
                  Los mensajes son gestionados por el canal oficial de comunicación directa.
                </span>
              </div>
            </div>
          )
        })}
      </div>

      <div className="vp-card" style={{ padding: 0 }}>
        <div style={{ padding: '16px 24px' }}>
          <Link
            href="/directorio"
            className="vp-btn w-full justify-center"
            style={{
              background: 'var(--vp-surface)',
              color: 'var(--vp-ink)',
              borderRadius: 'var(--vp-r-md)',
              padding: '14px 20px',
              fontSize: '14px',
              fontWeight: 600,
              border: 'none',
              transition: 'background var(--vp-t-fast)',
            }}
          >
            <Search size={16} style={{ color: 'var(--vp-coral)' }} />
            <span>Buscar nueva clínica</span>
          </Link>
        </div>
      </div>

      <style>{`
        .animate-spin {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}
