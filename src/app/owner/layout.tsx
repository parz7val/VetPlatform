import { createAdminClient } from '@/lib/supabase/admin'
import { getUserAndProfile } from '@/lib/server-cache'
import { redirect } from 'next/navigation'
import OwnerBottomNav from '@/components/owner/OwnerBottomNav'
import type { PetOption } from '@/types/appointment-flow'
import OwnerFloatingWidgets from '@/components/owner/OwnerFloatingWidgets'
import OwnerTopHeader from '@/components/owner/OwnerTopHeader'
import GlobalPresenceTracker from '@/components/shared/GlobalPresenceTracker'
import { isVoiceAssistantEnabled } from '@/lib/voice/policy'
import { OwnerDataProvider } from '@/components/owner/providers/OwnerDataContext'

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
}

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) redirect('/auth/login')

  // Allow superadmin to access owner views for preview and auditing
  if (['veterinarian'].includes(profile.role ?? '')) redirect('/vet/dashboard')

  const admin = createAdminClient()

  let ownerPets: PetOption[] = []
  let unreadCount = 0

  // Paralelizar la obtención de mascotas y contador de mensajes no leídos
  const [petsRes, unreadRes] = await Promise.all([
    admin.from('pets').select('id, name, species, photo_url, assigned_vet_id').eq('owner_id', profile.id).eq('is_active', true).order('created_at'),
    admin.from('conversation_messages')
      .select('id, conversations!inner(owner_id)', { count: 'exact', head: true })
      .eq('read_by_recipient', false)
      .neq('sender_profile_id', profile.id)
      .eq('conversations.owner_id', profile.id)
  ])

  if (petsRes.data) {
    ownerPets = (petsRes.data as any[]).map(p => ({
      id: p.id,
      name: p.name,
      species: p.species,
      photo_url: p.photo_url,
      clinics: [],
      assigned_vet_id: p.assigned_vet_id,
    }))
  }

  unreadCount = unreadRes.count ?? 0

  return (
    <OwnerDataProvider
      initialPets={ownerPets as any}
      initialProfile={{
        id: profile.id,
        full_name: profile.full_name,
        email: user.email ?? null,
        avatar_url: profile.avatar_url,
        is_tester: profile.is_tester ?? false,
      }}
    >
      <GlobalPresenceTracker profileId={profile.id} role={profile.role || 'owner'} />
      <OwnerTopHeader profileId={profile.id} fullName={profile.full_name} avatarUrl={profile.avatar_url} isTester={profile.is_tester ?? false} />
      <main className="vp-own-page owner-main">{children}</main>
      <OwnerBottomNav initialPets={ownerPets} unreadCount={unreadCount} />
      <OwnerFloatingWidgets
        pets={ownerPets}
        userEmail={user.email ?? ''}
        voiceEnabled={isVoiceAssistantEnabled(process.env.VOICE_ASSISTANT_ENABLED)}
      />
      <style>{`
        @media (max-width: 767px) {
          .vp-own-page { padding-bottom: calc(76px + max(env(safe-area-inset-bottom, 0px), 12px)); }
        }
        @media (min-width: 768px) {
          .vp-own-page.owner-main { margin-right: 220px; margin-left: 0; }
          .owner-top-header { margin-right: 220px; margin-left: 0; width: calc(100% - 220px) !important; }
        }
      `}</style>
    </OwnerDataProvider>
  )
}
