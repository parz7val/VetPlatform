import { getVetSessionData } from '@/lib/server-cache'
import { redirect } from 'next/navigation'
import VetLayout from '@/components/shared/VetLayout'
import { createAdminClient } from '@/lib/supabase/admin'
import { VetDataProvider } from '@/components/vet/providers/VetDataContext'

import { countPendingAppointments } from '@/lib/appointments/pending-queries'

export const dynamic = 'force-dynamic'

export default async function VetSegmentLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getVetSessionData()
  if (!user || !profile) redirect('/auth/login')

  if (profile.role === 'superadmin') redirect('/admin')
  if (!['veterinarian'].includes(profile.role ?? '')) redirect('/owner/dashboard')

  const admin = createAdminClient()

  // Count pending appointments for this vet via centralized query
  const pendingCount = await countPendingAppointments(admin, profile.id, profile.user_id)

  return (
    <VetDataProvider>
      <VetLayout
        userName={profile.full_name ?? ''}
        avatarUrl={profile?.avatar_url}
        role={profile?.role}
        gender={(profile as any)?.gender}
        pendingAppointments={pendingCount ?? 0}
        vetId={profile.id}
        isTester={profile.is_tester ?? false}
      >
        {children}
      </VetLayout>
    </VetDataProvider>
  )
}
