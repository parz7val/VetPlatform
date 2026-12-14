/**
 * Team Business Logic Service
 *
 * Patrón Controller-Service: toda la lógica del equipo veterinario reside aquí.
 * Los Server Actions en src/app/actions/team.ts son thin controllers.
 *
 * Principios:
 *  - RLS: se usa createClient() (cliente con RLS) en lugar de adminClient.
 *  - Anti-SQL Injection (BUG-017): los UUID son validados por Zod antes de usarse en queries.
 *  - Idempotencia: connectVeterinarianAction verifica vínculos existentes antes de insertar.
 *  - Inicio de chat B2B (BUG-019): se usa chat_type='b2b' para distinguir del chat tutor-vet.
 */
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'

// ─────────────────────────────────────────────────────────────────
// Schemas Zod
// ─────────────────────────────────────────────────────────────────

const searchSchema = z.string().trim().max(100)
const vetIdSchema  = z.string().uuid('ID de veterinario inválido')

// ─────────────────────────────────────────────────────────────────
// Private Auth Helper (RLS-based)
// ─────────────────────────────────────────────────────────────────

async function authenticateUser() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('No autorizado. Sesión expirada.')
  return { userId: user.id, supabase }
}

// ─────────────────────────────────────────────────────────────────
// Service: searchVeterinarians
// ─────────────────────────────────────────────────────────────────

/**
 * Busca veterinarios por nombre (ilike) y enriquece el resultado con el flag
 * `isColleague` basado en la tabla vet_team_member.
 */
export async function searchVeterinarians(rawQueryStr: unknown) {
  try {
    const { userId, supabase } = await authenticateUser()
    const parsed = searchSchema.safeParse(rawQueryStr)
    if (!parsed.success) return { success: false, error: 'Búsqueda inválida' }
    const queryStr = parsed.data

    const { data: currentProfile } = await supabase
      .from('profiles').select('id').eq('user_id', userId).single()

    if (!currentProfile) return { success: false, error: 'Perfil no encontrado' }

    const { data: vets, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, avatar_url, role, gender')
      .in('role', ['veterinarian'])
      .neq('id', currentProfile.id)
      .ilike('full_name', `%${queryStr}%`)
      .limit(10)

    if (error) throw error
    if (!vets || vets.length === 0) return { success: true, data: [] }

    const { data: connections } = await supabase
      .from('vet_team_member')
      .select('owner_vet_id, member_vet_id')
      .or(`owner_vet_id.eq.${currentProfile.id},member_vet_id.eq.${currentProfile.id}`)

    const connectionSet = new Set<string>()
    if (connections) {
      for (const conn of connections) {
        connectionSet.add(conn.owner_vet_id)
        connectionSet.add(conn.member_vet_id)
      }
    }

    const data = vets.map(v => ({
      id:          v.id,
      full_name:   v.full_name,
      email:       v.email,
      avatar_url:  v.avatar_url,
      role:        v.role,
      specialty:   null,
      gender:      v.gender,
      isColleague: connectionSet.has(v.id)
    }))

    return { success: true, data }
  } catch (err: any) {
    console.error('[searchVeterinarians] Error:', err)
    return { success: false, error: err.message || 'Error al buscar veterinarios' }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: connectVeterinarian
// ─────────────────────────────────────────────────────────────────

/**
 * Vincula dos veterinarios como colegas en vet_team_member.
 * Idempotente: si ya están vinculados, retorna éxito sin duplicar.
 */
export async function connectVeterinarian(rawTargetVetId: unknown) {
  try {
    const { userId, supabase } = await authenticateUser()
    const parsed = vetIdSchema.safeParse(rawTargetVetId)
    if (!parsed.success) return { success: false, error: 'ID de veterinario inválido' }
    const targetVetId = parsed.data

    const { data: currentProfile } = await supabase
      .from('profiles').select('id').eq('user_id', userId).single()

    if (!currentProfile) return { success: false, error: 'Perfil no encontrado' }

    const { data: existing } = await supabase
      .from('vet_team_member')
      .select('id')
      .or(`and(owner_vet_id.eq.${currentProfile.id},member_vet_id.eq.${targetVetId}),and(owner_vet_id.eq.${targetVetId},member_vet_id.eq.${currentProfile.id})`)
      .maybeSingle()

    if (existing) return { success: true, message: 'Ya están vinculados' }

    const { error } = await supabase
      .from('vet_team_member')
      .insert({ owner_vet_id: currentProfile.id, member_vet_id: targetVetId })

    if (error) throw error

    return { success: true }
  } catch (err: any) {
    console.error('[connectVeterinarian] Error:', err)
    return { success: false, error: err.message || 'Error al enviar solicitud' }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: startColleagueChat
// ─────────────────────────────────────────────────────────────────

/**
 * Inicia o recupera una conversación B2B entre dos veterinarios.
 * BUG-019: usa chat_type='b2b' para distinguir de chats tutor-vet.
 */
export async function startColleagueChat(rawTargetVetId: unknown) {
  try {
    const { userId, supabase } = await authenticateUser()
    const parsed = vetIdSchema.safeParse(rawTargetVetId)
    if (!parsed.success) return { success: false, error: 'ID de veterinario inválido' }
    const targetVetId = parsed.data

    const { data: currentProfile } = await supabase
      .from('profiles').select('id, full_name').eq('user_id', userId).single()

    if (!currentProfile) return { success: false, error: 'Perfil no encontrado' }

    const { data: existing } = await supabase
      .from('conversations')
      .select('id')
      .eq('chat_type', 'b2b')
      .or(`and(owner_id.eq.${currentProfile.id},vet_id.eq.${targetVetId}),and(owner_id.eq.${targetVetId},vet_id.eq.${currentProfile.id})`)
      .maybeSingle()

    if (existing) return { success: true, conversationId: existing.id }

    const { data: newConv, error: convErr } = await supabase
      .from('conversations')
      .insert({
        owner_id:  currentProfile.id,
        vet_id:    targetVetId,
        subject:   'Contacto Profesional',
        status:    'open',
        chat_type: 'b2b'
      })
      .select('id').single()

    if (convErr) throw convErr

    await supabase.from('conversation_messages').insert({
      conversation_id:   newConv.id,
      sender_profile_id: currentProfile.id,
      sender_role:       'veterinarian',
      body:              'Hola, me gustaría conectar contigo en la plataforma.'
    })

    return { success: true, conversationId: newConv.id }
  } catch (err: any) {
    console.error('[startColleagueChat] Error:', err)
    return { success: false, error: err.message || 'Error al iniciar conversación' }
  }
}
