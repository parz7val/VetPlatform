import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import TeamClientPage from '@/components/vet/team/TeamClientPage'

export const metadata = { title: 'Mi Equipo' }

export default async function TeamPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  // Get current user's profile
  const { data: profile } = await admin
    .from('profiles')
    .select('id, user_id, full_name, email, avatar_url, role, specialty, gender')
    .eq('user_id', user.id)
    .single()

  if (!profile) redirect('/auth/login')
  if (!['veterinarian'].includes(profile.role ?? '')) {
    redirect('/unauthorized')
  }

  // Fetch team members where current user is the owner (inviter)
  const { data: invitedMembers } = await admin
    .from('vet_team_member')
    .select('id, created_at, member:profiles!vet_team_member_member_vet_id_fkey(id, full_name, email, avatar_url, role, gender, is_available)')
    .eq('owner_vet_id', profile.id)

  // Fetch team members where current user is the member (invitee)
  const { data: inviterMembers } = await admin
    .from('vet_team_member')
    .select('id, created_at, owner:profiles!vet_team_member_owner_vet_id_fkey(id, full_name, email, avatar_url, role, gender, is_available)')
    .eq('member_vet_id', profile.id)

  interface ColleagueProfile {
    id: string
    full_name: string
    email: string
    avatar_url: string | null
    role: string
    gender?: string | null
    specialty?: string | null
    is_available?: boolean
  }

  const colleagues: ColleagueProfile[] = []
  const seenIds = new Set<string>()

  // Deduplicate and collect colleagues
  if (invitedMembers) {
    for (const item of invitedMembers) {
      const p = item.member as unknown as ColleagueProfile | null
      if (p && !seenIds.has(p.id)) {
        seenIds.add(p.id)
        colleagues.push(p)
      }
    }
  }

  if (inviterMembers) {
    for (const item of inviterMembers) {
      const p = item.owner as unknown as ColleagueProfile | null
      if (p && !seenIds.has(p.id)) {
        seenIds.add(p.id)
        colleagues.push(p)
      }
    }
  }

  // Calculate unread messages per colleague
  const unreadCounts: Record<string, number> = {}
  
  if (colleagues.length > 0) {
    const { data: convs } = await admin
      .from('conversations')
      .select('id, owner_id, vet_id')
      .or(`vet_id.eq.${profile.id},owner_id.eq.${profile.id}`)

    const colleagueConvs = (convs || []).filter(c => 
      c.owner_id === profile.id ? seenIds.has(c.vet_id) : seenIds.has(c.owner_id)
    )

    const convIds = colleagueConvs.map(c => c.id)

    if (convIds.length > 0) {
      const { data: unreadMsgs } = await admin
        .from('conversation_messages')
        .select('conversation_id, sender_profile_id')
        .in('conversation_id', convIds)
        .eq('read_by_recipient', false)

      for (const msg of (unreadMsgs || [])) {
        if (msg.sender_profile_id !== profile.id && seenIds.has(msg.sender_profile_id)) {
          unreadCounts[msg.sender_profile_id] = (unreadCounts[msg.sender_profile_id] || 0) + 1
        }
      }
    }
  }

  return (
    <TeamClientPage 
      initialColleagues={colleagues} 
      currentUser={profile}
      unreadCounts={unreadCounts}
    />
  )
}
