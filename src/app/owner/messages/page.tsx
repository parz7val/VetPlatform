import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { MessageSquare, Plus } from 'lucide-react'
import { avatarGradient } from '@/lib/avatar'
import { fetchOwnerVetNetwork } from '@/services/owner/vetNetwork'
import { timeAgo } from '@/lib/utils/date'

export const metadata = { title: 'Mensajes' }

type ConversationRow = {
  id: string
  subject: string
  status: string
  last_message_at: string
  pet_id: string | null
  pets: { name: string; species: string } | null
  profiles: { id: string; full_name: string; gender?: string | null; avatar_url?: string | null } | null
}

type LastMessage = {
  conversation_id:   string
  body:              string
  created_at:        string
  sender_profile_id: string
  read_by_recipient: boolean
}

export default async function OwnerMessagesPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id, primary_vet_id').eq('user_id', user.id).single()
  if (!profile) redirect('/auth/login')

  const [network, rowsRes] = await Promise.all([
    fetchOwnerVetNetwork(profile.id, profile.primary_vet_id),
    admin.from('conversations')
      .select(`
        id, subject, status, last_message_at, pet_id,
        pets(name, species),
        profiles!conversations_vet_id_fkey(id, full_name, gender, avatar_url)
      `)
      .eq('owner_id', profile.id)
      .order('last_message_at', { ascending: false })
      .limit(40)
  ])

  const hasVet = network.length > 0
  const rows = rowsRes.data
  const rawConversations = (rows ?? []) as unknown as ConversationRow[]

  // Deduplicar conversaciones por veterinario (profiles.id) conservando la más reciente
  const seenVetKeys = new Set<string>()
  const conversations: ConversationRow[] = []
  for (const c of rawConversations) {
    const vetKey = c.profiles?.id ?? c.id
    if (!seenVetKeys.has(vetKey)) {
      seenVetKeys.add(vetKey)
      conversations.push(c)
    }
  }

  // Batch-fetch the last message + unread count per conversation
  const lastByConvId = new Map<string, LastMessage>()
  const unreadByConvId = new Map<string, number>()
  if (conversations.length > 0) {
    const ids = conversations.map(c => c.id)
    const { data: recent } = await admin.from('conversation_messages')
      .select('conversation_id, body, created_at, sender_profile_id, read_by_recipient')
      .in('conversation_id', ids)
      .order('created_at', { ascending: false })
      .limit(400)
    for (const m of (recent ?? []) as LastMessage[]) {
      if (!lastByConvId.has(m.conversation_id)) lastByConvId.set(m.conversation_id, m)
      if (!m.read_by_recipient && m.sender_profile_id !== profile.id) {
        unreadByConvId.set(m.conversation_id, (unreadByConvId.get(m.conversation_id) ?? 0) + 1)
      }
    }
  }

  const open     = conversations.filter(c => c.status === 'open')
  const archived = conversations.filter(c => c.status !== 'open')

  return (
    <div style={{ padding: 'max(20px, env(safe-area-inset-top)) 16px 24px', maxWidth: 720, margin: '0 auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
        <div>
          <h1 style={{ font: 'var(--vp-text-display)', margin: 0, color: 'var(--vp-ink)', fontSize: 24 }}>Mensajes</h1>
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '2px 0 0' }}>
            {open.length} {open.length === 1 ? 'conversación activa' : 'conversaciones activas'}
          </p>
        </div>
        {hasVet && (
          <Link href="/owner/messages/new"
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 5,
              padding: '7px 12px', borderRadius: 10,
              background: 'var(--vp-coral)', color: '#fff',
              textDecoration: 'none', fontSize: 12.5, fontWeight: 700,
            }}>
            <Plus size={13} strokeWidth={2.5} />
            Nuevo
          </Link>
        )}
      </header>

      {!hasVet ? (
        <EmptyNoClinic />
      ) : conversations.length === 0 ? (
        <EmptyNoConversations />
      ) : (
        <>
          <ConversationList items={open}     unread={unreadByConvId} last={lastByConvId} myProfileId={profile.id} />
          {archived.length > 0 && (
            <>
              <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--vp-muted)', textTransform: 'uppercase', letterSpacing: '.06em', margin: '24px 4px 8px' }}>
                Cerradas
              </p>
              <ConversationList items={archived} unread={unreadByConvId} last={lastByConvId} myProfileId={profile.id} dimmed />
            </>
          )}
        </>
      )}
    </div>
  )
}

