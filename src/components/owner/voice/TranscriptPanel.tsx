'use client'

import { useEffect, useMemo, useRef } from 'react'
import type { useVoiceAssistant } from '@livekit/components-react'

/**
 * Deriva el tipo del segmento directamente del retorno de `useVoiceAssistant()`
 * en vez de importar `ReceivedTranscriptionSegment` desde `@livekit/components-core`
 * (dependencia transitiva, no declarada en package.json).
 */
type AgentTranscriptions = ReturnType<typeof useVoiceAssistant>['agentTranscriptions']

interface TranscriptPanelProps {
  agentTranscriptions: AgentTranscriptions
}

/**
 * Panel de transcripción del agente (sólo agente, no del usuario — el habla
 * del dueño no se muestra aquí, ver plan Goal 3A). `agentTranscriptions` ya
 * es un array deduplicado de hasta 100 segmentos en memoria (no persistente);
 * este panel los renderiza todos, ordenados cronológicamente, en vez de
 * descartar el historial y quedarse sólo con el último fragmento.
 */
const TranscriptPanel = ({ agentTranscriptions }: TranscriptPanelProps) => {
  const scrollRef = useRef<HTMLDivElement>(null)

  const sortedSegments = useMemo(
    () => [...agentTranscriptions].sort((a, b) => a.firstReceivedTime - b.firstReceivedTime),
    [agentTranscriptions],
  )

  // Auto-scroll al último segmento cada vez que llega uno nuevo.
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = el.scrollHeight
  }, [sortedSegments])

  if (sortedSegments.length === 0) return null

  return (
    <div
      ref={scrollRef}
      aria-live="polite"
      className="flex max-h-48 w-full flex-col gap-2 overflow-y-auto rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700"
    >
      {sortedSegments.map((segment) => (
        <p
          key={segment.id}
          className="max-w-[85%] self-start rounded-2xl rounded-bl-sm bg-white px-3 py-2 text-left shadow-sm"
        >
          {segment.text}
        </p>
      ))}
    </div>
  )
}

export default TranscriptPanel
