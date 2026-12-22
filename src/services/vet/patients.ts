import { SupabaseClient } from '@supabase/supabase-js'
import { PetSpecies } from '@/types'
import { isAppointmentPastOrFuture } from '@/lib/utils/time'

export interface GetPatientsParams {
  vetId: string;
  page: number;
  pageSize: number;
  speciesFilter?: PetSpecies;
  searchQuery?: string;
}

export interface AssociatedPet {
  id: string;
  name: string;
  species: string;
  breed: string | null;
  photo_url: string | null;
  birth_date: string | null;
  assigned_vet_id: string | null;
}

export interface PatientTutorRow {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  pets: AssociatedPet[];
  last_appointment_date: string | null; // Wall-Clock ISO (YYYY-MM-DDTHH:MM:SS)
  next_appointment_date: string | null; // Wall-Clock ISO (YYYY-MM-DDTHH:MM:SS)
}

export interface GetPatientsResponse {
  patients: PatientTutorRow[];
  count: number;
  error: string | null;
}

function normalizeSpecies(species: string): string {
  const s = species.toLowerCase().trim()
  if (['perro', 'perros', 'dog', 'dogs'].includes(s)) return 'dog'
  if (['gato', 'gatos', 'cat', 'cats'].includes(s)) return 'cat'
  if (['ave', 'aves', 'bird', 'birds', 'pájaro', 'pajaro'].includes(s)) return 'bird'
  if (['conejo', 'conejos', 'rabbit', 'rabbits'].includes(s)) return 'rabbit'
  return s
}

