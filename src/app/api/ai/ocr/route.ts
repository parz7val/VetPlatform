import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { processUnifiedOcr } from '@/services/ai/unified-ocr.service'
import { z } from 'zod'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-client-info, apikey',
}

const OcrRequestSchema = z.object({
  pet_id: z.string().uuid(),
  storage_path: z.string().min(3).max(500).optional(),
  image_base64: z.string().min(50).optional(),
  mime_type: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
  file_size_bytes: z.number().int().positive().max(10485760).optional(),
  document_type_hint: z.string().optional(),
  document_id: z.string().uuid().optional(),
  model_hint: z.string().optional(),
  ai_provider: z.enum(['minimax', 'openai', 'gemini', 'openrouter']).optional(),
}).refine(data => data.storage_path || data.image_base64, {
  message: 'Se requiere storage_path o image_base64 para procesar el documento',
})

async function authenticate(req: NextRequest) {
  const authHeader = req.headers.get('authorization')
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.substring(7).trim()
    if (token) {
      const admin = createAdminClient()
      const { data: { user }, error } = await admin.auth.getUser(token)
      if (!error && user) return user
    }
  }

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) return user
  } catch {
    // Sesión de cookies no disponible
  }

  return null
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS })
}

export async function GET() {
  return NextResponse.json(
    { status: 'ok', service: 'unified-ocr', version: '1.0.0' },
    { headers: CORS_HEADERS }
  )
}

export async function POST(req: NextRequest) {
  try {
    const user = await authenticate(req)
    if (!user) {
      return NextResponse.json(
        { error: 'No autorizado. Se requiere token Bearer o sesión válida.' },
        { status: 401, headers: CORS_HEADERS }
      )
    }

    const body = await req.json().catch(() => ({}))
    const parsed = OcrRequestSchema.safeParse(body)
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Parámetros inválidos', details: parsed.error.format() },
        { status: 400, headers: CORS_HEADERS }
      )
    }

    const admin = createAdminClient()

    // Resolver perfil del usuario
    const { data: profile } = await admin
      .from('profiles')
      .select('id, role')
      .eq('user_id', user.id)
      .maybeSingle()

    const userProfileId = profile?.id || user.id

    // Validar acceso sobre la mascota
    const { data: pet } = await admin
      .from('pets')
      .select('id, owner_id')
      .eq('id', parsed.data.pet_id)
      .maybeSingle()

    if (!pet) {
      return NextResponse.json(
        { error: 'Mascota no encontrada' },
        { status: 404, headers: CORS_HEADERS }
      )
    }

    // Comprobar pertenencia (a menos que sea superadmin)
    const isOwner = pet.owner_id === userProfileId || pet.owner_id === user.id
    const isSuperadmin = profile?.role === 'superadmin'

    if (!isOwner && !isSuperadmin) {
      return NextResponse.json(
        { error: 'Acceso denegado a los expedientes de esta mascota.' },
        { status: 403, headers: CORS_HEADERS }
      )
    }

    const result = await processUnifiedOcr({
      userId: userProfileId,
      petId: parsed.data.pet_id,
      storagePath: parsed.data.storage_path,
      imageBase64: parsed.data.image_base64,
      mimeType: parsed.data.mime_type,
      fileSizeBytes: parsed.data.file_size_bytes,
      documentTypeHint: parsed.data.document_type_hint,
      documentId: parsed.data.document_id,
      modelHint: isSuperadmin ? parsed.data.model_hint : undefined,
      providerHint: isSuperadmin ? parsed.data.ai_provider : undefined,
    })

    return NextResponse.json(result, { status: 200, headers: CORS_HEADERS })
  } catch (err: any) {
    console.error('[UnifiedOcrEndpoint] Error procesando OCR:', err)
    const isGate =
      err?.message?.includes('FEATURE_GATE_SUBSCRIPTION_REQUIRED') ||
      err?.errorCode === 'FEATURE_GATE_SUBSCRIPTION_REQUIRED' ||
      err?.code === 'FEATURE_GATE_SUBSCRIPTION_REQUIRED'
    const isOptical =
      String(err?.errorCode || err?.code || '').startsWith('OPTICAL_')
    const isStorage =
      err?.errorCode === 'STORAGE_BLOB_CORRUPT' ||
      String(err?.message || '').toLowerCase().includes('recuperar el archivo')
    const isTimeout =
      String(err?.message || '').toLowerCase().includes('timeout') ||
      err?.errorCode === 'AI_GATEWAY_TIMEOUT' ||
      err?.name === 'AbortError'
    const isNonClinical =
      err?.errorCode === 'DOCUMENT_NOT_CLINICAL' ||
      err?.code === 'DOCUMENT_NOT_CLINICAL' ||
      String(err?.message || '').toLowerCase().includes('no parece ser un documento clínico')

    let statusCode = 500
    let errorCode = 'UNEXPECTED_SERVER_ERROR'
    let safeMessage = 'Ocurrió un inconveniente temporal en el servidor.'
    let safeAction = 'Estamos trabajando para solucionarlo. Inténtalo de nuevo en unos momentos.'

    if (isGate) {
      statusCode = 403
      errorCode = 'FEATURE_GATE_SUBSCRIPTION_REQUIRED'
      safeMessage = 'Suscripción VetPlatform Premium requerida para procesar documentos clínicos con IA.'
      safeAction = 'Actualiza tu plan en la sección de suscripciones para digitalizar informes médicos con IA.'
    } else if (isNonClinical) {
      statusCode = 422
      errorCode = 'DOCUMENT_NOT_CLINICAL'
      safeMessage = err?.message || 'La imagen seleccionada no parece ser un documento clínico veterinario legible (receta, analítica, carnet o informe).'
      safeAction = 'Por favor, fotografía un documento con texto médico veterinario visible.'
    } else if (isOptical) {
      statusCode = 422
      errorCode = err?.errorCode || err?.code || 'OPTICAL_DEFECT_DETECTED'
      safeMessage = err?.message || 'El documento no cumple con los estándares ópticos mínimos para OCR.'
      safeAction = 'Desactiva el flash de tu cámara, evita fuentes de luz directa y toma una nueva captura plana.'
    } else if (isStorage) {
      statusCode = 422
      errorCode = 'STORAGE_BLOB_CORRUPT'
      safeMessage = 'No pudimos procesar la fotografía seleccionada.'
      safeAction = 'Por favor, toma una nueva fotografía asegurando buena iluminación y vuelve a intentarlo.'
    } else if (isTimeout) {
      statusCode = 504
      errorCode = 'AI_GATEWAY_TIMEOUT'
      safeMessage = 'El análisis está tardando más de lo habitual.'
      safeAction = 'Revisa tu conexión a internet o intenta subir el documento nuevamente en unos minutos.'
    } else if (err?.statusCode === 422) {
      statusCode = 422
      errorCode = err?.errorCode || 'OCR_PARSING_FAILURE'
      safeMessage = 'No fue posible identificar los datos médicos del documento.'
      safeAction = 'Puedes completar los campos manualmente o intentar con una captura más cercana al texto.'
    }

    return NextResponse.json(
      {
        error: safeMessage,
        code: errorCode,
        action: safeAction,
      },
      { status: statusCode, headers: CORS_HEADERS }
    )
  }
}
