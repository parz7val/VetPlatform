import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { buildSsePayload, validateSseOwner, fetchOwnerPendingEvents } from '@/lib/pubsub/sseHelpers'

export const dynamic = 'force-dynamic'

/**
 * Endpoint SSE (Server-Sent Events) para transmitir eventos en tiempo real al tutor.
 *
 * Reemplaza el polling constante HTTP por una conexión push unidireccional y liviana.
 * Endpoint: `GET /api/owner/events`
 */
export async function GET(_req: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user }, error: authErr } = await supabase.auth.getUser()

    if (authErr || !user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    // Obtener el ID del perfil del usuario
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    const ownerId = profile?.id ?? user.id

    if (!validateSseOwner(ownerId)) {
      return NextResponse.json({ error: 'ID de propietario inválido' }, { status: 400 })
    }

    const encoder = new TextEncoder()

    const stream = new ReadableStream({
      async start(controller) {
        let isClosed = false

        const safeClose = () => {
          if (isClosed) return
          isClosed = true
          clearInterval(interval)
          try {
            controller.close()
          } catch {
            // Ya cerrado por el runtime
          }
        }

        // Enviar handshake inicial
        try {
          controller.enqueue(encoder.encode(': ok\n\n'))
        } catch {
          safeClose()
          return
        }

        let pingCounter = 0

        const interval = setInterval(async () => {
          if (isClosed || _req.signal.aborted) {
            safeClose()
            return
          }

          try {
            // 1. Drenar eventos pendientes en la cola Redis del usuario
            const pendingEvents = await fetchOwnerPendingEvents(ownerId)

            for (const event of pendingEvents) {
              if (isClosed || _req.signal.aborted) break
              controller.enqueue(encoder.encode(buildSsePayload(event)))
            }

            // 2. Enviar keep-alive periódicamente (cada ~15 segundos = 5 ticks x 3s)
            pingCounter++
            if (pingCounter >= 5 && !isClosed && !_req.signal.aborted) {
              pingCounter = 0
              controller.enqueue(encoder.encode(': ping\n\n'))
            }
          } catch {
            // Si el cliente se desconectó o falló el socket, cerrar el stream limpiamente
            safeClose()
          }
        }, 3000)

        // Limpieza si el stream se aborta desde el cliente
        _req.signal.addEventListener('abort', safeClose)
      },
    })

    return new Response(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no', // Evita buffering en proxies Nginx/Vercel
      },
    })
  } catch (err) {
    console.error('[SSE /api/owner/events] Error inesperado:', err)
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 })
  }
}
