import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

import { isVetLinkedToOwner } from '@/lib/informes/vet-owner-link'

export async function GET(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const petId = req.nextUrl.searchParams.get('pet_id')
    const appointmentId = req.nextUrl.searchParams.get('appointment_id')

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const isVet = ['veterinarian'].includes(profile.role)
    const isOwner = profile.role === 'pet_owner'

    if (!isVet && !isOwner) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    if (isOwner) {
      if (!petId) {
        return NextResponse.json({ error: 'Falta pet_id' }, { status: 400 })
      }
      // Verificar que la mascota pertenece a este tutor
      const { data: pet } = await admin
        .from('pets')
        .select('owner_id')
        .eq('id', petId)
        .single()

      if (!pet || pet.owner_id !== profile.id) {
        return NextResponse.json({ error: 'Acceso denegado a este paciente' }, { status: 403 })
      }
    }

    let query = admin
      .from('prescriptions')
      .select('*, pets(name, species, breed, photo_url, owner_id, profiles!pets_owner_id_fkey(full_name))')

    if (isVet) {
      query = query.eq('vet_id', profile.id)
    }

    if (petId) {
      query = query.eq('pet_id', petId)
    }

    if (appointmentId) {
      query = query.eq('appointment_id', appointmentId)
    }

    const { data: prescriptions, error } = await query.order('created_at', { ascending: false })

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ prescriptions: prescriptions ?? [] })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal Server Error' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const {
      pet_id,
      appointment_id = null,
      medications = [],
      diet_instructions = null,
      general_notes = null,
    } = body

    if (!pet_id || medications.length === 0) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    const { data: pet } = await admin
      .from('pets')
      .select('id, owner_id, assigned_vet_id')
      .eq('id', pet_id)
      .maybeSingle()

    if (!pet) {
      return NextResponse.json({ error: 'Mascota no encontrada' }, { status: 404 })
    }

    const isAssignedVet = pet.assigned_vet_id === profile.id
    if (!isAssignedVet && pet.owner_id) {
      const linkResult = await isVetLinkedToOwner(admin, profile.id, pet.owner_id)
      if (linkResult.error) {
        return NextResponse.json({ error: 'Error al verificar permisos' }, { status: 500 })
      }
      if (!linkResult.linked) {
        return NextResponse.json(
          { error: 'No puedes crear recetas para pacientes que no son tuyos' },
          { status: 403 }
        )
      }
    }

    const { data: prescription, error } = await admin
      .from('prescriptions')
      .insert({
        pet_id,
        vet_id: profile.id,
        appointment_id,
        medications,
        diet_instructions,
        general_notes,
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ prescription })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal Server Error' }, { status: 500 })
  }
}

export async function PUT(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const body = await req.json().catch(() => ({}))
    const {
      id,
      medications = [],
      diet_instructions = null,
      general_notes = null,
    } = body

    if (!id || medications.length === 0) {
      return NextResponse.json({ error: 'Faltan campos requeridos' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing } = await admin
      .from('prescriptions')
      .select('vet_id')
      .eq('id', id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: 'Receta no encontrada' }, { status: 404 })
    }

    if (existing.vet_id !== profile.id) {
      return NextResponse.json({ error: 'No autorizado para modificar esta receta' }, { status: 403 })
    }

    const { data: prescription, error } = await admin
      .from('prescriptions')
      .update({
        medications,
        diet_instructions,
        general_notes,
      })
      .eq('id', id)
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ prescription })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal Server Error' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()

    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['veterinarian'].includes(profile.role)) {
      return NextResponse.json({ error: 'Acceso denegado' }, { status: 403 })
    }

    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (!id) {
      return NextResponse.json({ error: 'Falta id de la receta' }, { status: 400 })
    }

    // Verify ownership
    const { data: existing } = await admin
      .from('prescriptions')
      .select('vet_id')
      .eq('id', id)
      .single()

    if (!existing) {
      return NextResponse.json({ error: 'Receta no encontrada' }, { status: 404 })
    }

    if (existing.vet_id !== profile.id) {
      return NextResponse.json({ error: 'No autorizado para eliminar esta receta' }, { status: 403 })
    }

    const { error } = await admin
      .from('prescriptions')
      .delete()
      .eq('id', id)

    if (error) return NextResponse.json({ error: error.message }, { status: 400 })

    return NextResponse.json({ success: true })
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Internal Server Error' }, { status: 500 })
  }
}
