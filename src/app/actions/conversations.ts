'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { formatDbError } from '@/lib/errors/db-error'

export interface MessageRow {
  id: string
  sender_profile_id: string
  sender_role: string
  body: string
  attachment_path: string | null
  read_by_recipient: boolean
  created_at: string
  profiles: { full_name: string } | null
}

async function verifyConversationAccess(admin: any, userId: string, conversationId: string) {
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role')
    .eq('user_id', userId)
    .maybeSingle()

  if (!profile) return { authorized: false, error: 'Perfil no encontrado' }

  if (profile.role === 'superadmin') {
    return { authorized: true, profile }
  }

  const { data: conversation } = await admin
    .from('conversations')
    .select('owner_id, vet_id')
    .eq('id', conversationId)
    .maybeSingle()

  if (!conversation) return { authorized: false, error: 'Conversación no encontrada' }

  const isParticipant = conversation.owner_id === profile.id || conversation.vet_id === profile.id
  if (!isParticipant) {
    return { authorized: false, error: 'Acceso denegado a esta conversación' }
  }

  return { authorized: true, profile }
}

export async function getConversationMessageAction(messageId: string): Promise<{
  success: boolean
  message?: MessageRow
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const { data, error } = await admin
      .from('conversation_messages')
      .select('id, conversation_id, sender_profile_id, sender_role, body, attachment_path, read_by_recipient, created_at, profiles(full_name)')
      .eq('id', messageId)
      .maybeSingle()

    if (error) throw error
    if (!data) return { success: false, error: 'Mensaje no encontrado' }

    const access = await verifyConversationAccess(admin, user.id, data.conversation_id)
    if (!access.authorized) {
      return { success: false, error: access.error || 'Acceso denegado al mensaje' }
    }

    delete (data as Record<string, unknown>).conversation_id
    return { success: true, message: data as unknown as MessageRow }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al obtener mensaje')
    return { success: false, error: msg }
  }
}

export async function getConversationMessagesAction(conversationId: string, limit = 100): Promise<{
  success: boolean
  messages?: MessageRow[]
  error?: string
}> {
  try {
    const parsedLimit = typeof limit === 'number' ? limit : parseInt(String(limit), 10)
    const safeLimit = isNaN(parsedLimit) ? 100 : Math.max(1, Math.min(100, parsedLimit))

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const admin = createAdminClient()
    const access = await verifyConversationAccess(admin, user.id, conversationId)
    if (!access.authorized) {
      return { success: false, error: access.error || 'Acceso denegado a la conversación' }
    }

    const { data, error } = await admin
      .from('conversation_messages')
      .select('id, sender_profile_id, sender_role, body, attachment_path, read_by_recipient, created_at, profiles(full_name)')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(safeLimit)

    if (error) throw error

    return { success: true, messages: (data ?? []) as unknown as MessageRow[] }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al cargar mensajes')
    return { success: false, error: msg }
  }
}

export async function getPetDocumentSignedUrlAction(path: string): Promise<{
  success: boolean
  signedUrl?: string
  fallbackUrl?: string
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const cleanPath = path.replace(/^(pet-documents\/|\/)+/, '')
    const admin = createAdminClient()

    const { data: publicData } = admin.storage
      .from('pet-documents')
      .getPublicUrl(cleanPath)

    const fallbackUrl = publicData?.publicUrl || undefined

    const { data: signedData, error: signedErr } = await admin.storage
      .from('pet-documents')
      .createSignedUrl(cleanPath, 3600 * 24)

    if (signedErr && !fallbackUrl) {
      return { success: false, error: formatDbError(signedErr, 'Error al generar URL firmada') }
    }

    return {
      success: true,
      signedUrl: signedData?.signedUrl || fallbackUrl,
      fallbackUrl,
    }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al obtener URL del documento')
    return { success: false, error: msg }
  }
}

