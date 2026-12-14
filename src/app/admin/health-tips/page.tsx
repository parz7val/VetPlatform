import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import AdminHealthTipsClient from './AdminHealthTipsClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Tips de Salud · Superadmin' }

export default async function AdminHealthTipsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role, full_name').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  const { data: tips } = await admin
    .from('health_tips_cms')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100)

  return (
    <AdminLayout userName={profile?.full_name ?? 'Super Admin'}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <AdminHealthTipsClient initialTips={tips || []} />
      </div>
    </AdminLayout>
  )
}
