'use client'

import { useCallback, useRef, useState } from 'react'
import { LiveKitRoom } from '@livekit/components-react'
import { Mic, X } from 'lucide-react'
import VoiceSession from './VoiceSession'
import type {
  VoiceConnectionDetails,
  VoiceConnectionState,
} from './types'

interface OwnerVoiceAssistantProps {
  /**
   * Modo controlado (para fusionarse con el botón flotante del chat, ver
   * OwnerFloatingWidgets): cuando se pasa, este componente no renderiza su
   * propio botón flotante y el panel se abre/cierra según este valor. Sin
   * esta prop, se administra solo (botón flotante propio) — fallback para
   * cuando no hay ninguna mascota registrada y el chat no puede montarse.
   */
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

/**
 * Asistente de voz flotante para pet_owner. Sustituye al widget de IA clínica
 * (reutilizado indebidamente del rol veterinario) por una experiencia de voz
 * en tiempo real con LiveKit.
 *
 * No persiste audio ni transcript.
 */
const OwnerVoiceAssistant = ({ open: controlledOpen, onOpenChange }: OwnerVoiceAssistantProps = {}) => {
  const isControlled = controlledOpen !== undefined
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false)
  const open = isControlled ? controlledOpen : uncontrolledOpen
  const setOpen = useCallback(
    (next: boolean) => {
      if (isControlled) onOpenChange?.(next)
      else setUncontrolledOpen(next)
    },
    [isControlled, onOpenChange],
  )
  const [phase, setPhase] = useState<VoiceConnectionState>('idle')
  const [details, setDetails] = useState<VoiceConnectionDetails | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const wantsConnectedRef = useRef(false)

  const releaseSlot = useCallback((sessionId: string) => {
    // Best-effort; keepalive para que sobreviva al cierre de la pestaña.
    try {
      const body = JSON.stringify({ sessionId })
      const blob = new Blob([body], { type: 'application/json' })
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/owner/voice/disconnect', blob)
        return
      }
      void fetch('/api/owner/voice/disconnect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      })
    } catch {
      // El slot se auto-purga por TTL en Redis.
    }
  }, [])

  const fetchToken = useCallback(async (): Promise<VoiceConnectionDetails> => {
    const res = await fetch('/api/owner/voice/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    })

    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string }
      if (res.status === 429) {
        throw new Error(
          'Has alcanzado el límite de sesiones. Espera un momento e inténtalo de nuevo.',
        )
      }
      if (res.status === 503) {
        throw new Error('El servicio de voz no está disponible ahora mismo.')
      }
      if (res.status === 403 || res.status === 404) {
        throw new Error('El asistente de voz no está disponible para tu cuenta.')
      }
      throw new Error(data.error ?? 'No se pudo iniciar la sesión de voz.')
    }

    return (await res.json()) as VoiceConnectionDetails
  }, [])

  const handleConnect = useCallback(async () => {
    setErrorMsg(null)
    setPhase('connecting')
    try {
      // Solicita permiso de micrófono ANTES de conectar (consentimiento).
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      // Liberamos el stream de prueba; LiveKit gestionará el suyo.
      stream.getTracks().forEach((t) => t.stop())

      const connDetails = await fetchToken()
      wantsConnectedRef.current = true
      setDetails(connDetails)
      setPhase('connected')
    } catch (err) {
      wantsConnectedRef.current = false
      const message =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Necesitamos permiso de micrófono para usar el asistente de voz.'
          : err instanceof Error
            ? err.message
            : 'No se pudo iniciar la sesión de voz.'
      setErrorMsg(message)
      setPhase('error')
    }
  }, [fetchToken])

  const handleDisconnect = useCallback(() => {
    wantsConnectedRef.current = false
    if (details?.sessionId) releaseSlot(details.sessionId)
    setDetails(null)
    setPhase('idle')
  }, [details, releaseSlot])

  const handleRoomDisconnected = useCallback(() => {
    if (details?.sessionId) releaseSlot(details.sessionId)
    setDetails(null)
    // Si el owner no colgó a propósito, ofrecemos recuperación.
    if (wantsConnectedRef.current) {
      setErrorMsg('Se perdió la conexión. Puedes reconectar cuando quieras.')
      setPhase('error')
    } else {
      setPhase('idle')
    }
  }, [details, releaseSlot])

  const handleRoomError = useCallback((err: Error) => {
    console.error('[voice] error de sala:', err)
    wantsConnectedRef.current = false
    setErrorMsg('Ocurrió un error en la conexión de voz.')
    setPhase('error')
  }, [])

  const handleClosePanel = useCallback(() => {
    if (phase === 'connected') handleDisconnect()
    setOpen(false)
    setPhase('idle')
    setErrorMsg(null)
  }, [phase, handleDisconnect, setOpen])

  return (
    <>
      {!open && !isControlled && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir asistente de voz"
          className="fixed bottom-[calc(148px+env(safe-area-inset-bottom))] right-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-lg transition-transform hover:scale-105 focus:outline-none focus:ring-2 focus:ring-indigo-300 md:bottom-24 md:right-6"
        >
          <Mic size={24} aria-hidden="true" />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Asistente de voz"
          className="fixed bottom-[calc(148px+env(safe-area-inset-bottom))] right-3 z-50 flex w-[calc(100vw-24px)] max-w-sm flex-col overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-2xl md:bottom-24 md:right-6"
        >
          <div className="flex items-center justify-between bg-indigo-600 px-5 py-4 text-white">
            <div className="flex items-center gap-2">
              <Mic size={20} aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold leading-tight">
                  Asistente de voz
                </h2>
                <p className="text-xs opacity-90">Información veterinaria verificada</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClosePanel}
              aria-label="Cerrar asistente de voz"
              className="flex h-8 w-8 items-center justify-center rounded-lg transition-colors hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/60"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="flex min-h-[320px] flex-col items-center justify-center px-5 py-6">
            {(phase === 'idle' || phase === 'consent') && (
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
                  <Mic size={32} aria-hidden="true" />
                </div>
                <p className="text-sm text-gray-600">
                  Habla con tu asistente de VetPlatform. Al conectar, pediremos
                  permiso para usar tu micrófono. No guardamos el audio ni la
                  conversación.
                </p>
                <button
                  type="button"
                  onClick={handleConnect}
                  className="mt-2 flex h-12 items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                >
                  <Mic size={18} aria-hidden="true" />
                  Conectar
                </button>
              </div>
            )}

            {phase === 'connecting' && (
              <div className="flex flex-col items-center gap-3 text-center">
                <div
                  className="h-10 w-10 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600"
                  role="status"
                  aria-label="Conectando"
                />
                <p className="text-sm text-gray-600">Conectando…</p>
              </div>
            )}

            {phase === 'error' && (
              <div className="flex flex-col items-center gap-4 text-center">
                <p className="text-sm text-red-600" role="alert">
                  {errorMsg ?? 'Ocurrió un error.'}
                </p>
                <button
                  type="button"
                  onClick={handleConnect}
                  className="flex h-12 items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                >
                  Reintentar
                </button>
              </div>
            )}

            {phase === 'connected' && details && (
              <LiveKitRoom
                serverUrl={details.url}
                token={details.token}
                connect
                audio
                video={false}
                onDisconnected={handleRoomDisconnected}
                onError={handleRoomError}
                className="w-full"
              >
                <VoiceSession onEnd={handleDisconnect} />
              </LiveKitRoom>
            )}
          </div>
        </div>
      )}
    </>
  )
}

export default OwnerVoiceAssistant
