import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import AdminAiGovernanceClient from './AdminAiGovernanceClient'
import { getGlobalAiAnalytics } from '@/services/ai/ai-usage.service'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Gobernanza de IA · Superadmin' }

export default async function AdminAiGovernancePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('role, full_name').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  const analytics = await getGlobalAiAnalytics(30)

  return (
    <AdminLayout userName={profile?.full_name ?? 'Super Admin'}>
      <div className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-6">
        <AdminAiGovernanceClient analytics={analytics} />
      </div>
    </AdminLayout>
  )
}
