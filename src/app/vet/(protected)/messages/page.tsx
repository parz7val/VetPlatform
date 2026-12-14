import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import VetMessengerLayout from '@/components/vet/messenger/VetMessengerLayout'

export const metadata = { title: 'Mensajes' }
export const dynamic = 'force-dynamic'

export default async function VetMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>
}) {
  const { id: selectedId } = await searchParams

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id, role, full_name, avatar_url').eq('user_id', user.id).single()
  if (!profile) redirect('/auth/login')
  if (!['veterinarian'].includes(profile.role)) redirect('/vet/dashboard')

  const { data: rows } = await admin.from('conversations')
    .select(`
      id, subject, status, last_message_at, pet_id, owner_id, vet_id,
      pets(name),
      owner:profiles!conversations_owner_id_fkey(id, full_name, avatar_url, role, gender),
      vet:profiles!conversations_vet_id_fkey(id, full_name, avatar_url, role, gender)
    `)
    .or(`vet_id.eq.${profile.id},owner_id.eq.${profile.id}`)
    .order('last_message_at', { ascending: false })
    .limit(60)

  type ConvRow = {
    id: string; subject: string; status: string; last_message_at: string
    pet_id: string | null; owner_id: string; vet_id: string
    pets: { name: string } | null
    owner: { id: string; full_name: string; avatar_url: string | null; role: string; gender?: string | null } | null
    vet: { id: string; full_name: string; avatar_url: string | null; role: string; gender?: string | null } | null
  }

  const conversations = (rows ?? []) as unknown as ConvRow[]

  // Batch-fetch last message + unread count
  type MsgRow = { conversation_id: string; body: string; created_at: string; sender_profile_id: string; read_by_recipient: boolean }
  const lastByConvId = new Map<string, MsgRow>()
  const unreadByConvId = new Map<string, number>()

  if (conversations.length > 0) {
    const ids = conversations.map(c => c.id)
    const { data: recent } = await admin.from('conversation_messages')
      .select('conversation_id, body, created_at, sender_profile_id, read_by_recipient')
      .in('conversation_id', ids)
      .order('created_at', { ascending: false })
      .limit(500)

    for (const m of (recent ?? []) as MsgRow[]) {
      if (!lastByConvId.has(m.conversation_id)) lastByConvId.set(m.conversation_id, m)
      if (!m.read_by_recipient && m.sender_profile_id !== profile.id) {
        unreadByConvId.set(m.conversation_id, (unreadByConvId.get(m.conversation_id) ?? 0) + 1)
      }
    }
  }

  // Serialize to plain objects for client component
  const convList = conversations.map(c => {
    const otherProfile = c.owner_id === profile.id ? c.vet : c.owner
    const lm = lastByConvId.get(c.id)
    return {
      id: c.id,
      subject: c.subject,
      status: c.status,
      last_message_at: c.last_message_at,
      otherName: otherProfile?.full_name ?? 'Colega',
      otherAvatar: otherProfile?.avatar_url ?? null,
      otherId: otherProfile?.id ?? null,
      otherRole: otherProfile?.role ?? null,
      otherGender: otherProfile?.gender ?? null,
      petName: c.pets?.name ?? null,
      unread: unreadByConvId.get(c.id) ?? 0,
      lastMessage: lm ? {
        body: lm.body,
        created_at: lm.created_at,
        isMine: lm.sender_profile_id === profile.id,
      } : null,
    }
  })

  return (
    <VetMessengerLayout
      myProfileId={profile.id}
      myName={profile.full_name}
      myAvatar={(profile as any).avatar_url ?? null}
      conversations={convList}
      initialSelectedId={selectedId}
    />
  )
}
