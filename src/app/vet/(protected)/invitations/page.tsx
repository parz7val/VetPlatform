import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Mail } from 'lucide-react'
import type { InvitationWithPet } from '@/types'
import { InvitationCard } from '@/components/vet/InvitationCard'
import PageHeader from '@/components/shared/PageHeader'

export const metadata = { title: 'Invitaciones' }

export default async function InvitationsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles').select('id, role').eq('user_id', user.id).single()
  if (!profile) redirect('/auth/login')

  // Buscar invitaciones creadas por este veterinario (por created_by o vet_id)
  const { data: invitations } = await admin.from('invitations')
    .select('*, pets(name)')
    .or(`created_by.eq.${profile.id},vet_id.eq.${profile.id}`)
    .order('created_at', { ascending: false })

  const now = new Date()
  const active  = invitations?.filter(i => !i.used_at && new Date(i.expires_at) > now) ?? []
  const used    = invitations?.filter(i => i.used_at) ?? []
  const expired = invitations?.filter(i => !i.used_at && new Date(i.expires_at) <= now) ?? []

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'

  return (
    <>
      <PageHeader
        title="Invitaciones"
        subtitle={`${active.length} ${active.length === 1 ? 'activa' : 'activas'}`}
        actions={
          <Link href="/vet/invitations/new" className="btn-vp px-5 py-2.5 text-sm inline-flex items-center gap-2">
            + Nueva invitación
          </Link>
        }
      />

      {active.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--vp-ink)' }}>Activas</h3>
          <div className="space-y-3">
            {(active as InvitationWithPet[]).map((inv) => (
              <InvitationCard key={inv.id} inv={inv} appUrl={appUrl} status="active" />
            ))}
          </div>
        </div>
      )}

      {used.length > 0 && (
        <div className="mb-6">
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--vp-muted)' }}>Aceptadas</h3>
          <div className="space-y-2">
            {(used as InvitationWithPet[]).map((inv) => (
              <InvitationCard key={inv.id} inv={inv} appUrl={appUrl} status="used" />
            ))}
          </div>
        </div>
      )}

      {expired.length > 0 && (
        <div>
          <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--vp-muted)' }}>Expiradas</h3>
          <div className="space-y-2">
            {(expired as InvitationWithPet[]).map((inv) => (
              <InvitationCard key={inv.id} inv={inv} appUrl={appUrl} status="expired" />
            ))}
          </div>
        </div>
      )}

      {(!invitations || invitations.length === 0) && (
        <div className="bg-white rounded-2xl border p-16 text-center" style={{ borderColor: 'var(--vp-border)' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12, color: 'var(--vp-muted)' }}>
            <Mail size={40} strokeWidth={1.5} />
          </div>
          <p className="font-medium text-sm" style={{ color: 'var(--vp-ink)' }}>Sin invitaciones aún</p>
          <p className="text-xs mt-1 mb-6" style={{ color: 'var(--vp-muted)' }}>Invita a tutores de mascotas para ser tus pacientes</p>
          <Link href="/vet/invitations/new" className="btn-vp px-6 py-2.5 text-sm inline-block">
            + Nueva invitación
          </Link>
        </div>
      )}
    </>
  )
}
