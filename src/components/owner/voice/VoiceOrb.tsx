'use client'

import type { AgentState } from '@livekit/components-react'

interface VoiceOrbProps {
  state: AgentState
  /** true si el micrófono del owner está silenciado. */
  muted: boolean
}

const STATE_LABEL: Partial<Record<AgentState, string>> = {
  disconnected: 'Desconectado',
  connecting: 'Conectando…',
  'pre-connect-buffering': 'Preparando…',
  initializing: 'Preparando asistente…',
  listening: 'Escuchando',
  thinking: 'Pensando…',
  speaking: 'Hablando',
  failed: 'Error de conexión',
}

const STATE_COLOR: Partial<Record<AgentState, string>> = {
  disconnected: 'bg-gray-300',
  connecting: 'bg-amber-400',
  'pre-connect-buffering': 'bg-amber-400',
  initializing: 'bg-amber-400',
  listening: 'bg-emerald-500',
  thinking: 'bg-indigo-500',
  speaking: 'bg-sky-500',
  failed: 'bg-red-400',
}

const labelFor = (state: AgentState): string =>
  STATE_LABEL[state] ?? 'Conectando…'
const colorFor = (state: AgentState): string =>
  STATE_COLOR[state] ?? 'bg-gray-300'

/**
 * Orbe visual que refleja el estado del agente (listening/thinking/speaking).
 * Puramente presentacional y accesible: anuncia el estado con aria-live.
 */
const VoiceOrb = ({ state, muted }: VoiceOrbProps) => {
  const isActive = state === 'listening' || state === 'speaking'
  const isThinking = state === 'thinking'

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="relative flex h-32 w-32 items-center justify-center"
        role="img"
        aria-label={`Estado del asistente: ${labelFor(state)}`}
      >
        {isActive && (
          <span
            className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-40 ${colorFor(state)}`}
            aria-hidden="true"
          />
        )}
        <span
          className={`relative inline-flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition-colors duration-300 ${colorFor(state)} ${isThinking ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        >
          <span className="text-3xl">{muted ? '🔇' : '🎙️'}</span>
        </span>
      </div>
      <p
        className="text-sm font-medium text-gray-700"
        aria-live="polite"
        role="status"
      >
        {labelFor(state)}
      </p>
    </div>
  )
}

export default VoiceOrb
