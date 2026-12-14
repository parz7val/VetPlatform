import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import BackLink from '@/components/shared/BackLink'
import OwnerConversationThread, { type ChatAppointmentInfo } from '@/components/owner/OwnerConversationThread'

export const dynamic = 'force-dynamic'

type MessageRow = {
  id: string
  sender_profile_id: string
  sender_role: string
  body: string
  attachment_path: string | null
  read_by_recipient: boolean
  created_at: string
  profiles: { full_name: string } | null
}

type ConversationDetail = {
  id: string
  subject: string
  status: string
  owner_id: string
  vet_id: string
  pet_id: string | null
  metadata: { appointment_type?: string; modality?: string; appointment_id?: string } | null
  pets: { id: string; name: string; species: string } | null
  profiles: { id: string; full_name: string; gender?: string | null; avatar_url?: string | null } | null
}

export default async function OwnerThreadPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id').eq('user_id', user.id).single()
  if (!profile) redirect('/auth/login')

  const { data: conversation } = await admin.from('conversations')
    .select(`
      id, subject, status, owner_id, vet_id, pet_id, metadata,
      pets(id, name, species),
      profiles!conversations_vet_id_fkey(id, full_name, gender, avatar_url)
    `)
    .eq('id', id)
    .eq('owner_id', profile.id)
    .single()

  if (!conversation) redirect('/owner/messages')

  const conv = conversation as unknown as ConversationDetail

  const [{ data: messages }, appointmentInfo] = await Promise.all([
    admin.from('conversation_messages')
      .select('id, sender_profile_id, sender_role, body, attachment_path, read_by_recipient, created_at, profiles(full_name)')
      .eq('conversation_id', id)
      .order('created_at', { ascending: true })
      .limit(100),
    fetchAppointmentInfo(admin, conv.metadata?.appointment_id, conv.pets?.name),
  ])

  // Mark unread messages from clinic as read
  const unreadIds = (messages ?? [])
    .filter(m => !m.read_by_recipient && m.sender_profile_id !== profile.id)
    .map(m => m.id)
  if (unreadIds.length > 0) {
    await admin.from('conversation_messages')
      .update({ read_by_recipient: true })
      .in('id', unreadIds)
  }

  const msgs = (messages ?? []) as unknown as MessageRow[]

  return (
    <div style={{ padding: 'max(20px, env(safe-area-inset-top)) 16px 24px', maxWidth: 720, margin: '0 auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
        <BackLink fallbackHref="/owner/messages" hideLabel
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            width: 32, height: 32, borderRadius: 10,
            color: 'var(--vp-muted)', textDecoration: 'none',
            background: 'var(--vp-surface)',
          }} />
        {conv.profiles?.avatar_url ? (
          <img
            src={conv.profiles.avatar_url}
            alt={conv.profiles.full_name ?? ''}
            style={{ width: 38, height: 38, borderRadius: 11, flexShrink: 0, objectFit: 'cover', border: '1px solid var(--vp-border)' }}
          />
        ) : (
          <div style={{
            width: 38, height: 38, borderRadius: 11, flexShrink: 0,
            background: 'linear-gradient(135deg, #6366f1, #818cf8)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            color: '#fff', fontWeight: 700, fontSize: 15,
          }}>
            {conv.profiles?.full_name?.[0]?.toUpperCase() ?? '?'}
          </div>
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {conv.profiles?.full_name ? `${conv.profiles.gender === 'female' ? 'Dra.' : conv.profiles.gender === 'male' ? 'Dr.' : 'Dr/a.'} ${conv.profiles.full_name}` : (conv.profiles?.gender === 'female' ? 'Veterinaria' : 'Veterinario')}
          </h1>
          <p style={{ margin: '1px 0 0', fontSize: 11.5, color: 'var(--vp-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {conv.status !== 'open' ? (
              <span style={{ fontWeight: 600, color: '#6b7280' }}>
                {conv.status === 'closed' ? 'Conversación cerrada' : 'Archivada'}
              </span>
            ) : (
              <span>Chat activo</span>
            )}
          </p>
        </div>
      </header>

      <OwnerConversationThread
        conversationId={id}
        initialMessages={msgs}
        myProfileId={profile.id}
        isClosed={conv.status !== 'open'}
        appointmentMeta={conv.metadata}
        appointmentInfo={appointmentInfo}
        vetId={conv.vet_id}
        petId={conv.pet_id}
        viewerRole="pet_owner"
      />
    </div>
  )
}

type AdminClient = ReturnType<typeof createAdminClient>

async function fetchAppointmentInfo(
  admin: AdminClient,
  appointmentId: string | undefined,
  petNameFallback: string | undefined,
): Promise<ChatAppointmentInfo | null> {
  if (!appointmentId) return null
  const { data } = await admin.from('appointments')
    .select('id, appointment_date, appointment_time, is_virtual, status, modality, pets(name)')
    .eq('id', appointmentId)
    .maybeSingle()
  if (!data) return null
  type Row = typeof data & { pets: { name: string } | null }
  const row = data as Row
  return {
    id:        row.id as string,
    date:      row.appointment_date as string,
    time:      row.appointment_time as string,
    isVirtual: Boolean(row.is_virtual) || row.modality === 'videollamada',
    modality:  (row.modality as string | null) ?? null,
    status:    (row.status as ChatAppointmentInfo['status']) ?? 'pending',
    petName:   row.pets?.name ?? petNameFallback ?? 'tu mascota',
  }
}
