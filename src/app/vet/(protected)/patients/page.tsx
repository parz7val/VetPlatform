import { createAdminClient } from '@/lib/supabase/admin'
import { getVetSessionData } from '@/lib/server-cache'
import { redirect } from 'next/navigation'
import PatientsClientPage from '@/components/vet/patients/PatientsClientPage'
import { getPaginatedPatients } from '@/services/vet/patients'

export const metadata = {
  title: 'Pacientes',
  description: 'Gestión del directorio clínico de pacientes y tutores.',
}

export type OwnerWithData = {
  id: string
  full_name: string | null
  email: string | null
  phone: string | null
  avatar_url: string | null
  created_at: string
  pets: {
    id: string
    name: string
    species: string
    breed: string | null
    photo_url: string | null
    birth_date: string | null
    assigned_vet_id: string | null
    is_active: boolean
  }[]
  lastVisit: string | null
  nextAppointment: { date: string; time: string } | null
  isAffiliated: boolean
  status?: 'active' | 'pending_invite' | 'pending_access'
  invitation_id?: string
  access_request_id?: string
  expires_at?: string
  token?: string
}

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>
}) {
  const { id } = await searchParams
  const { user, profile } = await getVetSessionData()
  if (!user || !profile) redirect('/auth/login')

  const admin = createAdminClient()
  const vetProfileId = profile.id

  // 1. Fetch active owners using domain service getPaginatedPatients
  const paginatedRes = await getPaginatedPatients(admin, {
    vetId: vetProfileId,
    page: 1,
    pageSize: 100,
  })

  const activeOwnersList: OwnerWithData[] = (paginatedRes.patients ?? []).map((p) => {
    return {
      id: p.id,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone,
      avatar_url: p.avatar_url,
      created_at: p.created_at,
      pets: (p.pets ?? []).map((pet) => ({
        id: pet.id,
        name: pet.name,
        species: pet.species,
        breed: pet.breed ?? null,
        photo_url: pet.photo_url ?? null,
        birth_date: pet.birth_date ?? null,
        assigned_vet_id: pet.assigned_vet_id ?? null,
        is_active: true,
      })),
      lastVisit: p.last_appointment_date,
      nextAppointment: p.next_appointment_date
        ? {
            date: p.next_appointment_date.split('T')[0],
            time: p.next_appointment_date.includes('T') ? p.next_appointment_date.split('T')[1].slice(0, 5) : '00:00'
          }
        : null,
      isAffiliated: (p.pets ?? []).some(pet => pet.assigned_vet_id === vetProfileId),
      status: 'active',
    }
  })

  // 2. Fetch pending access requests by this vet
  const { data: pendingRequests } = await admin
    .from('access_requests')
    .select(`
      id,
      tutor_id,
      status,
      created_at,
      profiles!tutor_id(id, full_name, email, phone, avatar_url)
    `)
    .eq('requester_id', vetProfileId)
    .eq('status', 'pending')

  const pendingRequestsList: OwnerWithData[] = (pendingRequests ?? []).map((r: any) => {
    return {
      id: r.profiles?.id ?? r.id,
      full_name: r.profiles?.full_name ?? 'Tutor solicitado',
      email: r.profiles?.email ?? null,
      phone: r.profiles?.phone ?? null,
      avatar_url: r.profiles?.avatar_url ?? null,
      created_at: r.created_at,
      pets: [],
      lastVisit: null,
      nextAppointment: null,
      isAffiliated: false,
      status: 'pending_access',
      access_request_id: r.id,
    }
  })

  // 3. Fetch pending invitations sent by this vet
  const { data: pendingInvitations } = await admin
    .from('invitations')
    .select(`
      id,
      email,
      role,
      token,
      expires_at,
      created_at,
      pet_id,
      pets(name, species)
    `)
    .eq('created_by', vetProfileId)
    .is('used_at', null)
    .gt('expires_at', new Date().toISOString())

  const pendingInvitationsList: OwnerWithData[] = (pendingInvitations ?? []).map((inv: any) => {
    return {
      id: inv.id,
      full_name: 'Invitación pendiente',
      email: inv.email,
      phone: null,
      avatar_url: null,
      created_at: inv.created_at,
      pets: inv.pets ? [{
        id: inv.pet_id,
        name: inv.pets.name,
        species: inv.pets.species,
        breed: null,
        photo_url: null,
        birth_date: null,
        assigned_vet_id: null,
        is_active: true
      }] : [],
      lastVisit: null,
      nextAppointment: null,
      isAffiliated: false,
      status: 'pending_invite',
      invitation_id: inv.id,
      expires_at: inv.expires_at,
      token: inv.token,
    }
  })

  // 4. Merge and sort
  const owners = [
    ...activeOwnersList,
    ...pendingRequestsList,
    ...pendingInvitationsList,
  ]

  owners.sort((a, b) => {
    if (a.status === 'active' && b.status !== 'active') return -1
    if (a.status !== 'active' && b.status === 'active') return 1

    if (a.status === 'active' && b.status === 'active') {
      return (a.full_name ?? '').localeCompare(b.full_name ?? '')
    }

    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  })

  return (
    <PatientsClientPage
      owners={owners}
      vetProfileId={vetProfileId}
      initialSelectedOwnerId={id}
    />
  )
}
