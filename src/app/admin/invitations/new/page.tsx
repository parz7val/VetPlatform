import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import AdminNewInvitationForm from '@/components/admin/AdminNewInvitationForm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Nueva Invitación' }

export default async function AdminNewInvitationPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('role, full_name')
    .eq('user_id', user.id)
    .single()

  if (profile?.role !== 'superadmin') redirect('/auth/login')

  return (
    <AdminLayout userName={profile?.full_name ?? 'Super Admin'}>
      <div className="adm-pg min-h-[calc(100vh-60px)] py-8 px-4 sm:px-8 bg-slate-50/50">
        <AdminNewInvitationForm />
      </div>
    </AdminLayout>
  )
}
