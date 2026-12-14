'use client'

import React, { useEffect, useRef, useState, useCallback } from 'react'
import { 
  AlertCircle, RefreshCw, X
} from 'lucide-react'
import { useVideoCall } from '@/contexts/VideoCallContext'

interface JitsiRoomProps {
  jitsiServerUrl: string
  roomName: string
  jwt?: string
  role: 'vet' | 'owner'
  petName: string
  /** Nombre real del usuario para mostrarse en Jitsi (ej: "Dr. Juan Pérez") */
  userDisplayName?: string
  /** Título de la cita como subject de la sala (ej: "Consulta General - Max") */
  appointmentTitle?: string
  /** Oculta controles y overlays — para usarse en el modo PiP pequeño */
  compact?: boolean
  onHangup: (transcript?: string) => void
  onApiReady?: (api: any) => void
}

declare global {
  interface Window {
    JitsiMeetExternalAPI: any
  }
}

const CONNECTION_TIMEOUT_MS = 60_000

export default function JitsiRoom({
  jitsiServerUrl,
  roomName,
  jwt,
  role,
  petName,
  userDisplayName,
  appointmentTitle,
  compact = false,
  onHangup,
  onApiReady,
}: JitsiRoomProps) {
  const containerRef   = useRef<HTMLDivElement>(null)
  const apiRef         = useRef<any>(null)
  const timeoutRef     = useRef<ReturnType<typeof setTimeout> | null>(null)
  const themeTimersRef = useRef<ReturnType<typeof setTimeout>[]>([])
  const isConnectedRef = useRef(false)
  const videoCallContext = useVideoCall()
  const videoCallContextRef = useRef(videoCallContext)
  useEffect(() => {
    videoCallContextRef.current = videoCallContext
  }, [videoCallContext])

  const compactRef = useRef(compact)
  useEffect(() => {
    compactRef.current = compact
    const iframe = containerRef.current?.querySelector('iframe') as HTMLIFrameElement | null
    if (iframe) {
      try {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document
        if (iframeDoc) {
          const existingStyle = iframeDoc.getElementById('vp-pip-compact-css')
          if (compact && !existingStyle) {
            const style = iframeDoc.createElement('style')
            style.id = 'vp-pip-compact-css'
            style.textContent = `
              #new-toolbox, .toolbox-background, .subject, .subject-info-container, #subject,
              .conference-timer, #conference-timer, .recording-label, .filmstrip, #filmstrip,
              .filmstrip--enabled, .toolbox-content-wrapper, #toolbox, .notistack-SnackbarContainer,
              .watermark, .leftwatermark, .rightwatermark, .brand-watermark, .jitsi-watermark,
              .Watermarks, [class*='Watermarks'], .header-container, #header-container,
              .connection-indicator, .presence-label, .thumbnail__speaker-indicator { display: none !important; }
              #largeVideoWrapper, #largeVideoContainer, .videocontainer { width: 100% !important; height: 100% !important; }
            `
            iframeDoc.head.appendChild(style)
          } else if (!compact && existingStyle) {
            existingStyle.remove()
          }
        }
      } catch {
        /* cross-origin ignore */
      }
    }
  }, [compact])

  // Ref that always points to the latest initJitsi — prevents stale closure bug in polling setInterval
  const initJitsiRef   = useRef<() => boolean>(() => false)

  // Stale-closure prevention for callbacks
  const onHangupRef = useRef(onHangup)
  useEffect(() => { onHangupRef.current = onHangup }, [onHangup])

  const [error,        setError]        = useState<string | null>(null)
  const [localWarning, setLocalWarning] = useState<string | null>(null)
  const [permissionError, setPermissionError] = useState<string | null>(null)

  // ── Helpers ──────────────────────────────────────────────────────────
  const clearConnectionTimeout = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
  }

  const clearThemeTimers = () => {
    themeTimersRef.current.forEach(clearTimeout)
    themeTimersRef.current = []
  }

  const handleError = useCallback((msg: string) => {
    clearConnectionTimeout()
    clearThemeTimers()
    setError(msg)
  }, [])

  // ── Jitsi init ───────────────────────────────────────────────────────
  const initJitsi = useCallback((): boolean => {
    console.log('[JitsiRoom] initJitsi called. DOM node:', !!containerRef.current, 'API constructor:', !!window.JitsiMeetExternalAPI)
    if (!containerRef.current || !window.JitsiMeetExternalAPI) return false

    clearThemeTimers()

    // Dispose previous instance if any
    if (apiRef.current) {
      console.log('[JitsiRoom] Disposing existing Jitsi instance')
      try { apiRef.current.dispose() } catch (e) { console.error('[JitsiRoom] Dispose error:', e) }
      apiRef.current = null
    }

    // Reset all state for retry
    isConnectedRef.current = false
    setError(null)

    // Connection watchdog
    console.log('[JitsiRoom] Setting connection watchdog timer for', CONNECTION_TIMEOUT_MS, 'ms')
    timeoutRef.current = setTimeout(() => {
      console.warn('[JitsiRoom] Watchdog timed out!')
      handleError(
        'La conexión tardó demasiado. Verifica tu conexión a internet y que tu ' +
        'navegador tenga permisos de cámara y micrófono.'
      )
    }, CONNECTION_TIMEOUT_MS)

    try {
      const cleanDomain  = jitsiServerUrl.replace(/^https?:\/\//, '').replace(/\/+$/, '')
      const fallbackName = role === 'vet' ? 'Veterinario' : `Tutor (${petName})`
      const displayName  = userDisplayName ?? fallbackName

      const options: Record<string, unknown> = {
        roomName,
        subject:    compact ? '' : (appointmentTitle || 'Consulta Virtual'),
        width:      '100%',
        height:     '100%',
        parentNode: containerRef.current,
        configOverwrite: {
          startWithAudioMuted:       videoCallContextRef.current?.initialCallOptions?.startAudioMuted ?? false,
          startWithVideoMuted:       videoCallContextRef.current?.initialCallOptions?.startVideoMuted ?? false,
          prejoinPageEnabled:        false,
          prejoinConfig:             { enabled: false },
          disableDeepLinking:        true,
          disableThirdPartyRequests: false,
          notifications:             [],
          logging:                   { defaultLogLevel: 'error' },
          analytics:                 { disabled: true },
          hideConferenceSubject:     compact,
          hideConferenceTimer:       compact,
          hideRecordingLabel:        compact,
          hideParticipantsStats:     compact,
          filmstrip:                 { disabled: compact || role === 'owner' },
          toolbarButtons: (compact || role === 'owner') ? [] : [
            'microphone', 'camera', 'desktop', 'fullscreen',
            'fodeviceselection', 'hangup', 'chat',
            'tileview', 'filmstrip',
          ],
          p2p: {
            enabled: true,
            stunServers: [
              { urls: 'stun:stun.l.google.com:19302' },
              { urls: 'stun:stun1.l.google.com:19302' },
              { urls: 'stun:stun2.l.google.com:19302' },
              { urls: 'stun:meet-jit-si-turnrelay.jitsi.net:443' },
            ],
            preferredCodec: 'H264',
          },
          stunServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' },
            { urls: 'stun:meet-jit-si-turnrelay.jitsi.net:443' },
          ],
          videoQuality: {
            preferredCodec: 'H264',
          },
          codecPreferenceOrder: ['H264', 'VP8', 'VP9', 'AV1'],
          mobileCodecPreferenceOrder: ['H264', 'VP8', 'VP9', 'AV1'],
          dynamicBrandingUrl: '',
        },
        interfaceConfigOverwrite: {
          SHOW_JITSI_WATERMARK:      false,
          SHOW_WATERMARK_FOR_GUESTS: false,
          SHOW_BRAND_WATERMARK:      false,
          SHOW_POWERED_BY:           false,
          DEFAULT_LOGO_URL:          '',
          DEFAULT_WELCOME_PAGE_LOGO_URL: '',
          HIDE_DEEP_LINKING_LOGO:    true,
          JITSI_WATERMARK_LINK:      '',
          BRAND_WATERMARK_LINK:      '',
          DEFAULT_BACKGROUND:        '#0b0f19',
          TOOLBAR_BUTTONS: (compact || role === 'owner') ? [] : [
            'microphone', 'camera', 'desktop', 'fullscreen',
            'fodeviceselection', 'hangup', 'chat',
            'tileview', 'filmstrip',
          ],
        },
        userInfo: { displayName },
      }

      if (jwt) {
        options.jwt = jwt
      }

      console.log('[JitsiRoom] Initializing JitsiMeetExternalAPI on domain:', cleanDomain, 'Room:', roomName)
      const api = new window.JitsiMeetExternalAPI(cleanDomain, options)
      apiRef.current = api
      onApiReady?.(api)

      // Explicitly set permission policies on the iframe to ensure iOS, Android and PC browsers can access hardware
      const iframe = api.getIFrame()
      if (iframe) {
        console.log('[JitsiRoom] IFrame created successfully. Src:', iframe.getAttribute('src'))
        iframe.setAttribute(
          'allow',
          'camera *; microphone *; display-capture *; autoplay *; clipboard-write *; screen-wake-lock *; fullscreen *'
        )
        iframe.setAttribute('allowfullscreen', 'true')
        iframe.setAttribute('allowdisplaycapture', 'true')
        iframe.setAttribute('playsinline', 'true')
        iframe.setAttribute('webkit-playsinline', 'true')

        const injectThemeCSS = () => {
          try {
            const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document
            if (!iframeDoc) return
            if (compact || role === 'owner') {
              if (iframeDoc.getElementById('vp-pip-compact-css')) return
              const style = iframeDoc.createElement('style')
              style.id = 'vp-pip-compact-css'
              style.textContent = `
                #new-toolbox, .toolbox-background, .subject, .subject-info-container, #subject,
                .conference-timer, #conference-timer, .recording-label, .filmstrip, #filmstrip,
                .filmstrip--enabled, .toolbox-content-wrapper, #toolbox, .notistack-SnackbarContainer,
                .watermark, .leftwatermark, .rightwatermark, .brand-watermark, .jitsi-watermark,
                .Watermarks, [class*='Watermarks'], [class*='watermark'], .header-container, #header-container,
                .connection-indicator, .presence-label, .thumbnail__speaker-indicator,
                .deep-linking-mobile, .chrome-extension-banner, .powered-by,
                a[href*='jitsi.org'], a[href*='8x8.vc'] {
                  display: none !important; opacity: 0 !important; visibility: hidden !important;
                  width: 0 !important; height: 0 !important; pointer-events: none !important;
                }
                #largeVideoWrapper, #largeVideoContainer, .videocontainer, #videospace, html, body {
                  width: 100% !important; height: 100% !important; max-width: 100% !important; max-height: 100% !important;
                  overflow: hidden !important; background: #0b0f19 !important;
                }
              `
              iframeDoc.head.appendChild(style)
            } else {
              if (iframeDoc.getElementById('vp-theme-css')) return
              const themeStyle = iframeDoc.createElement('style')
              themeStyle.id = 'vp-theme-css'
              themeStyle.textContent = `
                .watermark, a.watermark, .leftwatermark, .rightwatermark, .brand-watermark,
                .jitsi-watermark, .Watermarks, [class*='watermark'], [class*='Watermark'], [class*='Watermarks'],
                .watermark-container, .watermark-wrapper, .loading-page__watermark, .loading-watermark,
                .welcome-watermark, .welcome-page-watermark, .deep-linking-logo, a[href*='jitsi.org'],
                a[href*='8x8.vc'], .powered-by, .chrome-extension-banner, .deep-linking-mobile {
                  display: none !important; opacity: 0 !important; visibility: hidden !important;
                  width: 0 !important; height: 0 !important; pointer-events: none !important;
                }
                #largeVideoWrapper, #largeVideoContainer, .videocontainer, #videospace {
                  width: 100% !important; height: 100% !important; max-width: 100% !important; max-height: 100% !important;
                }
              `
              iframeDoc.head.appendChild(themeStyle)
            }
          } catch {
            /* cross-origin ignore */
          }
        }

        iframe.addEventListener('load', injectThemeCSS)
        themeTimersRef.current.push(
          setTimeout(injectThemeCSS, 500),
          setTimeout(injectThemeCSS, 1500),
          setTimeout(injectThemeCSS, 3000)
        )
      } else {
        console.warn('[JitsiRoom] Jitsi IFrame was NOT found/created!')
      }

      // ── Core connection ─────────────────────────────────────────────
      api.addEventListener('videoConferenceJoined', () => {
        console.log('[JitsiRoom] Event: videoConferenceJoined')
        clearConnectionTimeout()
        isConnectedRef.current = true

        // Set real display name
        if (userDisplayName) api.executeCommand('displayName', userDisplayName)
        // Set appointment title as room subject only if not in compact mode
        if (appointmentTitle && !compact) api.executeCommand('subject', appointmentTitle)

        // Ensure camera activates on join on mobile devices if not explicitly muted
        if (!videoCallContextRef.current?.initialCallOptions?.startVideoMuted) {
          try {
            api.isVideoMuted?.().then?.((muted: boolean) => {
              if (muted) {
                console.log('[JitsiRoom] Video muted on join, unmuting')
                api.executeCommand('toggleVideo')
              }
            }).catch(() => {})
          } catch { /* ignore */ }
        }
      })

      api.addEventListener('readyToClose',        () => onHangupRef.current())
      api.addEventListener('videoConferenceLeft', () => {
        onHangupRef.current()
      })

      // ── Recording state ─────────────────────────────────────────────
      api.addEventListener('recordingStatusChanged', ({ error: recError }: { on: boolean; error?: string }) => {
        if (recError) {
          const isJibriUnavailable =
            recError.toLowerCase().includes('jibri') ||
            recError.toLowerCase().includes('not available') ||
            recError.toLowerCase().includes('no jibri')
          setLocalWarning(
            isJibriUnavailable
              ? 'La grabación no está disponible en este servidor. Contacta al administrador.'
              : `Error de grabación: ${recError}`
          )
        }
      })

      // ── P2P data channel messages ────────────────────────────────────
      api.addEventListener('endpointTextMessageReceived', (ev: any) => {
        try {
          const data = JSON.parse(ev.eventData?.text ?? '{}')
          if (data.action === 'vetplatform:requestScreenShare') {
            setLocalWarning('El veterinario solicita que compartas tu pantalla para mostrar a tu mascota.')
          }
        } catch { /* non-JSON messages ignored */ }
      })

      // ── UX warnings ─────────────────────────────────────────────────
      api.addEventListener('talkingWhileMutedNotification', () => {
        setLocalWarning('Estás hablando pero tu micrófono está silenciado. Toca el micrófono para activar tu audio.')
      })

      api.addEventListener('noAudioSignalDetected', () => {
        setLocalWarning('No se detecta señal de tu micrófono. Verifica la conexión o los permisos.')
      })

      api.addEventListener('suspendDetected', () => {
        setLocalWarning('Se detectó suspensión del equipo. Si la llamada se congela, por favor reintenta.')
      })

      api.addEventListener('cameraError', (event: any) => {
        console.warn('Camera error event:', event)
        const msg = 'No se pudo acceder a tu cámara. Asegúrate de dar los permisos en tu navegador.'
        setPermissionError(msg)
        videoCallContextRef.current?.setCallError(msg)
      })

      api.addEventListener('micError', (event: any) => {
        console.warn('Mic error event:', event)
        const msg = 'No se pudo acceder a tu micrófono. Asegúrate de dar los permisos en tu navegador.'
        setPermissionError(msg)
        videoCallContextRef.current?.setCallError(msg)
      })

      api.addEventListener('connectionQualityChanged', (event: any) => {
        if (event.quality && event.quality < 30) {
           setLocalWarning('Tu cobertura de internet parece deficiente. La videollamada podría ser inestable.')
        }
      })

      api.addEventListener('participantConnectionStatusChanged', (event: any) => {
        if (event.connectionStatus === 'interrupted' || event.connectionStatus === 'inactive') {
           setLocalWarning('La conexión del otro participante es inestable o se ha perdido.')
        }
      })

      // ── Connection errors ────────────────────────────────────────────
      api.addEventListener('errorOccurred', (event: any) => {
        const type    = String(event?.error?.type    || event?.type    || '')
        const message = String(event?.error?.message || event?.message || '')
        console.warn('[JitsiRoom] Event: errorOccurred. Type:', type, 'Message:', message, 'Full error payload:', event)

        if (
          type.includes('media') || type.includes('device') ||
          message.toLowerCase().includes('permission') ||
          message.toLowerCase().includes('camera') ||
          message.toLowerCase().includes('microphone')
        ) {
          handleError(
            'No se pudo acceder a la cámara o al micrófono. ' +
            'Asegúrate de que los permisos estén habilitados en tu navegador.'
          )
          return
        }

        // Only handle real fatal conference errors
        if (
          type.includes('fatal') ||
          type.includes('authentication') ||
          type.includes('token') ||
          message.toLowerCase().includes('token') ||
          type === 'conference.connectionError'
        ) {
          handleError(`Error crítico de videollamada: ${message || type}`)
          return
        }

        // Non-fatal internal warnings are logged but do not abort the call
        console.warn('[JitsiRoom] Non-fatal error ignored:', type, message)
      })
      return true
    } catch (err) {
      console.error('[JitsiRoom] Catastrophic error in initJitsi catch:', err)
      handleError('No se pudo inicializar la sala de videollamada. ' + String(err))
      return false
    }
  }, [jitsiServerUrl, roomName, jwt, role, petName, userDisplayName, appointmentTitle, compact, handleError, onApiReady])

  // Keep initJitsiRef always pointing to the latest initJitsi callback
  useEffect(() => {
    initJitsiRef.current = initJitsi
  }, [initJitsi])

  // Auto-dismiss local warnings after 6 seconds
  useEffect(() => {
    if (localWarning) {
      const timer = setTimeout(() => setLocalWarning(null), 6_000)
      return () => clearTimeout(timer)
    }
  }, [localWarning])

  // ── Load Jitsi SDK ───────────────────────────────────────────────────
  useEffect(() => {
    const cleanDomain = jitsiServerUrl.replace(/\/$/, '')
    const isJaaS      = roomName.startsWith('vpaas-magic-cookie')
    let scriptUrl     = `${cleanDomain}/external_api.js`

    if (isJaaS && roomName.includes('/')) {
      const appId = roomName.split('/')[0]
      scriptUrl = `${cleanDomain}/${appId}/external_api.js`
    }

    let pollInterval: ReturnType<typeof setInterval> | null = null
    let maxTimeoutTimer: ReturnType<typeof setTimeout> | null = null
    let attachedScript: HTMLScriptElement | null = null
    let attachedLoadHandler: (() => void) | null = null

    const loadAndInit = () => {
      const callInit = () => initJitsiRef.current()

      // 1. Si el SDK ya está en memoria, inicializar inmediatamente
      if (typeof window !== 'undefined' && window.JitsiMeetExternalAPI) {
        console.log('[JitsiRoom] Jitsi SDK already loaded on window. Calling initJitsi immediately.')
        if (callInit()) return
      }

      // 2. Si el script ya existe en el DOM, esperar polling o recargar si quedó huérfano
      const existing = document.querySelector(`script[src="${scriptUrl}"]`) as HTMLScriptElement | null
      if (existing && !window.JitsiMeetExternalAPI) {
        // Si el script ya existía pero la API no está, remover el tag para forzar recarga limpia
        existing.remove()
      }

      // 3. Polling de seguridad de alta frecuencia
      pollInterval = setInterval(() => {
        if (window.JitsiMeetExternalAPI) {
          if (callInit()) {
            if (pollInterval) clearInterval(pollInterval)
            pollInterval = null
          }
        }
      }, 50)

      maxTimeoutTimer = setTimeout(() => {
        if (pollInterval) {
          clearInterval(pollInterval)
          pollInterval = null
        }
      }, CONNECTION_TIMEOUT_MS)

      // 4. Crear e inyectar el script tag
      console.log('[JitsiRoom] Appending Jitsi script tag:', scriptUrl)
      const script = document.createElement('script')
      script.src = scriptUrl
      script.async = true

      const onNewScriptLoad = () => {
        console.log('[JitsiRoom] Script onload fired.')
        if (callInit()) {
          if (pollInterval) clearInterval(pollInterval)
          pollInterval = null
          script.removeEventListener('load', onNewScriptLoad)
        }
      }
      attachedScript = script
      attachedLoadHandler = onNewScriptLoad
      script.addEventListener('load', onNewScriptLoad)

      script.onerror = () => {
        console.error('[JitsiRoom] Script load failed:', scriptUrl)
        if (pollInterval) {
          clearInterval(pollInterval)
          pollInterval = null
        }
        handleError('No se pudo cargar el módulo de videollamada. Verifica tu conexión a internet.')
      }

      document.body.appendChild(script)
    }

    loadAndInit()

    return () => {
      clearConnectionTimeout()
      clearThemeTimers()
      if (pollInterval) clearInterval(pollInterval)
      if (maxTimeoutTimer) clearTimeout(maxTimeoutTimer)
      if (attachedScript && attachedLoadHandler) {
        attachedScript.removeEventListener('load', attachedLoadHandler)
      }
      if (apiRef.current) {
        console.log('[JitsiRoom] useEffect cleanup: Disposing Jitsi instance')
        try { apiRef.current.dispose() } catch (e) { console.error('[JitsiRoom] Dispose error in cleanup:', e) }
        apiRef.current = null
      }
    }
  }, [jitsiServerUrl, roomName, jwt, handleError])

  return (
    <div
      className={`relative w-full h-full bg-[#0b0f19] overflow-hidden flex flex-col ${compact ? '' : 'min-h-0 rounded-none sm:rounded-2xl'}`}
    >
      <style>{`
        @keyframes jitsi-pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
        @keyframes jitsi-spin {
          to { transform: rotate(360deg); }
        }
        .jitsi-mount-point iframe,
        .jitsi-iframe-container iframe,
        div[data-jitsi-container] iframe,
        iframe {
          position: absolute !important;
          top: 0 !important;
          left: 0 !important;
          width: 100% !important;
          height: 100% !important;
          max-width: 100% !important;
          max-height: 100% !important;
          border: 0 !important;
          margin: 0 !important;
          padding: 0 !important;
          display: block !important;
          object-fit: cover !important;
        }
      `}</style>

      {/* ── Video Area ────────────────────────────────────────── */}
      <div className="flex-1 w-full h-full relative overflow-hidden flex flex-col min-h-0">
        {/* Permanent Permission Error Overlay */}
        {permissionError && (
          <div className="absolute top-4 left-4 right-4 z-50 bg-red-500/90 text-white px-4 py-3 rounded-xl flex items-start gap-3 shadow-lg backdrop-blur-sm">
            <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
            <span className="flex-1 font-body leading-relaxed text-sm font-medium">{permissionError}</span>
            <button onClick={() => { setPermissionError(null); videoCallContext?.setCallError(null) }} className="bg-transparent border-none text-white cursor-pointer opacity-80 hover:opacity-100 p-0">
              <X size={18} />
            </button>
          </div>
        )}

        {/* Temporary Warnings (auto-hide) */}
        {localWarning && !compact && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 bg-red-500/95 backdrop-blur-md border border-white/15 rounded-xl px-4 py-2.5 text-white text-xs flex items-center gap-2 shadow-2xl max-w-[90%] w-[380px]">
            <AlertCircle size={16} className="shrink-0" />
            <span className="flex-1 font-body leading-relaxed">{localWarning}</span>
            <button onClick={() => setLocalWarning(null)} className="bg-transparent border-none text-white cursor-pointer opacity-80 hover:opacity-100 p-0 transition-opacity">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Floating Server Tier Indicator (Only visible for vet/admin roles, never tutors) */}
        {!compact && !error && role !== 'owner' && (
          <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-slate-900/80 hover:bg-slate-900/95 backdrop-blur-md border border-white/10 rounded-full px-3 py-1 shadow-lg transition-all">
            <span className={`w-2 h-2 rounded-full animate-pulse ${jitsiServerUrl.includes('8x8.vc') ? 'bg-indigo-400' : 'bg-emerald-400'}`} />
            <span className="text-[11px] font-semibold text-slate-200">
              {jitsiServerUrl.includes('8x8.vc') ? 'Servidor Rápido' : 'Servidor Local'}
            </span>
          </div>
        )}

        {/* ── Error overlay ───────────────────────────────────────── */}
        {error && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#0b0f19] text-white p-6 text-center">
            <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mb-4 border border-red-500/20">
              <AlertCircle size={32} />
            </div>
            <h3 className="text-xl font-bold mb-2">Error de Conexión</h3>
            <p className="text-gray-400 max-w-md mb-6 text-sm leading-relaxed">{error}</p>
            <div className="flex flex-wrap gap-3 justify-center items-center">
              <button
                type="button"
                onClick={() => initJitsi()}
                className="flex items-center gap-2 px-6 py-2.5 bg-[var(--vp-coral,#ef4444)] hover:brightness-110
                           text-white font-bold rounded-xl transition duration-200 text-sm shadow-md cursor-pointer"
              >
                <RefreshCw size={15} />
                Reintentar Conexión
              </button>
              <button
                type="button"
                onClick={() => onHangup?.()}
                className="px-5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold
                           rounded-xl transition duration-200 text-sm cursor-pointer"
              >
                Volver
              </button>
            </div>
          </div>
        )}

        {/* ── Jitsi iframe mount point ─────────────────────────────── */}
        <div ref={containerRef} data-jitsi-container="true" className="w-full h-full absolute inset-0 z-10 overflow-hidden" />
      </div>
    </div>
  )
}
