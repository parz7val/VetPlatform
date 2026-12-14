import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
  const ALLOWED_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp']

  const formData = await req.formData()
  const file = formData.get('file') as File | null
  if (!file) return NextResponse.json({ error: 'No se recibió archivo' }, { status: 400 })
  if (file.size > 2 * 1024 * 1024) return NextResponse.json({ error: 'El archivo debe ser menor a 2MB' }, { status: 400 })
  if (!ALLOWED_IMAGE_TYPES.includes(file.type.toLowerCase())) {
    return NextResponse.json({ error: 'Solo se permiten imágenes JPEG, PNG o WebP (SVG no permitido)' }, { status: 400 })
  }

  const ext = file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    return NextResponse.json({ error: 'Extensión de archivo no permitida' }, { status: 400 })
  }
  const path = `${user.id}/avatar.${ext}`

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(path, file, { upsert: true, contentType: file.type })

  if (uploadError) return NextResponse.json({ error: uploadError.message }, { status: 500 })

  const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path)

  const { error: updateErr } = await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('user_id', user.id)
  if (updateErr) {
    console.error('[upload-avatar] Error al actualizar avatar_url en BD:', updateErr.message)
    return NextResponse.json(
      { error: 'La imagen se subió correctamente pero no se pudo actualizar en tu perfil. Intenta de nuevo.' },
      { status: 500 }
    )
  }

  return NextResponse.json({ avatar_url: publicUrl })
}
