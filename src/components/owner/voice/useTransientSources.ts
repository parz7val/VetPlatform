'use client'

import { useEffect, useState } from 'react'
import type { TextStreamReader } from 'livekit-client'
import { useRoomContext } from '@livekit/components-react'
import type { VoiceSource } from './types'

const SOURCES_TOPIC = 'sources'
/** Tiempo que permanecen visibles las fuentes antes de desvanecerse. */
const SOURCES_TTL_MS = 9000

interface IncomingSource {
  id?: string | number
  title?: string | null
  source?: string | null
  url?: string | null
}

/**
 * Escucha los data messages del agente en el topic `sources` y expone las
 * fuentes de forma TRANSITORIA: se muestran unos segundos y desaparecen.
 * No se persisten en ningún sitio (ni estado global, ni almacenamiento).
 */
export const useTransientSources = (): VoiceSource[] => {
  const room = useRoomContext()
  const [sources, setSources] = useState<VoiceSource[]>([])

  useEffect(() => {
    if (!room) return

    let hideTimer: ReturnType<typeof setTimeout> | undefined

    const handleData = async (reader: TextStreamReader) => {
      try {
        const decoded = await reader.readAll()
        const parsed = JSON.parse(decoded) as { sources?: IncomingSource[] }
        const incoming = parsed.sources ?? []
        const mapped: VoiceSource[] = incoming.map((s, idx) => ({
          id: String(s.id ?? idx),
          title: s.title ?? null,
          source: s.source ?? s.url ?? null,
        }))

        setSources(mapped)
        if (hideTimer) clearTimeout(hideTimer)
        hideTimer = setTimeout(() => setSources([]), SOURCES_TTL_MS)
      } catch {
        // Ignoramos payloads malformados.
      }
    }

    room.registerTextStreamHandler(SOURCES_TOPIC, handleData)
    return () => {
      room.unregisterTextStreamHandler(SOURCES_TOPIC)
      if (hideTimer) clearTimeout(hideTimer)
    }
  }, [room])

  return sources
}
