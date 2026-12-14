import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const maxDuration = 30
export const dynamic = 'force-dynamic'

const MAX_COVER_BYTES = 8 * 1024 * 1024 // 8 MB

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
  const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']

  const formData = await req.formData()
  const file  = formData.get('file') as File | null
  const petId = formData.get('pet_id') as string | null

  if (!file || !petId)              return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })
  if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    return NextResponse.json({ error: 'Solo se permiten imágenes JPEG, PNG o WebP (SVG no permitido)' }, { status: 400 })
  }
  if (file.size > MAX_COVER_BYTES)  return NextResponse.json({ error: 'Imagen demasiado grande (máximo 8 MB)' }, { status: 413 })

  const ext      = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return NextResponse.json({ error: 'Extensión de archivo no permitida' }, { status: 400 })
  }

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  // Owner authz: direct owner_id match (Anti-BOLA)
  if (profile.role === 'pet_owner') {
    const { data: owned } = await admin.from('pets')
      .select('id').eq('id', petId).eq('owner_id', profile.id).maybeSingle()
    if (!owned) return NextResponse.json({ error: 'Sin acceso a esta mascota' }, { status: 403 })
  }

  // Vet authz: assigned vet check
  if (['veterinarian'].includes(profile.role)) {
    const { data: vetPet } = await admin.from('pets')
      .select('id, assigned_vet_id').eq('id', petId).single()
    if (!vetPet || vetPet.assigned_vet_id !== profile.id) {
      return NextResponse.json({ error: 'No autorizado para esta mascota' }, { status: 403 })
    }
  }

  // Replace any previous cover for this pet so the bucket doesn't accumulate stale variants.
  try {
    const { data: files } = await admin.storage.from('pet-files').list('covers')
    if (files?.length) {
      const targets = files
        .filter(f => f.name.startsWith(`cover-${petId}`))
        .map(f => `covers/${f.name}`)
      if (targets.length) {
        await admin.storage.from('pet-files').remove(targets)
      }
    }
  } catch { /* non-critical */ }

  const filePath = `covers/cover-${petId}.${ext}`
  const buffer   = Buffer.from(await file.arrayBuffer())

  const { data: uploadData, error: uploadErr } = await admin.storage
    .from('pet-files')
    .upload(filePath, buffer, { contentType: file.type, upsert: true })
  if (uploadErr) return NextResponse.json({ error: uploadErr.message }, { status: 400 })

  const { data: urlData } = admin.storage
    .from('pet-files')
    .getPublicUrl(uploadData.path)

  const cover_photo_url = urlData.publicUrl

  const { error: updateErr } = await admin.from('pets')
    .update({ cover_photo_url })
    .eq('id', petId)
  if (updateErr) {
    return NextResponse.json({ error: 'Error al guardar la portada' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, cover_photo_url })
}
