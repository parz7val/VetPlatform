import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { checkRateLimit } from '@/lib/redis'
import { getClientIp } from '@/lib/ip'
import { validateFileUpload, getMaxAllowedSize, ALLOWED_MEDIA_MIMES } from '@/lib/media/mimeSniffer'

export const maxDuration = 60
export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const ip = getClientIp(req)
  const rateCheck = await checkRateLimit({
    ip,
    email: `file_upload:${profile.id}`,
    maxRequests: 10,
    windowSeconds: 60,
  })

  if (rateCheck.blocked) {
    return NextResponse.json(
      { error: 'Límite de subida de archivos excedido. Por favor espera un momento.' },
      { status: 429 }
    )
  }

  const formData = await req.formData()
  const file      = formData.get('file') as File
  const petId     = formData.get('pet_id') as string
  const fileType  = (formData.get('file_type') as string) || 'other'
  const notes     = (formData.get('notes') as string) || ''
  const category  = (formData.get('category') as string) || 'other'

  if (!file || !petId) return NextResponse.json({ error: 'Faltan datos: file=' + !!file + ' petId=' + !!petId }, { status: 400 })

  const buffer = Buffer.from(await file.arrayBuffer())

  const validation = validateFileUpload(file.name, file.size, file.type, buffer)
  if (!validation.valid) {
    const isSizeError = file.size > getMaxAllowedSize(validation.resolvedMime)
    return NextResponse.json({ error: validation.error }, { status: isSizeError ? 413 : 400 })
  }

  // Authorizations check
  if (profile.role === 'pet_owner') {
    const { data: accessRow } = await admin.from('pet_access')
      .select('pet_id').eq('owner_id', profile.id).eq('pet_id', petId).maybeSingle()
    if (!accessRow) {
      const { data: owned } = await admin.from('pets')
        .select('id').eq('id', petId).eq('owner_id', profile.id).maybeSingle()
      if (!owned) return NextResponse.json({ error: 'Sin acceso a esta mascota' }, { status: 403 })
    }
  } else if (profile.role !== 'superadmin') {
    // Vet staff: verify relationship with pet (assigned or appointment)
    const { data: pet } = await admin.from('pets')
      .select('id, assigned_vet_id')
      .eq('id', petId)
      .maybeSingle()
    if (!pet || pet.assigned_vet_id !== profile.id) {
      const { data: appt } = await admin.from('appointments')
        .select('id')
        .eq('pet_id', petId)
        .eq('vet_id', profile.id)
        .limit(1)
        .maybeSingle()
      if (!appt) {
        return NextResponse.json({ error: 'No autorizado para subir archivos a esta mascota' }, { status: 403 })
      }
    }
  }

  const prefix = profile.role === 'pet_owner' ? `owner-${profile.id}` : `vet-${profile.id}`
  const filePath = `${prefix}/${petId}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`

  let { data: uploadData, error: uploadErr } = await admin.storage
    .from('pet-documents')
    .upload(filePath, buffer, { contentType: validation.resolvedMime, upsert: false })

  if (uploadErr && uploadErr.message?.toLowerCase().includes('mime type')) {
    try {
      await admin.storage.updateBucket('pet-documents', {
        public: false,
        allowedMimeTypes: Array.from(ALLOWED_MEDIA_MIMES),
      })
      const retry = await admin.storage
        .from('pet-documents')
        .upload(filePath, buffer, { contentType: validation.resolvedMime, upsert: false })
      uploadData = retry.data
      uploadErr = retry.error
    } catch {
      // Fallback to original error if updateBucket fails
    }
  }

  if (uploadErr || !uploadData) {
    const isSizeError = uploadErr?.message?.toLowerCase().includes('exceeded the maximum allowed size')
    const errorMsg = isSizeError
      ? 'El archivo supera el tamaño máximo permitido por el almacenamiento de Supabase (máx. 50 MB en plan actual de la nube)'
      : 'Storage: ' + (uploadErr?.message || 'Error al subir archivo')
    return NextResponse.json({ error: errorMsg }, { status: isSizeError ? 413 : 400 })
  }

  const effectiveFileType = validation.fileType === 'video'
    ? 'video'
    : (fileType === 'photo' || fileType === 'document' ? fileType : validation.fileType)

  // Guardar en BD
  const { data: fileRecord, error: dbErr } = await admin.from('pet_files').insert({
    pet_id:      petId,
    uploaded_by: profile.id,
    file_type:   effectiveFileType,
    file_name:   file.name,
    file_path:   uploadData.path,
    file_size:   file.size,
    mime_type:   validation.resolvedMime,
    notes,
    category,
  }).select().single()

  if (dbErr) {
    await admin.storage.from('pet-documents').remove([uploadData.path])
    return NextResponse.json({ error: 'DB: ' + dbErr.message }, { status: 400 })
  }

  // Inject in-app notification if uploader is veterinarian and pet has owner
  if (profile.role !== 'pet_owner') {
    const { data: pet } = await admin
      .from('pets')
      .select('name, owner_id')
      .eq('id', petId)
      .single()

    if (pet?.owner_id) {
      await admin.from('notifications').insert({
        recipient_id: pet.owner_id,
        sender_id: profile.id,
        type: 'new_file',
        title: 'Nuevo documento clínico',
        body: `Se ha subido un nuevo documento o radiografía para ${pet.name}.`,
        action_url: `/owner/pets/${petId}?tab=docs`,
        metadata: {
          pet_id: petId,
          file_id: fileRecord.id,
          category: category,
        }
      })
    }
  }

  return NextResponse.json({ file: fileRecord })
}
