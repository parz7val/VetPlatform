import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    // Redirect to login if user is not authenticated, saving the join path in `next`
    if (!user) {
      const loginUrl = new URL('/auth/login', req.url)
      loginUrl.searchParams.set('next', `/join/${token}`)
      return NextResponse.redirect(loginUrl)
    }

    const admin = createAdminClient()

    // Retrieve invitation details
    const { data: invite, error: inviteError } = await admin
      .from('vet_invitations')
      .select('*')
      .eq('token', token)
      .single()

    if (inviteError || !invite) {
      return NextResponse.redirect(new URL('/vet/dashboard?error=invalid_invitation', req.url))
    }

    if (invite.status === 'accepted') {
      return NextResponse.redirect(new URL('/vet/equipo?error=already_accepted', req.url))
    }

    if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
      return NextResponse.redirect(new URL('/vet/dashboard?error=invitation_expired', req.url))
    }

    if (invite.invitee_email && invite.invitee_email.toLowerCase() !== user.email?.toLowerCase()) {
      return NextResponse.redirect(new URL('/vet/dashboard?error=invalid_recipient', req.url))
    }

    // Get invitee's profile
    const { data: memberProfile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!memberProfile || !['veterinarian'].includes(memberProfile.role ?? '')) {
      return NextResponse.redirect(new URL('/vet/dashboard?error=not_a_veterinarian', req.url))
    }

    // Prevent veterinarians from accepting their own team invitation
    if (invite.inviter_id === memberProfile.id) {
      return NextResponse.redirect(new URL('/vet/equipo?error=cannot_invite_self', req.url))
    }

    // Check if the relationship already exists to avoid unique constraint violations
    const { data: existingRelation } = await admin
      .from('vet_team_member')
      .select('id')
      .eq('owner_vet_id', invite.inviter_id)
      .eq('member_vet_id', memberProfile.id)
      .maybeSingle()

    if (!existingRelation) {
      // Create relationship in vet_team_member
      const { error: insertError } = await admin
        .from('vet_team_member')
        .insert({
          owner_vet_id: invite.inviter_id,
          member_vet_id: memberProfile.id
        })

      if (insertError) {
        console.error('Error creating team association:', insertError)
        return NextResponse.redirect(new URL('/vet/equipo?error=failed_joining_team', req.url))
      }
    }

    // Update invitation status to accepted
    await admin
      .from('vet_invitations')
      .update({ status: 'accepted' })
      .eq('id', invite.id)

    return NextResponse.redirect(new URL('/vet/equipo?joined=true', req.url))
  } catch (err) {
    console.error('Teammate join handler error:', err)
    return NextResponse.redirect(new URL('/vet/dashboard?error=server_error', req.url))
  }
}
