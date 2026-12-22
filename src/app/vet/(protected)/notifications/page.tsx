import { redirect } from 'next/navigation'
import { getVetSessionData } from '@/lib/server-cache'
import NotificationsHistoryView from '@/components/shared/NotificationsHistoryView'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Notificaciones · VetPlatform' }

export default async function VetNotificationsPage() {
  const { user, profile } = await getVetSessionData()
  if (!user || !profile) redirect('/auth/login')

  if (profile.role === 'superadmin') redirect('/admin')
  if (!['veterinarian'].includes(profile.role ?? '')) redirect('/owner/dashboard')

  return (
    <NotificationsHistoryView
      profileId={profile.id}
      subtitle="Alertas de citas, videollamadas, mensajes e incidencias clínicas recientes."
    />
  )
}
