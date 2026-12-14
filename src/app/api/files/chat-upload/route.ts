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

  const formData = await req.formData()
  const file = formData.get('file') as File
  const conversationId = formData.get('conversation_id') as string

  if (!file || !conversationId) {
    return NextResponse.json({ error: 'Faltan datos' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())

  const validation = validateFileUpload(file.name, file.size, file.type, buffer)
  if (!validation.valid) {
    const isSizeError = file.size > getMaxAllowedSize(validation.resolvedMime)
    return NextResponse.json({ error: validation.error }, { status: isSizeError ? 413 : 400 })
  }

  const admin = createAdminClient()

  // Verify that user is part of the conversation
  const { data: conversation } = await admin.from('conversations')
    .select('id, owner_id, vet_id')
    .eq('id', conversationId)
    .single()

  if (!conversation) {
    return NextResponse.json({ error: 'Conversación no encontrada' }, { status: 404 })
  }

  const { data: profile } = await admin.from('profiles')
    .select('id, role').eq('user_id', user.id).single()

  if (!profile) {
    return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 403 })
  }

  const isOwner = conversation.owner_id === profile.id
  const isVet = conversation.vet_id === profile.id

  if (!isOwner && !isVet) {
    return NextResponse.json({ error: 'No autorizado para esta conversación' }, { status: 403 })
  }

  const ip = getClientIp(req)
  const rateCheck = await checkRateLimit({
    ip,
    email: `chat_upload:${profile.id}`,
    maxRequests: 15,
    windowSeconds: 300,
  })

  if (rateCheck.blocked) {
    return NextResponse.json(
      { error: 'Límite de subida de adjuntos excedido. Por favor espera un momento.' },
      { status: 429 }
    )
  }

  // Upload file using admin client (bypasses storage RLS)
  const prefix = `chats/${conversationId}`
  const filePath = `${prefix}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`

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
      // Fallback
    }
  }

  if (uploadErr || !uploadData) {
    return NextResponse.json({ error: 'Storage: ' + (uploadErr?.message || 'Error al subir adjunto') }, { status: 400 })
  }

  // Return the uploaded file path (which can be used as attachment_path in conversation_messages)
  return NextResponse.json({ path: uploadData.path })
}
