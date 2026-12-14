import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import { Users } from 'lucide-react'
import { ensureProfile } from '@/lib/ensure-profile'

// Owner Layout components
import OwnerBottomNav from '@/components/owner/OwnerBottomNav'
import OwnerFloatingWidgets from '@/components/owner/OwnerFloatingWidgets'
import DirectoryBackButton from '@/components/shared/DirectoryBackButton'
import type { PetOption } from '@/types/appointment-flow'
import OwnerTopHeader from '@/components/owner/OwnerTopHeader'
import VetLayout from '@/components/shared/VetLayout'
import ClinicBranding from '@/components/shared/ClinicBranding'
import { isVoiceAssistantEnabled } from '@/lib/voice/policy'

import { OwnerDataProvider } from '@/components/owner/providers/OwnerDataContext'

export const metadata: Metadata = {
  title: {
    default: 'Directorio · VetPlatform',
    template: '%s · Directorio · VetPlatform',
  },
  description: 'Explora y conecta con veterinarios certificados en VetPlatform. Consulta especialidades, disponibilidad presencial o videoconsultas y agenda atención para tu mascota.',
  alternates: {
    canonical: '/directorio',
  },
  openGraph: {
    title: 'Directorio de Veterinarios · VetPlatform',
    description: 'Encuentra veterinarios certificados en VetPlatform. Agenda citas presenciales o videollamadas con especialistas en salud animal.',
    url: 'https://example.com/directorio',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Directorio de Veterinarios · VetPlatform',
      },
    ],
  },
}

export default async function DirectoryLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  // Backfill profile if the auth trigger didn't fire for this user
  await ensureProfile(user)

  const admin = createAdminClient()
  
  // Fetch profile to check role
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role, full_name, avatar_url, is_tester')
    .eq('user_id', user.id)
    .single()

  if (!profile) redirect('/auth/login')

  const role = profile.role ?? ''
  
  // Veterinarian Layout check - if accessing as a veterinarian, wrap in standard VetLayout
  if (role === 'veterinarian') {
    const { count: pendingCount } = await admin
      .from('appointments')
      .select('id', { count: 'exact', head: true })
      .eq('vet_id', profile.id)
      .eq('status', 'pending')

    return (
      <ClinicBranding>
        <VetLayout
          userName={profile.full_name ?? ''}
          avatarUrl={profile.avatar_url}
          role={profile.role}
          pendingAppointments={pendingCount ?? 0}
          vetId={profile.id}
          isTester={profile.is_tester ?? false}
        >
          <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 16px 48px' }}>
            {children}
          </div>
        </VetLayout>
      </ClinicBranding>
    )
  }

  // Back link target depends on the user's role.
  const backHref =
    role === 'superadmin' ? '/admin' :
    '/owner/dashboard'

  // Fetch role-specific layout data
  let ownerLayoutData = null

  if (role === 'pet_owner') {
    const [petsRes, unreadRes] = await Promise.all([
      admin.from('pets').select('id, name, species, photo_url, assigned_vet_id').eq('owner_id', profile.id).eq('is_active', true).order('created_at'),
      admin.from('conversation_messages')
        .select('id, conversations!inner(owner_id)', { count: 'exact', head: true })
        .eq('read_by_recipient', false)
        .neq('sender_profile_id', profile.id)
        .eq('conversations.owner_id', profile.id)
    ])

    let ownerPets: PetOption[] = []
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

    const unreadCount = unreadRes.count ?? 0

    ownerLayoutData = { ownerPets, unreadCount }
  }

  // The base directory layout structure
  const innerContent = (
    <div 
      className={role === 'pet_owner' ? 'owner-theme' : ['veterinarian'].includes(role) ? 'vet-theme' : ''}
      style={{ minHeight: '100svh', background: 'var(--vp-bg)', fontFamily: 'var(--vp-font-body)' }}
    >
      {/* Top nav */}
      {role === 'pet_owner' && profile ? (
        <OwnerTopHeader profileId={profile.id} fullName={profile.full_name} avatarUrl={profile.avatar_url} isTester={profile.is_tester ?? false} />
      ) : (
        <header
          className="directory-header"
          style={{
            background: '#fff', borderBottom: '1px solid var(--vp-border)',
            position: 'sticky', top: 0, zIndex: 20,
          }}
        >
          <div
            style={{
              maxWidth: 960, margin: '0 auto',
              display: 'flex', alignItems: 'center', gap: 16,
              padding: '12px 16px',
            }}
          >
            <DirectoryBackButton defaultHref={backHref} />

            <span className="hidden sm:inline" style={{ color: 'var(--vp-border)', fontSize: 18, userSelect: 'none' }}>|</span>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
              <Users size={16} strokeWidth={2} style={{ color: 'var(--vp-coral)', flexShrink: 0 }} />
              <span style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
                Veterinarios
              </span>
            </div>
          </div>
        </header>
      )}

      <main style={{ maxWidth: 960, margin: '0 auto', padding: '24px 16px 48px' }}>
        {children}
      </main>

      <style>{`
        @media (max-width: 767px) {
          .vet-theme .directory-header {
            top: calc(56px + env(safe-area-inset-top)) !important;
          }
        }
      `}</style>
    </div>
  )

  if (ownerLayoutData) {
    return (
      <OwnerDataProvider
        initialPets={ownerLayoutData.ownerPets as any}
        initialProfile={{
          id: profile.id,
          full_name: profile.full_name,
          email: user.email ?? null,
          avatar_url: profile.avatar_url,
        }}
      >
        <main className="vp-own-page owner-main">{innerContent}</main>
        <OwnerBottomNav 
          initialPets={ownerLayoutData.ownerPets} 
          unreadCount={ownerLayoutData.unreadCount} 
        />
        <OwnerFloatingWidgets
          pets={ownerLayoutData.ownerPets}
          userEmail={user.email ?? ''}
          voiceEnabled={isVoiceAssistantEnabled(process.env.VOICE_ASSISTANT_ENABLED)}
        />
        <style>{`
          @media (max-width: 767px) {
            .vp-own-page { padding-bottom: calc(64px + env(safe-area-inset-bottom)); }
          }
          @media (min-width: 768px) {
            .vp-own-page.owner-main { margin-right: 220px; margin-left: 0; }
          }
        `}</style>
      </OwnerDataProvider>
    )
  }

  return innerContent
}


