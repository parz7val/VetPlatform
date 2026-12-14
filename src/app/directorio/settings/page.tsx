import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import SettingsForm from './SettingsForm'
import { fetchOwnerVetNetwork } from '@/services/owner/vetNetwork'

export const metadata = {
  title: 'Configuración',
  description: 'Configuración de red y preferencias de veterinarios.',
}

interface VetOption {
  id: string
  full_name: string
  avatar_url: string | null
  email: string
  clinics: string
}

export default async function DirectorySettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  // Fetch owner profile
  const { data: profile } = await admin
    .from('profiles')
    .select('id, primary_vet_id, notification_preferences')
    .eq('user_id', user.id)
    .single()
  
  if (!profile) redirect('/auth/login')

  // Fetch veterinarians linked to the owner's network
  const network = await fetchOwnerVetNetwork(profile.id, profile.primary_vet_id)

  const vets: VetOption[] = network.map((v: any) => ({
    id: v.id ?? '',
    full_name: v.full_name ?? 'Veterinario',
    avatar_url: v.avatar_url ?? null,
    email: v.email ?? '',
    clinics: ''
  }))

  const initialProfile = {
    id: profile.id,
    primary_vet_id: profile.primary_vet_id as string | null,
    notification_preferences: profile.notification_preferences
  }

  return (
    <SettingsForm 
      initialProfile={initialProfile} 
      vets={vets} 
      userId={user.id} 
    />
  )
}
