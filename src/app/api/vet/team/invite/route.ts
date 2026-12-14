import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function POST() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const admin = createAdminClient()

    // Get current vet profile ID
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian'].includes(profile.role ?? '')) {
      return NextResponse.json({ error: 'Solo veterinarios pueden emitir invitaciones' }, { status: 403 })
    }

    // Generate random UUID token
    const token = crypto.randomUUID()

    // Insert invitation into DB
    const { error: insertError } = await admin
      .from('vet_invitations')
      .insert({
        inviter_id: profile.id,
        token: token,
        status: 'pending'
      })

    if (insertError) {
      return NextResponse.json({ error: insertError.message }, { status: 400 })
    }

    // Construct the invitation link
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'
    const inviteLink = `${appUrl}/join/${token}`

    return NextResponse.json({ success: true, url: inviteLink })
  } catch (err) {
    console.error('Error in /api/vet/team/invite:', err)
    return NextResponse.json({ error: 'Error interno de servidor' }, { status: 500 })
  }
}
