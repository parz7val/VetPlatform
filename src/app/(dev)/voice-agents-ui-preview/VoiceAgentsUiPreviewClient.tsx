'use client'

import { useCallback, useMemo, useState } from 'react'
import { TokenSource } from 'livekit-client'
import { useAgent, useSession, useSessionMessages } from '@livekit/components-react'
import { AgentSessionProvider } from '@/components/agents-ui/agent-session-provider'
import { AgentAudioVisualizerAura } from '@/components/agents-ui/agent-audio-visualizer-aura'
import { AgentChatTranscript } from '@/components/agents-ui/agent-chat-transcript'
import { AgentControlBar } from '@/components/agents-ui/agent-control-bar'

/** Response shape returned by `POST /api/owner/voice/token` (do not modify that route). */
interface VoiceTokenResponse {
  token: string
  url: string
  roomName: string
  identity: string
  sessionId: string
  expiresAtMs: number
}

/**
 * Adapts the existing `/api/owner/voice/token` endpoint into the shape
 * `TokenSource.custom()` expects: `{ serverUrl, participantToken }` (the
 * two required fields of `TokenSourceResponseObject`, per
 * `livekit-client`'s `TokenSourceResponse` protocol message).
 */
async function fetchVoiceAgentToken() {
  const res = await fetch('/api/owner/voice/token', { method: 'POST' })

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string }
    throw new Error(body.error ?? `voice_token_fetch_failed_${res.status}`)
  }

  const data = (await res.json()) as VoiceTokenResponse

  return {
    serverUrl: data.url,
    participantToken: data.token,
  }
}

function VoiceAgentsUiPreviewSession() {
  const tokenSource = useMemo(() => TokenSource.custom(fetchVoiceAgentToken), [])
  const session = useSession(tokenSource)
  const agent = useAgent(session)
  const { messages } = useSessionMessages(session)
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [connectError, setConnectError] = useState<string | null>(null)

  const handleConnect = useCallback(async () => {
    setConnectError(null)
    try {
      await session.start()
    } catch (err) {
      setConnectError(err instanceof Error ? err.message : 'No se pudo conectar.')
    }
  }, [session])

  const handleDisconnect = useCallback(async () => {
    await session.end()
  }, [session])

  return (
    <AgentSessionProvider session={session}>
      <div className="mx-auto flex max-w-2xl flex-col gap-6 p-6">
        <header className="space-y-1">
          <h1 className="text-xl font-semibold">
            Vista previa interna — comparación de componentes oficiales de
            LiveKit Agents UI, no es la experiencia de producción
          </h1>
          <p className="text-muted-foreground text-sm">
            Estado de conexión:{' '}
            <span className="font-mono">{session.connectionState}</span>
          </p>
        </header>

        {!session.isConnected && (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleConnect}
              className="bg-primary text-primary-foreground rounded-md px-4 py-2 text-sm font-medium"
            >
              Conectar
            </button>
            {connectError && (
              <span className="text-destructive text-sm">{connectError}</span>
            )}
          </div>
        )}

        <AgentAudioVisualizerAura
          size="md"
          state={agent.state}
          audioTrack={agent.microphoneTrack}
          className="h-28 w-28 shrink-0 self-center"
        />

        <AgentChatTranscript
          agentState={agent.state}
          messages={messages}
          className="h-80 rounded-md border p-2"
        />

        <AgentControlBar
          isConnected={session.isConnected}
          isChatOpen={isChatOpen}
          onIsChatOpenChange={setIsChatOpen}
          onDisconnect={handleDisconnect}
        />
      </div>
    </AgentSessionProvider>
  )
}

/**
 * Client entry point for the `@agents-ui` visual experiment. Split from
 * `page.tsx` (a server component that performs the access gate) because
 * `AgentSessionProvider` / `useSession` are client-only.
 */
export function VoiceAgentsUiPreviewClient() {
  return <VoiceAgentsUiPreviewSession />
}