export async function getPaginatedPatients(
  supabase: SupabaseClient,
  params: GetPatientsParams
): Promise<GetPatientsResponse> {
  try {
    const { vetId, searchQuery, speciesFilter, page, pageSize } = params

    if (!Number.isInteger(page) || !Number.isInteger(pageSize) || page <= 0 || pageSize <= 0) {
      return {
        patients: [],
        count: 0,
        error: 'INVALID_PAGINATION_PARAMS'
      }
    }

    let ownerIds: string[] = []

    // 1. Filtrado temprano de especies (si speciesFilter está presente y no es "Todos")
    if (speciesFilter && (speciesFilter as string) !== 'Todos') {
      const normalizedSpec = normalizeSpecies(speciesFilter)

      // Consultar las mascotas activas de esta especie asignadas directamente al veterinario
      const { data: activePets, error: petsErr } = await supabase
        .from('pets')
        .select('owner_id')
        .eq('assigned_vet_id', vetId)
        .eq('is_active', true)
        .eq('species', normalizedSpec)

      if (petsErr) throw petsErr

      const ownerIdsSet = new Set<string>()
      if (activePets) {
        for (const pet of activePets) {
          if (pet.owner_id) ownerIdsSet.add(pet.owner_id)
        }
      }
      ownerIds = Array.from(ownerIdsSet)
    } else {
      // Si no hay filtro de especies:
      // a. Consultar mascotas activas asignadas a este vetId
      const { data: activePets, error: petsErr } = await supabase
        .from('pets')
        .select('owner_id')
        .eq('assigned_vet_id', vetId)
        .eq('is_active', true)

      if (petsErr) throw petsErr

      // b. Consultar citas asociadas al vetId
      const { data: appts, error: apptsErr } = await supabase
        .from('appointments')
        .select('owner_id')
        .eq('vet_id', vetId)

      if (apptsErr) throw apptsErr

      const ownerIdsSet = new Set<string>()
      if (activePets) {
        for (const pet of activePets) {
          if (pet.owner_id) ownerIdsSet.add(pet.owner_id)
        }
      }
      if (appts) {
        for (const appt of appts) {
          if (appt.owner_id) ownerIdsSet.add(appt.owner_id)
        }
      }
      ownerIds = Array.from(ownerIdsSet)
    }

    // 2. Consolidación de Identificadores (Paso temprano de salida)
    if (ownerIds.length === 0) {
      return { patients: [], count: 0, error: null }
    }

    // 3. Consulta de Perfiles y Filtro de Búsqueda
    let query = supabase
      .from('profiles')
      .select(`
        id,
        full_name,
        avatar_url,
        email,
        phone,
        created_at,
        pets!pets_owner_id_fkey(id, name, species, breed, photo_url, birth_date, is_active, assigned_vet_id)
      `, { count: 'exact' })
      .in('id', ownerIds)

    const cleanSearch = (searchQuery || '').replace(/[(),.%\\]/g, '').trim()

    if (cleanSearch) {
      query = query.or(`full_name.ilike.%${cleanSearch}%,email.ilike.%${cleanSearch}%`)
    }

    // Ordenar por nombre
    query = query.order('full_name', { ascending: true })

    // 4. Paginación en Servidor
    const from = (page - 1) * pageSize
    const to = (page * pageSize) - 1
    query = query.range(from, to)

    let profiles: any[] | null = null
    let count: number | null = null

    try {
      const { data: resData, count: resCount, error: queryErr } = await query
      if (queryErr) throw queryErr
      profiles = resData
      count = resCount
    } catch (err: any) {
      const isRangeError = err?.code === 'PGRST103' || 
                           err?.message?.toLowerCase().includes('range') || 
                           err?.message?.toLowerCase().includes('satisfiable');
      if (isRangeError) {
        let countQuery = supabase
          .from('profiles')
          .select('id', { count: 'exact', head: true })
          .in('id', ownerIds)

        if (cleanSearch) {
          countQuery = countQuery.or(`full_name.ilike.%${cleanSearch}%,email.ilike.%${cleanSearch}%`)
        }

        const { count: totalCount, error: countErr } = await countQuery
        if (!countErr && totalCount !== null) {
          return {
            patients: [],
            count: totalCount,
            error: null
          }
        }
      }
      throw err
    }

    if (!profiles || profiles.length === 0) {
      return { patients: [], count: count ?? 0, error: null }
    }

    const paginatedProfileIds = profiles.map(p => p.id)

    // 5. Cálculo de Citas por Lote (SSOT Cronológico - estrictamente acotado al veterinario solicitante)
    const { data: appointments, error: apptsFetchErr } = await supabase
      .from('appointments')
      .select('owner_id, appointment_date, appointment_time, status')
      .in('owner_id', paginatedProfileIds)
      .eq('vet_id', vetId)
      .in('status', ['confirmed', 'completed', 'pending'])

    if (apptsFetchErr) throw apptsFetchErr

    const now = new Date()

    const mappedData: PatientTutorRow[] = profiles.map(profile => {
      const profileAppts = (appointments || []).filter(a => a.owner_id === profile.id)

      let lastAppointmentDate: string | null = null
      let lastAppointmentTime: string | null = null
      let nextAppointmentDate: string | null = null
      let nextAppointmentTime: string | null = null

      for (const appt of profileAppts) {
        if (!appt.appointment_date || !appt.appointment_time) continue

        const cleanDate = appt.appointment_date.split('T')[0].trim()
        const [h = '0', m = '0'] = appt.appointment_time.trim().split(':')
        const cleanTime = `${h.padStart(2, '0')}:${m.slice(0, 2).padStart(2, '0')}`
        const temporalStatus = isAppointmentPastOrFuture(cleanDate, cleanTime, now, 'Europe/Madrid')

        // last_appointment_date: cita más reciente en 'past', en 'completed' o 'confirmed'
        if (['completed', 'confirmed'].includes(appt.status) && temporalStatus === 'past') {
          if (
            !lastAppointmentDate ||
            cleanDate > lastAppointmentDate ||
            (cleanDate === lastAppointmentDate && cleanTime > (lastAppointmentTime || ''))
          ) {
            lastAppointmentDate = cleanDate
            lastAppointmentTime = cleanTime
          }
        }

        // next_appointment_date: cita más próxima en 'future', en 'confirmed' o 'pending'
        if (['confirmed', 'pending'].includes(appt.status) && temporalStatus === 'future') {
          if (
            !nextAppointmentDate ||
            cleanDate < nextAppointmentDate ||
            (cleanDate === nextAppointmentDate && cleanTime < (nextAppointmentTime || ''))
          ) {
            nextAppointmentDate = cleanDate
            nextAppointmentTime = cleanTime
          }
        }
      }

      const activePets = (profile.pets || []).filter((pet: any) => pet.is_active !== false)
      const associatedPets: AssociatedPet[] = activePets.map((pet: any) => ({
        id: pet.id,
        name: pet.name,
        species: pet.species,
        breed: pet.breed || null,
        photo_url: pet.photo_url || null,
        birth_date: pet.birth_date || null,
        assigned_vet_id: pet.assigned_vet_id || null
      }))

      return {
        id: profile.id,
        full_name: profile.full_name || null,
        avatar_url: profile.avatar_url || null,
        email: profile.email || null,
        phone: profile.phone || null,
        created_at: profile.created_at,
        pets: associatedPets,
        last_appointment_date: lastAppointmentDate
          ? `${lastAppointmentDate}T${lastAppointmentTime || '00:00'}:00`
          : null,
        next_appointment_date: nextAppointmentDate
          ? `${nextAppointmentDate}T${nextAppointmentTime || '00:00'}:00`
          : null
      }
    })

    return {
      patients: mappedData,
      count: count ?? 0,
      error: null
    }
  } catch (err: any) {
    console.error('[getPaginatedPatients] Database or processing error:', err?.message || JSON.stringify(err) || err)
    return {
      patients: [],
      count: 0,
      error: 'FETCH_PATIENTS_DATABASE_ERROR'
    }
  }
}