function ConversationList({
  items, unread, last, myProfileId, dimmed = false,
}: {
  items:  ConversationRow[]
  unread: Map<string, number>
  last:   Map<string, LastMessage>
  myProfileId: string
  dimmed?: boolean
}) {
  return (
    <div style={{
      background: 'var(--vp-white)',
      border: '1px solid var(--vp-border)',
      borderRadius: 16, overflow: 'hidden',
      opacity: dimmed ? 0.85 : 1,
    }}>
      {items.map((conv, i) => {
        const lm        = last.get(conv.id)
        const unreadCt  = unread.get(conv.id) ?? 0
        const vet       = conv.profiles
        const vetName   = vet?.full_name ? `${vet.gender === 'female' ? 'Dra.' : vet.gender === 'male' ? 'Dr.' : 'Dr/a.'} ${vet.full_name}` : (vet?.gender === 'female' ? 'Veterinaria' : 'Veterinario')
        const initial   = vet?.full_name?.[0]?.toUpperCase() ?? '?'
        const isMine    = lm?.sender_profile_id === myProfileId
        const preview   = lm?.body
          ? (isMine ? `Tú: ${lm.body}` : lm.body).replace(/\s+/g, ' ').trim().slice(0, 90)
          : conv.subject

        return (
          <Link key={conv.id} href={`/owner/messages/${conv.id}`}
            style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '11px 14px', textDecoration: 'none',
              borderTop: i === 0 ? 'none' : '1px solid var(--vp-border)',
              transition: 'background .12s',
            }}>
            {vet?.avatar_url ? (
              <img 
                src={vet.avatar_url} 
                alt={vetName}
                style={{
                  width: 42, height: 42, borderRadius: 12, flexShrink: 0,
                  objectFit: 'cover',
                  border: '1px solid var(--vp-border)'
                }}
              />
            ) : (
              <div style={{
                width: 42, height: 42, borderRadius: 12, flexShrink: 0,
                background: avatarGradient(vetName),
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#fff', fontWeight: 700, fontSize: 16,
              }}>
                {initial}
              </div>
            )}

            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: unreadCt > 0 ? 700 : 600, color: 'var(--vp-ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1 }}>
                  {vetName}
                </p>
                <span style={{ fontSize: 10.5, color: 'var(--vp-muted)', flexShrink: 0, fontWeight: 500 }}>
                  {timeAgo(conv.last_message_at)}
                </span>
              </div>
              <p style={{
                margin: '1px 0 0', fontSize: 12, lineHeight: 1.35,
                color: unreadCt > 0 ? 'var(--vp-ink)' : 'var(--vp-muted)',
                fontWeight: unreadCt > 0 ? 600 : 400,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {preview}
              </p>
            </div>

            {unreadCt > 0 && (
              <span style={{
                minWidth: 18, height: 18, borderRadius: 9, padding: '0 5px',
                background: 'var(--vp-coral)', color: '#fff',
                fontSize: 10.5, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                flexShrink: 0,
              }}>
                {unreadCt > 9 ? '9+' : unreadCt}
              </span>
            )}
          </Link>
        )
      })}
    </div>
  )
}

function EmptyNoClinic() {
  return (
    <div style={{ textAlign: 'center', padding: '48px 20px' }}>
      <MessageSquare size={36} style={{ color: 'var(--vp-muted)', marginBottom: 10 }} strokeWidth={1.5} />
      <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
        Aún no puedes enviar mensajes
      </p>
      <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: '0 0 18px' }}>
        Para conversar con un veterinario primero debes solicitar atención a través del directorio
      </p>
      <Link href="/directorio" style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '10px 18px', borderRadius: 12,
        background: 'var(--vp-coral)', color: '#fff',
        textDecoration: 'none', fontSize: 13, fontWeight: 700,
      }}>
        Buscar veterinario →
      </Link>
    </div>
  )
}

function EmptyNoConversations() {
  return (
    <div style={{ textAlign: 'center', padding: '48px 20px' }}>
      <MessageSquare size={36} style={{ color: 'var(--vp-muted)', marginBottom: 10 }} strokeWidth={1.5} />
      <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 6px' }}>
        No tienes mensajes aún
      </p>
      <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: '0 0 18px' }}>
        Inicia una conversación con tu veterinario sobre tus mascotas
      </p>
      <Link href="/owner/messages/new" style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '10px 18px', borderRadius: 12,
        background: 'var(--vp-coral)', color: '#fff',
        textDecoration: 'none', fontSize: 13, fontWeight: 700,
      }}>
        <Plus size={13} strokeWidth={2.5} />
        Nuevo mensaje
      </Link>
    </div>
  )
}
