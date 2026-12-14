import { redirect } from 'next/navigation'
import { getUserAndProfile } from '@/lib/server-cache'
import { getOwnerPlanOverview } from '@/services/owner/plans.service'
import OwnerPlansClient from '@/components/owner/plans/OwnerPlansClient'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'Planes de Salud',
  description: 'Cobertura médica veterinaria, videoconsultas y ventajas exclusivas para tus mascotas.',
}

export default async function OwnerPlansPage() {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) {
    redirect('/auth/login')
  }

  // Si no es dueño o superadmin, redirigir según su rol
  if (['veterinarian'].includes(profile.role ?? '')) {
    redirect('/vet/dashboard')
  }

  const overview = await getOwnerPlanOverview(profile.id)

  return (
    <OwnerPlansClient
      initialOverview={overview}
      isTester={(profile.is_tester ?? false) || profile.role === 'superadmin'}
    />
  )
}
