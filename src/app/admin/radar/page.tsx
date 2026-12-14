import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import AdminPetRadarClient from './AdminPetRadarClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Radar Clínico · Superadmin' }

export default async function AdminRadarPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role, full_name').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  const [
    { data: evaluations },
    { count: totalPets },
  ] = await Promise.all([
    admin
      .from('weekly_pet_evaluations')
      .select('*, pets(id, name, species, breed)')
      .order('health_score', { ascending: true })
      .limit(100),
    admin.from('pets').select('*', { count: 'exact', head: true }).eq('is_active', true),
  ])

  return (
    <AdminLayout userName={profile?.full_name ?? 'Super Admin'}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <AdminPetRadarClient evaluations={evaluations || []} totalPets={totalPets ?? 0} />
      </div>
    </AdminLayout>
  )
}
