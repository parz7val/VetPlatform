import { redirect } from 'next/navigation'
import { getUserAndProfile } from '@/lib/server-cache'
import NotificationsHistoryClient from './NotificationsHistoryClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Notificaciones' }

export default async function OwnerNotificationsPage() {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) redirect('/auth/login')

  return <NotificationsHistoryClient profileId={profile.id} />
}
