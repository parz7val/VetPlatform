import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import PageHeader from '@/components/shared/PageHeader'
import { Inbox, UserRound, PawPrint, Calendar, type LucideIcon } from 'lucide-react'
import RequestActions from '@/components/vet/RequestActions'
import { formatDate } from '@/lib/utils/date'

export const metadata = { title: 'Solicitudes' }

type CareRequest = {
  id: string
  requester_id: string
  pet_name: string | null
  pet_species: string | null
  reason: string | null
  status: string
  created_at: string
  profiles: { full_name: string; email: string; avatar_url: string | null } | null
}

const SPECIES_LABEL: Record<string, string> = {
  dog: 'Perro', cat: 'Gato', bird: 'Ave', rabbit: 'Conejo', other: 'Otro',
}

function formatDateLabel(iso: string) {
  return formatDate(iso, 'medium', '—')
}

function AvatarCircle({ name, url }: { name: string; url?: string | null }) {
  return (
    <div style={{
      width: 38, height: 38, borderRadius: '50%', flexShrink: 0,
      background: url ? 'transparent' : 'var(--vp-coral-soft)',
      color: 'var(--vp-coral)', border: '1.5px solid var(--vp-border)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 15, fontWeight: 700, overflow: 'hidden',
    }}>
      {url
        ? <img src={url} alt={name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : name[0]?.toUpperCase()
      }
    </div>
  )
}

function EmptyState({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  return (
    <div style={{ padding: '40px 20px', textAlign: 'center' }}>
      <div style={{
        width: 48, height: 48, borderRadius: 'var(--vp-r-md)',
        background: 'var(--vp-surface)', color: 'var(--vp-hint)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        margin: '0 auto 12px',
      }}>
        <Icon size={22} strokeWidth={1.5} />
      </div>
      <p style={{ font: 'var(--vp-text-body)', color: 'var(--vp-muted)', margin: 0 }}>{text}</p>
    </div>
  )
}

export default async function RequestsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'veterinarian') redirect('/vet/dashboard')

  const { data: careRes } = await admin
    .from('care_requests')
    .select(`
      id, requester_id, pet_name, pet_species, reason, status, created_at,
      profiles!requester_id(full_name, email, avatar_url)
    `)
    .eq('preferred_vet_id', profile.id)
    .eq('status', 'pending')
    .order('created_at', { ascending: false })

  const careRequests = (careRes ?? []) as unknown as CareRequest[]

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity:0;transform:translateY(8px) } to { opacity:1;transform:none } }
        .req-row { display:flex;align-items:flex-start;gap:12px;padding:16px 20px;
          border-top:0.5px solid var(--vp-border);animation:fadeUp 0.4s both; }
      `}</style>

      <PageHeader
        title="Solicitudes"
        icon={<Inbox size={22} />}
        subtitle={careRequests.length === 0 ? 'Sin solicitudes pendientes' : `${careRequests.length} solicitud${careRequests.length !== 1 ? 'es' : ''} pendiente${careRequests.length !== 1 ? 's' : ''}`}
      />

      {/* Solicitudes de atención de tutores */}
      <section style={{
        background: 'var(--vp-white)',
        borderRadius: 'var(--vp-r-md)',
        border: '0.5px solid var(--vp-border)',
        overflow: 'hidden',
      }}>
        <header style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '14px 20px', borderBottom: careRequests.length > 0 ? '0.5px solid var(--vp-border)' : 'none',
        }}>
          <UserRound size={15} strokeWidth={2} style={{ color: 'var(--vp-muted)', flexShrink: 0 }} />
          <h2 style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', margin: 0, flex: 1 }}>
            Solicitudes de atención
          </h2>
          {careRequests.length > 0 && (
            <span style={{
              fontSize: 11, fontWeight: 700, padding: '2px 8px',
              borderRadius: 'var(--vp-r-pill)',
              background: 'var(--vp-warning)', color: 'var(--vp-warning-fg)',
            }}>
              {careRequests.length}
            </span>
          )}
        </header>

        {careRequests.length === 0
          ? <EmptyState icon={PawPrint} text="No hay solicitudes de atención pendientes" />
          : careRequests.map((cr, i) => {
              const requester = cr.profiles
              return (
                <div key={cr.id} className="req-row" style={{ animationDelay: `${i * 60}ms` }}>
                  <AvatarCircle name={requester?.full_name ?? '?'} url={requester?.avatar_url} />

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ font: 'var(--vp-text-body)', fontWeight: 600, color: 'var(--vp-ink)' }}>
                        {requester?.full_name ?? 'Tutor desconocido'}
                      </span>
                      {cr.pet_name && (
                        <span style={{
                          fontSize: 11, fontWeight: 600, padding: '2px 8px',
                          borderRadius: 'var(--vp-r-pill)',
                          background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)',
                        }}>
                          {cr.pet_name}
                          {cr.pet_species ? ` · ${SPECIES_LABEL[cr.pet_species] ?? cr.pet_species}` : ''}
                        </span>
                      )}
                    </div>

                    {cr.reason && (
                      <p style={{
                        font: 'var(--vp-text-sm)', color: 'var(--vp-muted)',
                        margin: '4px 0', lineHeight: 1.5,
                        display: '-webkit-box', WebkitLineClamp: 2,
                        WebkitBoxOrient: 'vertical', overflow: 'hidden',
                      }}>
                        {cr.reason}
                      </p>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 8 }}>
                      <Calendar size={11} strokeWidth={2} style={{ color: 'var(--vp-hint)' }} />
                      <span style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-hint)' }}>
                        {formatDateLabel(cr.created_at)}
                      </span>
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <RequestActions id={cr.id} type="care" />
                    </div>
                  </div>
                </div>
              )
            })
        }
      </section>
    </>
  )
}

