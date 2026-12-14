import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import UserPlansManager from './UserPlansManager'
import { CANONICAL_PLANS } from '@/services/plans/plan-permissions.service'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Planes & Permisos' }

export default async function UserPlansPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role, full_name').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  let { data: plans } = await admin
    .from('user_plans')
    .select('*')
    .order('sort_order', { ascending: true })

  // Auto-sembrar los 3 planes canónicos si no existen
  if (!plans || plans.length === 0) {
    const { data: seeded } = await admin
      .from('user_plans')
      .insert(CANONICAL_PLANS)
      .select()
    plans = seeded || []
  }

  return (
    <AdminLayout userName={profile?.full_name ?? 'Super Admin'}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <UserPlansManager plans={(plans as any[]) ?? []} />
      </div>
    </AdminLayout>
  )
}
