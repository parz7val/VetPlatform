import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// GET — signed URL for viewing a file
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()
  if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

  const { data: fileRecord } = await admin.from('pet_files')
    .select('file_path, file_name, pet_id, mime_type')
    .eq('id', id)
    .maybeSingle()
  if (!fileRecord) return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 })

  if (profile.role === 'pet_owner') {
    // Verify owner has access to this pet via pet_access or direct ownership
    const { data: access } = await admin.from('pet_access')
      .select('pet_id').eq('owner_id', profile.id).eq('pet_id', fileRecord.pet_id).maybeSingle()
    if (!access) {
      const { data: owned } = await admin.from('pets')
        .select('id').eq('id', fileRecord.pet_id).eq('owner_id', profile.id).maybeSingle()
      if (!owned) return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 })
    }
  } else if (profile.role !== 'superadmin') {
    // Vet staff: verify relationship with pet (assigned or appointment)
    const { data: pet } = await admin.from('pets')
      .select('id, assigned_vet_id')
      .eq('id', fileRecord.pet_id)
      .maybeSingle()
    if (!pet || pet.assigned_vet_id !== profile.id) {
      const { data: appt } = await admin.from('appointments')
        .select('id')
        .eq('pet_id', fileRecord.pet_id)
        .eq('vet_id', profile.id)
        .limit(1)
        .maybeSingle()
      if (!appt) {
        return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 })
      }
    }
  }

  let signedUrl: string | null = null
  const bucketsToTry = ['pet-documents', 'pet-files']

  for (const bucket of bucketsToTry) {
    try {
      const { data, error: storageError } = await admin.storage
        .from(bucket)
        .createSignedUrl(fileRecord.file_path, 3600)
      if (!storageError && data?.signedUrl) {
        signedUrl = data.signedUrl
        break
      }
    } catch {
      // Continuar al siguiente bucket
    }
  }

  const redirectParam = req.nextUrl.searchParams.get('redirect')

  if (!signedUrl) {
    console.warn(`[files/${id}] No se pudo generar URL firmada para el archivo. file_path=${fileRecord.file_path}`)
    if (redirectParam === 'true') {
      return new NextResponse(
        `<!DOCTYPE html>
        <html lang="es">
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <title>Documento no disponible — VetPlatform</title>
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; background: #faf9f6; color: #1a1a1a; }
            .card { background: #fff; border: 1px solid #e5e5e5; border-radius: 18px; padding: 36px 28px; max-width: 420px; text-align: center; box-shadow: 0 8px 30px rgba(0,0,0,0.06); }
            .icon { width: 56px; height: 56px; border-radius: 16px; background: #fff0f0; color: #3ba99c; display: inline-flex; align-items: center; justify-content: center; margin-bottom: 16px; font-size: 24px; }
            h1 { font-size: 18px; font-weight: 700; margin: 0 0 8px; color: #111; }
            p { font-size: 13.5px; color: #666; line-height: 1.5; margin: 0 0 24px; }
            .btn { display: inline-block; background: #3ba99c; color: #fff; font-weight: 600; font-size: 13.5px; text-decoration: none; padding: 10px 22px; border-radius: 10px; transition: opacity 0.2s; cursor: pointer; border: none; }
            .btn:hover { opacity: 0.9; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="icon">📄</div>
            <h1>Documento no disponible</h1>
            <p>El archivo <strong>${fileRecord.file_name || 'solicitado'}</strong> no se encuentra disponible temporalmente o aún se está procesando en el almacenamiento.</p>
            <button class="btn" onclick="window.history.length > 1 ? window.history.back() : window.close()">Volver atrás</button>
          </div>
        </body>
        </html>`,
        { status: 404, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      )
    }
    return NextResponse.json({ error: 'El archivo solicitado no está disponible en este momento.' }, { status: 404 })
  }

  if (redirectParam === 'true') {
    return NextResponse.redirect(signedUrl)
  }

  return NextResponse.json({ url: signedUrl })
}

// DELETE — remove file from storage and database
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // Drain incoming stream if any to prevent socket reset
    if (req.body && !req.bodyUsed) {
      try { await req.text() } catch {}
    }

    const { id } = await params
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

    const admin = createAdminClient()
    const { data: profile } = await admin.from('profiles')
      .select('id, role').eq('user_id', user.id).single()
    if (!profile) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })

    const { data: fileRecord } = await admin.from('pet_files')
      .select('file_path, pet_id, uploaded_by').eq('id', id).maybeSingle()
    if (!fileRecord) return NextResponse.json({ error: 'No encontrado' }, { status: 404 })

    if (profile.role === 'pet_owner') {
      // Owner can delete files if they uploaded it, or if they own the pet
      const { data: pet } = await admin.from('pets')
        .select('id, owner_id').eq('id', fileRecord.pet_id).maybeSingle()
      const isOwner = pet?.owner_id === profile.id
      const isUploader = fileRecord.uploaded_by === profile.id
      if (!isOwner && !isUploader) {
        return NextResponse.json({ error: 'Sin permisos para eliminar este archivo' }, { status: 403 })
      }
    } else if (profile.role !== 'superadmin' && fileRecord.uploaded_by !== profile.id) {
      // Vet staff authorization: must be the creator, assigned vet, or have an active appointment
      const { data: pet } = await admin.from('pets')
        .select('id, assigned_vet_id')
        .eq('id', fileRecord.pet_id)
        .maybeSingle()
      if (!pet || pet.assigned_vet_id !== profile.id) {
        const { data: appt } = await admin.from('appointments')
          .select('id')
          .eq('pet_id', fileRecord.pet_id)
          .eq('vet_id', profile.id)
          .limit(1)
          .maybeSingle()
        if (!appt) {
          return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
        }
      }
    }

    // Safely remove file from storage buckets
    if (fileRecord.file_path) {
      try {
        await Promise.allSettled([
          admin.storage.from('pet-documents').remove([fileRecord.file_path]),
          admin.storage.from('pet-files').remove([fileRecord.file_path]),
        ])
      } catch (storageErr) {
        console.warn('[DELETE file storage warn]:', storageErr)
      }
    }

    const { error: dbErr } = await admin.from('pet_files').delete().eq('id', id)
    if (dbErr) {
      console.error('[DELETE /api/files/[id] DB error]:', dbErr)
      return NextResponse.json({ error: 'Error al eliminar de la base de datos' }, { status: 500 })
    }

    return NextResponse.json(
      { ok: true, id },
      {
        status: 200,
        headers: {
          'Connection': 'close',
        },
      }
    )
  } catch (err: any) {
    console.error('[DELETE /api/files/[id] Unexpected error]:', err)
    return NextResponse.json(
      { error: err?.message || 'Error al eliminar el archivo' },
      { status: 500 }
    )
  }
}
