import { NextResponse } from 'next/server'
import { callAIProvider, streamAIProvider, supportsStreaming, type AIMessage } from '@/lib/ai-provider'

const STREAM_HEADERS = {
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  // nginx in front of the VPS must forward chunks as they arrive.
  'X-Accel-Buffering': 'no',
}

/**
 * Plain-text chunked response. `produce` receives an `emit` that pushes text to the
 * client as soon as it is available. If `produce` throws before anything was emitted,
 * the error is surfaced in-band (mirroring the non-streaming `Error de IA:` reply);
 * the stream is always closed so the client never hangs.
 */
export function textStreamResponse(
  produce: (emit: (chunk: string) => void) => Promise<void>,
  route?: string,
): NextResponse {
  const encoder = new TextEncoder()
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let emitted = false
      const emit = (chunk: string) => {
        if (!chunk) return
        emitted = true
        controller.enqueue(encoder.encode(chunk))
      }
      try {
        await produce(emit)
      } catch (e) {
        const clientDisconnected = e instanceof Error && e.name === 'AbortError'
        if (!clientDisconnected) console.error(`[ai-chat/stream${route ? ' ' + route : ''}] AI Provider error:`, e)
        if (clientDisconnected) {
          // Nobody is listening; nothing to report.
        } else if (!emitted) {
          emit(`Error de IA: ${e instanceof Error ? e.message : 'Revisa la API key'}`)
        } else {
          // Partial text already reached the client; mark it so a truncated reply is not
          // mistaken for a complete one.
          emit('\n\n(La respuesta se interrumpió.)')
        }
      } finally {
        controller.close()
      }
    },
  })
  return new NextResponse(stream, { headers: STREAM_HEADERS })
}

/** Same content type as a stream, emitted in one piece (canned replies, guardrails). */
export function singleChunkResponse(text: string): NextResponse {
  return textStreamResponse(async (emit) => { emit(text) })
}

export interface StreamAIReplyParams {
  apiKey: string
  model: string
  messages: AIMessage[]
  temperature: number
  maxTokens: number
  signal?: AbortSignal
  route?: string
}

/**
 * Streams the model reply when the provider supports it; otherwise falls back to a
 * single non-streamed completion emitted as one chunk (Gemini).
 */
export function streamAIReply(params: StreamAIReplyParams): NextResponse {
  const { apiKey, model, messages, temperature, maxTokens, signal, route } = params
  return textStreamResponse(async (emit) => {
    if (!supportsStreaming(apiKey, model)) {
      const { reply } = await callAIProvider(apiKey, model, messages, temperature, maxTokens)
      emit(reply)
      return
    }
    // streamAIProvider reports the full accumulated text on every frame; forward only
    // the new suffix so the client can append instead of replacing.
    let sent = 0
    await streamAIProvider(
      apiKey, model, messages, temperature, maxTokens,
      (fullText) => {
        if (fullText.length > sent) {
          emit(fullText.slice(sent))
          sent = fullText.length
        }
      },
      undefined,
      signal,
    )
  }, route)
}
