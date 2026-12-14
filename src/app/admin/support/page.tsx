import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import SupportRequestsManager from './SupportRequestsManager'
import VetVerificationsManager from './VetVerificationsManager'

export const metadata = { title: 'Soporte & Verificaciones · Admin VetPlatform' }

export default async function AdminSupportPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('role, full_name').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  // ── Solicitudes de soporte generales ────────────────────────────────────────
  const { data: requests } = await admin.from('support_requests')
    .select('*')
    .order('created_at', { ascending: false })

  const rows = (requests ?? []) as any[]
  const userIds = Array.from(new Set(rows.map((r: any) => r.user_id)))
  const { data: reqProfiles } = userIds.length > 0
    ? await admin.from('profiles').select('user_id, full_name, role').in('user_id', userIds)
    : { data: [] }
  const profileMap = new Map(
    (reqProfiles ?? []).map((p: any) => [p.user_id, { full_name: p.full_name, role: p.role }])
  )
  const enriched = rows.map((r: any) => ({
    ...r,
    requester_name: profileMap.get(r.user_id)?.full_name ?? null,
    requester_role: profileMap.get(r.user_id)?.role ?? null,
  }))

  // ── Solicitudes de verificación de veterinarios ──────────────────────────────
  const { data: vetProfiles } = await admin.from('profiles')
    .select('id, user_id, full_name, email, phone, license_number, university, specialty, experience_years, identity_doc_url, identity_doc_back_url, selfie_url, college_cert_url, avatar_url, review_status, created_at')
    .in('review_status', ['pending_review', 'approved', 'rejected'])
    .eq('role', 'veterinarian')
    .order('created_at', { ascending: false })

  const pendingVetCount = (vetProfiles ?? []).filter((v: any) => v.review_status === 'pending_review').length
  const pendingSupportCount = enriched.filter((r: any) => r.status === 'pending').length

  return (
    <AdminLayout userName={profile?.full_name ?? 'Admin'}>
      <div className="adm-pg">
        <div className="vp-page-hdr mb-8">
          <div>
            <h1 className="text-2xl font-bold" style={{ color: 'var(--vp-ink)' }}>
              Soporte &amp; Verificaciones
            </h1>
            <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
              Gestiona solicitudes de soporte y verifica a los veterinarios antes de habilitar su acceso
            </p>
          </div>
        </div>

        {/* ── Verificaciones de veterinarios ── */}
        <section className="mb-12">
          <div className="flex items-center gap-3 mb-5">
            <h2 className="text-lg font-bold" style={{ color: 'var(--vp-ink)' }}>
              Verificaciones de veterinarios
            </h2>
            {pendingVetCount > 0 && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                {pendingVetCount} pendiente{pendingVetCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <VetVerificationsManager vets={(vetProfiles ?? []) as any} />
        </section>

        {/* ── Solicitudes de soporte generales ── */}
        <section>
          <div className="flex items-center gap-3 mb-5">
            <h2 className="text-lg font-bold" style={{ color: 'var(--vp-ink)' }}>
              Solicitudes de soporte
            </h2>
            {pendingSupportCount > 0 && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-700">
                {pendingSupportCount} pendiente{pendingSupportCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
          <SupportRequestsManager requests={enriched} />
        </section>
      </div>
    </AdminLayout>
  )
}
