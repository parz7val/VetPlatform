'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  BarVisualizer,
  RoomAudioRenderer,
  useRoomContext,
  useVoiceAssistant,
} from '@livekit/components-react'
import VoiceOrb from './VoiceOrb'
import { useTransientSources } from './useTransientSources'
import TranscriptPanel from './TranscriptPanel'

interface VoiceSessionProps {
  onEnd: () => void
}

const CONTROL_TOPIC = 'voice-control'

/**
 * Sesión de voz activa. Se renderiza dentro de <LiveKitRoom>, por lo que puede
 * usar los hooks de @livekit/components-react. Muestra el estado del agente,
 * controla el micrófono, permite interrumpir y expone fuentes transitorias.
 *
 * Muestra el historial completo de la transcripción del agente (vía
 * TranscriptPanel), pero no la persiste: vive sólo en memoria mientras dura
 * la sesión.
 */
const VoiceSession = ({ onEnd }: VoiceSessionProps) => {
  const room = useRoomContext()
  const { state, audioTrack, agentTranscriptions } = useVoiceAssistant()
  const sources = useTransientSources()
  const [muted, setMuted] = useState(false)

  // Publicar el micrófono al entrar; silenciar al salir.
  useEffect(() => {
    if (!room) return
    room.localParticipant.setMicrophoneEnabled(true).catch((err) => {
      console.error('[voice] no se pudo activar el micrófono:', err)
    })
  }, [room])

  const handleToggleMute = useCallback(async () => {
    if (!room) return
    const next = !muted
    setMuted(next)
    try {
      await room.localParticipant.setMicrophoneEnabled(!next)
    } catch (err) {
      console.error('[voice] error alternando micrófono:', err)
      setMuted(!next)
    }
  }, [room, muted])

  // Interrupción explícita: señal al agente para que deje de hablar.
  const handleInterrupt = useCallback(async () => {
    if (!room) return
    try {
      await room.localParticipant.sendText(JSON.stringify({ type: 'interrupt' }), {
        topic: CONTROL_TOPIC,
      })
    } catch (err) {
      console.error('[voice] error enviando interrupción:', err)
    }
  }, [room])

  const canInterrupt = state === 'speaking' || state === 'thinking'

  return (
    <div className="flex flex-col items-center gap-5">
      {/* Renderiza el audio del agente. Sin esto no se oye nada. */}
      <RoomAudioRenderer />

      <VoiceOrb state={state} muted={muted} />

      {/* Visualizador de la voz del agente. */}
      <div className="h-12 w-full max-w-[240px]">
        <BarVisualizer
          state={state}
          trackRef={audioTrack}
          barCount={7}
          className="h-full w-full"
        />
      </div>

      {/* Transcripción del agente (historial completo, no persistente). */}
      <TranscriptPanel agentTranscriptions={agentTranscriptions} />

      {/* Fuentes transitorias del RAG. */}
      {sources.length > 0 && (
        <div className="w-full" aria-live="polite">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
            Fuentes
          </p>
          <ul className="flex flex-col gap-1">
            {sources.map((s) => (
              <li
                key={s.id}
                className="truncate rounded-lg bg-indigo-50 px-3 py-1 text-xs text-indigo-700"
                title={s.title ?? s.source ?? ''}
              >
                {s.title ?? s.source ?? 'Fuente'}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Controles */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={muted ? 'Activar micrófono' : 'Silenciar micrófono'}
          aria-pressed={muted}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-gray-200 bg-white text-lg shadow-sm transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-indigo-400"
        >
          {muted ? '🔇' : '🎙️'}
        </button>

        <button
          type="button"
          onClick={handleInterrupt}
          disabled={!canInterrupt}
          aria-label="Interrumpir al asistente"
          className="flex h-12 items-center justify-center gap-2 rounded-full border border-amber-200 bg-amber-50 px-5 text-sm font-medium text-amber-700 shadow-sm transition-colors hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Interrumpir
        </button>

        <button
          type="button"
          onClick={onEnd}
          aria-label="Terminar la conversación de voz"
          className="flex h-12 items-center justify-center gap-2 rounded-full bg-red-500 px-5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-600 focus:outline-none focus:ring-2 focus:ring-red-400"
        >
          Colgar
        </button>
      </div>
    </div>
  )
}

export default VoiceSession
