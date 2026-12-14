import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { filterSafePetIdsForOwnershipSync } from '@/lib/informes/invite-accept-filter'
import { timingSafeEqual } from 'crypto'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'

function safeComparePin(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export async function POST(req: NextRequest) {
  try {
    const { token, pin } = await req.json().catch(() => ({}))
    if (!token) return NextResponse.json({ error: 'Token requerido' }, { status: 400 })

    // ── Escudo Perimetral: Rate Limiting (Fail-Open) ──────────────────────
    const ip = getClientIp(req)
      ?? req.headers.get('x-real-ip')
      ?? '127.0.0.1'
    const rl = await checkRateLimit({
      ip,
      email: token ? `link_invite:${token}` : `link_invite:${ip}`,
      maxRequests: 5,
      windowSeconds: 900,
    })
    if (rl.blocked) {
      return NextResponse.json(
        { error: 'Demasiados intentos. Por favor espera unos minutos e intenta de nuevo.' },
        { status: 429 }
      )
    }
    // ─────────────────────────────────────────────────────────────────────

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: inv } = await admin
      .from('invitations')
      .select('*')
      .eq('token', token)
      .is('used_at', null)
      .gt('expires_at', new Date().toISOString())
      .single()

    if (!inv) return NextResponse.json({ error: 'Invitación inválida o expirada' }, { status: 404 })

    // Validación obligatoria de PIN de seguridad si la invitación fue protegida con PIN
    if (inv.pin_code) {
      const pinStr = pin !== undefined && pin !== null ? String(pin).trim() : ''
      if (!pinStr || !safeComparePin(pinStr, String(inv.pin_code).trim())) {
        return NextResponse.json({ error: 'PIN de seguridad inválido o faltante' }, { status: 401 })
      }
    }

    if (user.email?.toLowerCase() !== inv.email?.toLowerCase()) {
      return NextResponse.json({ error: 'Esta invitación es para otro correo electrónico' }, { status: 403 })
    }

    const { data: profile } = await admin
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 })

    // ATOMIC CLAIM: Marcar la invitación como usada ANTES de procesar los side-effects.
    // Esto previene race conditions y estados inconsistentes (SEC-158) donde múltiples requests
    // ejecutan mutaciones simultáneamente antes de que se marque como usada.
    const { data: claimedInv, error: claimError } = await admin.from('invitations')
      .update({ used_at: new Date().toISOString() })
      .eq('id', inv.id)
      .is('used_at', null)
      .select()
      .single()

    // Si claimError existe, solucionamos SEC-155 devolviendo error explícito en lugar de silenciarlo.
    if (claimError || !claimedInv) {
      console.error('[link-invite] Error al marcar invitación como usada o ya fue procesada:', claimError?.message)
      return NextResponse.json({ error: 'La invitación ya fue utilizada o procesada concurrentemente' }, { status: 409 })
    }

    if (inv.role === 'pet_owner') {
      const petIds: string[] = []
      if (inv.pet_id) petIds.push(inv.pet_id)
      if (Array.isArray(inv.pet_ids) && inv.pet_ids.length > 0) {
        for (const pet_id of inv.pet_ids as string[]) {
          if (!petIds.includes(pet_id)) {
            petIds.push(pet_id)
          }
        }
      }

      const promises: Array<Promise<unknown>> = []

      if (inv.vet_id) {
        promises.push(
          (async () => {
            const { error } = await admin.from('profiles')
              .update({ primary_vet_id: inv.vet_id })
              .eq('id', profile.id)
            if (error) throw new Error(`[link-invite] Error al actualizar primary_vet_id: ${error.message}`)
          })()
        )
      }

      if (petIds.length > 0) {
        // 1. Sincronizar propiedad de la mascota — SOLO si sigue siendo segura:
        // sin dueño (bootstrap) o ya es dueño de este mismo perfil (re-aceptación
        // idempotente). Defensa en profundidad contra un TOCTOU: una mascota que
        // era huérfana cuando se creó la invitación, pero ganó otro dueño antes
        // de que esta se aceptara.
        const { data: existingPets } = await admin
          .from('pets')
          .select('id, owner_id')
          .in('id', petIds)

        const safePetIds = filterSafePetIdsForOwnershipSync(existingPets ?? [], profile.id)

        const skippedPetIds = petIds.filter(id => !safePetIds.includes(id))
        if (skippedPetIds.length > 0) {
          console.warn(
            `[link-invite] Se omitió la reasignación de ${skippedPetIds.length} mascota(s) porque ya tienen otro tutor:`,
            skippedPetIds
          )
        }

        if (safePetIds.length > 0) {
          promises.push(
            (async () => {
              const { error } = await admin.from('pets')
                .update({ owner_id: profile.id, assigned_vet_id: inv.vet_id || null })
                .in('id', safePetIds)
              if (error) throw new Error(`[link-invite] Error al actualizar owner_id en pets: ${error.message}`)
            })()
          )
        }

        // 2. Otorgar pet_access al veterinario invitante si aplica
        if (inv.vet_id) {
          const { data: vetProfile } = await admin.from('profiles').select('user_id').eq('id', inv.vet_id).single()
          if (vetProfile?.user_id) {
            const accessRows = petIds.map(pet_id => ({
              pet_id,
              vet_id:            vetProfile.user_id,
              is_active:         true,
              permissions_level: 'write'
            }))
            promises.push(
              (async () => {
                const { error } = await admin.from('pet_access').upsert(accessRows, { onConflict: 'pet_id,vet_id' })
                if (error) throw new Error(`[link-invite] Error al actualizar pet_access: ${error.message}`)
              })()
            )
          }
        }
      }

      if (promises.length > 0) {
        await Promise.all(promises)
      }
    }

    return NextResponse.json({ success: true, role: inv.role })
  } catch (error: any) {
    console.error('[link-invite] Unhandled exception en POST route:', error)
    return NextResponse.json(
      { error: 'Ocurrió un error interno al procesar la solicitud' },
      { status: 500 }
    )
  }
}
