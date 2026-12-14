import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { resend } from '@/lib/email'

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autenticado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian', 'superadmin'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { id } = await params
    const { data: careRequest, error: careReqErr } = await admin
      .from('care_requests')
      .select('id, requester_id, status, preferred_vet_id')
      .eq('id', id)
      .single()

    if (careReqErr && careReqErr.code !== 'PGRST116') {
      console.error('[care-requests/PATCH] Error fetching care request:', careReqErr)
    }

    if (!careRequest) return NextResponse.json({ error: 'Solicitud no encontrada' }, { status: 404 })

    // Verify ownership: must be the preferred vet or superadmin
    if (careRequest.preferred_vet_id !== profile.id && profile.role !== 'superadmin') {
      return NextResponse.json({ error: 'No autorizado para procesar esta solicitud' }, { status: 403 })
    }

    if (careRequest.status !== 'pending') {
      return NextResponse.json({ error: 'La solicitud ya fue procesada' }, { status: 409 })
    }

    const body = await req.json().catch(() => ({})) as { action?: string; reason?: string }
    const { action, reason } = body

    if (action === 'accept') {
      if (!careRequest.preferred_vet_id && profile.role === 'superadmin') {
        return NextResponse.json({ error: 'La solicitud debe tener un veterinario asignado para ser aceptada' }, { status: 400 })
      }

      let targetVetProfileId = profile.id
      let targetVetUserId = user.id
      let vetFullName = profile.full_name

      if (careRequest.preferred_vet_id && careRequest.preferred_vet_id !== profile.id) {
        const { data: vetProfile, error: vetErr } = await admin
          .from('profiles')
          .select('id, user_id, full_name')
          .eq('id', careRequest.preferred_vet_id)
          .single()

        if (vetErr || !vetProfile) {
          if (vetErr) console.error('[care-requests/PATCH] Error fetching preferred vet profile:', vetErr)
          return NextResponse.json({ error: 'Veterinario preferido no encontrado' }, { status: 404 })
        }
        
        targetVetProfileId = vetProfile.id
        targetVetUserId = vetProfile.user_id
        vetFullName = vetProfile.full_name
      }

      // Resolve the requester's profile
      const { data: requester, error: requesterErr } = await admin
        .from('profiles')
        .select('id, user_id, full_name, email')
        .eq('id', careRequest.requester_id)
        .single()

      if (requesterErr || !requester) {
        if (requesterErr) console.error('[care-requests/PATCH] Error fetching requester:', requesterErr)
        return NextResponse.json({ error: 'Solicitante no encontrado' }, { status: 404 })
      }

      // Fetch requester's existing pets
      const { data: ownerPets, error: petsErr } = await admin
        .from('pets')
        .select('id')
        .eq('owner_id', careRequest.requester_id)
        .eq('is_active', true)

      if (petsErr) {
        console.error('[care-requests/PATCH] Error fetching owner pets:', petsErr)
      }

      // Update care request status FIRST (atomic check)
      const { data: updatedReq, error: updErr } = await admin
        .from('care_requests')
        .update({ status: 'accepted', responded_at: new Date().toISOString() })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id')
        .maybeSingle()

      if (updErr || !updatedReq) {
        if (updErr) console.error('[care-requests/PATCH] Error updating care request to accepted:', updErr)
        return NextResponse.json({ error: 'La solicitud ya fue procesada o hubo un error de concurrencia' }, { status: 409 })
      }

      // Parallel actions: update owner's primary vet + grant vet pet_access
      const promises: Array<Promise<unknown>> = [
        (async () => {
          const { error: profileErr } = await admin.from('profiles')
            .update({ primary_vet_id: targetVetProfileId })
            .eq('id', careRequest.requester_id)
          
          if (profileErr) console.error('[care-requests/PATCH] Error updating primary_vet_id:', profileErr)
        })()
      ]

      if (ownerPets && ownerPets.length > 0) {
        // Grant pet_access in the new table (vet_id references user.id which is profiles.user_id)
        const accessRows = ownerPets.map(pet => ({
          pet_id:            pet.id,
          vet_id:            targetVetUserId,
          is_active:         true,
          permissions_level: 'write'
        }))

        promises.push(
          (async () => {
            const { error: accessErr } = await admin.from('pet_access')
              .upsert(accessRows, { onConflict: 'pet_id,vet_id' })
            
            if (accessErr) console.error('[care-requests/PATCH] Error upserting pet_access:', accessErr)
          })()
        )
      }

      await Promise.all(promises)

      // Notify owner by email
      if (process.env.RESEND_API_KEY) {
        try {
          const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
          const FROM   = process.env.EMAIL_FROM ?? 'VetPlatform <noreply@example.com>'

          if (requester.email) {
            await resend().emails.send({
              from: FROM,
              to:   requester.email,
              subject: `¡Solicitud aceptada! ${vetFullName} es ahora tu veterinario`,
              html: `<div style="font-family:Arial,sans-serif;max-width:500px;margin:0 auto">
                <div style="background:#3ba99c;padding:20px 28px;border-radius:12px 12px 0 0">
                  <h2 style="color:#fff;margin:0">🐾 VetPlatform</h2>
                </div>
                <div style="background:#fff;padding:28px;border:1px solid #ebebeb;border-top:none;border-radius:0 0 12px 12px">
                  <p>Hola <strong>${requester.full_name}</strong>,</p>
                  <p>El veterinario <strong>${vetFullName}</strong> ha aceptado tu solicitud de atención. Ya puedes ver las recetas, consejos y agendar citas.</p>
                  <a href="${appUrl}/owner/dashboard" style="background:#3ba99c;color:#fff;padding:10px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;margin-top:8px">
                    Ver mi cuenta
                  </a>
                </div>
              </div>`,
            })
          }
        } catch (err) {
          console.error('[care-request/accept] Failed to send email:', err)
        }
      }

      return NextResponse.json({ success: true })
    }

    if (action === 'reject') {
      const retryAfter = new Date(Date.now() + 60 * 60 * 1000).toISOString()
      const { data, error } = await admin
        .from('care_requests')
        .update({
          status: 'rejected',
          rejection_note: reason?.trim() || null,
          responded_at: new Date().toISOString(),
          retry_after: retryAfter,
        })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id').maybeSingle()

      if (error || !data) {
        if (error) console.error('[care-requests/PATCH] Error al rechazar:', error)
        return NextResponse.json({ error: 'Error al rechazar o ya procesada' }, { status: 409 })
      }
      return NextResponse.json({ success: true })
    }

    if (action === 'block') {
      const { data, error: updateErr } = await admin
        .from('care_requests')
        .update({
          status: 'blocked',
          rejection_note: reason?.trim() || null,
          responded_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id').maybeSingle()

      if (updateErr || !data) {
        if (updateErr) console.error('[care-requests/PATCH] Error al bloquear:', updateErr)
        return NextResponse.json({ error: 'Error al bloquear o ya procesada' }, { status: 409 })
      }
      return NextResponse.json({ success: true })
    }

    return NextResponse.json({ error: 'Acción no válida. Usa: accept, reject o block' }, { status: 400 })
  } catch (err: any) {
    console.error('[care-requests/PATCH] Unhandled error:', err)
    return NextResponse.json(
      { error: err?.message ?? 'Error interno del servidor' },
      { status: 500 }
    )
  }
}
