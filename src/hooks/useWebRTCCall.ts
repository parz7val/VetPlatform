import { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import { createClient, getCleanChannel } from '@/lib/supabase/client'
import { getRTCConfiguration } from '@/lib/webrtc'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { WebRTCCallState, WebRTCSignalPayload } from './webrtc/types'
import { useWebRTCMedia } from './webrtc/useWebRTCMedia'
import { useWebRTCNetworkQuality } from './webrtc/useWebRTCNetworkQuality'

export type { WebRTCCallState } from './webrtc/types'

/**
 * Hook modularizado para gestionar videollamadas WebRTC P2P
 * utilizando Supabase Broadcast como canal de señalización.
 */
export function useWebRTCCall(
  appointmentId: string,
  role: 'vet' | 'owner',
  iceServers?: RTCIceServer[]
): WebRTCCallState {
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  const [connectionState, setConnectionState] = useState<RTCIceConnectionState | null>(null)

  const media = useWebRTCMedia()

  const peerConnectionRef = useRef<RTCPeerConnection | null>(null)
  const supabaseChannelRef = useRef<RealtimeChannel | null>(null)
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([])
  const localOutgoingCandidatesRef = useRef<any[]>([])
  const isChannelSubscribedRef = useRef<boolean>(false)
  const initCallRef = useRef<(() => Promise<void>) | null>(null)
  const initialOfferTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Monitoreo de calidad de red mediante RTT
  const networkQuality = useWebRTCNetworkQuality(peerConnectionRef, appointmentId)

  // Limpieza completa de recursos
  const cleanup = useCallback(async () => {
    media.stopMedia()

    if (peerConnectionRef.current) {
      const pc = peerConnectionRef.current
      pc.onicecandidate = null
      pc.ontrack = null
      pc.oniceconnectionstatechange = null
      pc.onsignalingstatechange = null
      pc.onconnectionstatechange = null
      pc.close()
      peerConnectionRef.current = null
      setRemoteStream(null)
      setConnectionState(null)
    }

    if (supabaseChannelRef.current) {
      try {
        supabaseChannelRef.current.send({
          type: 'broadcast',
          event: 'webrtc-signal',
          payload: {
            sender: role,
            type: 'leave',
          },
        })
      } catch {}
      const supabase = createClient()
      supabase.removeChannel(supabaseChannelRef.current)
      supabaseChannelRef.current = null
    }

    isChannelSubscribedRef.current = false
    localOutgoingCandidatesRef.current = []
    pendingCandidatesRef.current = []
  }, [role, media])

  const iceServersKey = useMemo(() => JSON.stringify(iceServers || []), [iceServers])

  // Inicializar llamada WebRTC
  useEffect(() => {
    if (!appointmentId || appointmentId === '__disabled__') return

    let isCancelled = false
    const supabase = createClient()
    const rtcConfig: RTCConfiguration =
      iceServers && iceServers.length > 0
        ? { iceServers, iceCandidatePoolSize: 0 }
        : getRTCConfiguration()

    const initCall = async (forceRequest: boolean = false) => {
      try {
        console.warn(`[WebRTC] [${role}] initCall starting. Context:`, {
          origin: typeof window !== 'undefined' ? window.location.origin : 'unknown',
          isSecureContext: typeof window !== 'undefined' ? window.isSecureContext : false,
          hasLocalStream: Boolean(media.localStreamRef.current),
        })

        const stream = await media.acquireMediaStream(role, forceRequest)
        if (isCancelled) {
          stream?.getTracks().forEach((track) => track.stop())
          return
        }

        // Configuración de la conexión Peer
        const recreatePeerConnection = () => {
          if (peerConnectionRef.current) {
            const oldPc = peerConnectionRef.current
            oldPc.onicecandidate = null
            oldPc.ontrack = null
            oldPc.oniceconnectionstatechange = null
            oldPc.onsignalingstatechange = null
            oldPc.onconnectionstatechange = null
            oldPc.close()
            peerConnectionRef.current = null
          }

          pendingCandidatesRef.current = []

          const pc = new RTCPeerConnection(rtcConfig)
          peerConnectionRef.current = pc

          // Vincular pistas locales a la conexión
          const activeStream =
            media.localStreamRef.current &&
            media.localStreamRef.current.getTracks().some((t) => t.readyState === 'live')
              ? media.localStreamRef.current
              : stream

          if (activeStream) {
            activeStream.getTracks().forEach((track) => {
              if (track.readyState === 'live') {
                pc.addTrack(track, activeStream)
              }
            })
          }

          // Asegurar transceivers audio/video para garantizar secciones m= en SDP
          try {
            const senders = pc.getSenders()
            if (!senders.some((s) => s.track?.kind === 'audio')) {
              pc.addTransceiver('audio', { direction: 'sendrecv' })
            }
            if (!senders.some((s) => s.track?.kind === 'video')) {
              pc.addTransceiver('video', { direction: 'recvonly' })
            }
          } catch (e) {
            console.warn('[WebRTC] Transceiver ensure fallback:', e)
          }

          console.warn(
            `[WebRTC] [${role}] recreatePeerConnection: activeStream tracks:`,
            activeStream?.getTracks().map((t) => `${t.kind}:${t.readyState}`) || 'NONE',
            'Senders:',
            pc.getSenders().map((s) => `${s.track?.kind || 'transceiver-null'}:${s.track?.readyState || 'none'}`)
          )

          // Instanciar stream remoto acumulador
          const remoteMediaStream = new MediaStream()

          pc.ontrack = (event) => {
            console.log(`[WebRTC] ontrack received: ${event.track.kind}`)
            const incomingStream = event.streams && event.streams[0] ? event.streams[0] : null
            if (incomingStream) {
              incomingStream.getTracks().forEach((track) => {
                if (!remoteMediaStream.getTracks().some((t) => t.id === track.id)) {
                  remoteMediaStream.addTrack(track)
                }
              })
            } else if (event.track) {
              if (!remoteMediaStream.getTracks().some((t) => t.id === event.track.id)) {
                remoteMediaStream.addTrack(event.track)
              }
            }

            // Crear una nueva referencia de MediaStream para re-renderizado
            setRemoteStream(new MediaStream(remoteMediaStream.getTracks()))
          }

          // Escuchar estado de conexión de candidatos ICE
          pc.oniceconnectionstatechange = () => {
            console.warn(`[WebRTC] [${role}] pc.iceConnectionState: ${pc.iceConnectionState}`)
            setConnectionState(pc.iceConnectionState)

            if (pc.iceConnectionState === 'failed') {
              console.warn('[WebRTC] Connection failed. Triggering ICE Restart...')
              triggerIceRestart()
            }
          }

          pc.onicecandidateerror = (event: any) => {
            console.error(`[WebRTC] [${role}] ICE Candidate Error:`, {
              code: event.errorCode,
              text: event.errorText,
              url: event.url,
              address: event.address,
              port: event.port,
            })
          }

          pc.onicegatheringstatechange = () => {
            console.warn(`[WebRTC] [${role}] iceGatheringState: ${pc.iceGatheringState}`)
          }

          // Transmitir candidatos ICE descubiertos
          pc.onicecandidate = (event) => {
            if (event.candidate) {
              const candPayload =
                typeof event.candidate.toJSON === 'function' ? event.candidate.toJSON() : event.candidate
              console.warn(`[WebRTC] [${role}] Generated ICE candidate:`, event.candidate.candidate?.slice(0, 80))
              if (supabaseChannelRef.current && isChannelSubscribedRef.current) {
                supabaseChannelRef.current
                  .send({
                    type: 'broadcast',
                    event: 'webrtc-signal',
                    payload: {
                      sender: role,
                      type: 'candidate',
                      candidate: candPayload,
                    },
                  })
                  .catch((err) => console.warn(`[WebRTC] [${role}] Candidate send error:`, err))
              } else {
                console.warn(`[WebRTC] [${role}] Buffering local outgoing candidate`)
                localOutgoingCandidatesRef.current.push(candPayload)
              }
            } else {
              console.warn(
                `[WebRTC] [${role}] ICE gathering complete. Local SDP candidates:`,
                pc.localDescription?.sdp?.split('\n').filter((l) => l.startsWith('a=candidate')).length || 0
              )
            }
          }

          pc.onconnectionstatechange = () => {
            console.warn(`[WebRTC] [${role}] pc.connectionState: ${pc.connectionState}`)
            if (pc.connectionState === 'connected') {
              setConnectionState('connected')
            } else if (pc.connectionState === 'failed') {
              setConnectionState('failed')
              triggerIceRestart()
            }
          }

          return pc
        }

        const triggerIceRestart = async () => {
          const pc = peerConnectionRef.current
          if (!pc) return

          if (role === 'vet') {
            try {
              console.warn('[WebRTC] [vet] Triggering ICE restart...')
              const offer = await pc.createOffer({ iceRestart: true })
              await pc.setLocalDescription(offer)
              supabaseChannelRef.current?.send({
                type: 'broadcast',
                event: 'webrtc-signal',
                payload: {
                  sender: role,
                  type: 'offer',
                  sdp: offer,
                },
              })
            } catch (err) {
              console.error('[WebRTC] ICE Restart offer failed:', err)
            }
          } else {
            console.warn('[WebRTC] [owner] Requesting ICE restart from vet...')
            supabaseChannelRef.current?.send({
              type: 'broadcast',
              event: 'webrtc-signal',
              payload: {
                sender: role,
                type: 'ice-restart-request',
              },
            })
          }
        }

        let isOffering = false

        const sendOffer = async (targetPc: RTCPeerConnection) => {
          if (isOffering) {
            console.warn('[WebRTC] Offer already being prepared. Skipping concurrent offer.')
            return
          }
          try {
            if (targetPc.signalingState !== 'stable') {
              console.warn('[WebRTC] Skipping offer creation, signaling state is:', targetPc.signalingState)
              return
            }
            isOffering = true
            if (initialOfferTimeoutRef.current) {
              clearTimeout(initialOfferTimeoutRef.current)
              initialOfferTimeoutRef.current = null
            }
            console.warn(`[WebRTC] [${role}] Creating & sending offer...`)
            const offer = await targetPc.createOffer({
              offerToReceiveAudio: true,
              offerToReceiveVideo: true,
            })
            await targetPc.setLocalDescription(offer)
            await supabaseChannelRef.current?.send({
              type: 'broadcast',
              event: 'webrtc-signal',
              payload: {
                sender: role,
                type: 'offer',
                sdp: offer,
              },
            })
          } catch (e) {
            console.error('[WebRTC Offer Error]:', e)
          } finally {
            isOffering = false
          }
        }

        // Crear conexión Peer inicial
        recreatePeerConnection()

        // Configurar canal de señalización en tiempo real
        const channel = getCleanChannel(supabase, `webrtc_signal:${appointmentId}`)
        supabaseChannelRef.current = channel

        channel
          .on('broadcast', { event: 'webrtc-signal' }, async ({ payload }: { payload: WebRTCSignalPayload }) => {
            if (payload.sender === role) return

            try {
              if (payload.type === 'join') {
                console.warn(`[WebRTC] [${role}] Peer '${payload.sender}' joined. Handshaking...`)
                if (role === 'owner') {
                  channel.send({
                    type: 'broadcast',
                    event: 'webrtc-signal',
                    payload: {
                      sender: role,
                      type: 'join-ack',
                    },
                  })
                } else if (role === 'vet') {
                  const pc = peerConnectionRef.current
                  const isAlreadyConnected =
                    pc &&
                    (pc.connectionState === 'connected' ||
                      pc.iceConnectionState === 'connected' ||
                      pc.iceConnectionState === 'completed')
                  if (isAlreadyConnected) return
                  if (pc && pc.signalingState === 'have-local-offer') {
                    const freshPc = recreatePeerConnection()
                    await sendOffer(freshPc)
                    return
                  }
                  if (isOffering) return
                  const targetPc = pc && pc.signalingState === 'stable' ? pc : recreatePeerConnection()
                  await sendOffer(targetPc)
                }
              } else if (payload.type === 'join-ack') {
                console.warn(`[WebRTC] [${role}] Peer '${payload.sender}' acknowledged join. Initiating offer...`)
                if (role === 'vet') {
                  const pc = peerConnectionRef.current
                  const isAlreadyConnected =
                    pc &&
                    (pc.connectionState === 'connected' ||
                      pc.iceConnectionState === 'connected' ||
                      pc.iceConnectionState === 'completed')
                  if (isAlreadyConnected) return
                  if (pc && pc.signalingState === 'have-local-offer') return
                  if (isOffering) return
                  const targetPc = pc && pc.signalingState === 'stable' ? pc : recreatePeerConnection()
                  await sendOffer(targetPc)
                }
              } else if (payload.type === 'ice-restart-request') {
                console.warn('[WebRTC] Received ICE restart request from peer')
                if (role === 'vet') {
                  await triggerIceRestart()
                }
              } else if (payload.type === 'leave') {
                console.warn(`[WebRTC] Peer '${payload.sender}' left the call`)
                setRemoteStream(null)
                setConnectionState('disconnected')
              } else if (payload.type === 'offer' && payload.sdp) {
                console.warn(`[WebRTC] [${role}] Received offer from ${payload.sender}`)
                let pc = peerConnectionRef.current
                if (!pc || pc.signalingState !== 'stable') {
                  pc = recreatePeerConnection()
                }
                await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
                const answer = await pc.createAnswer()
                await pc.setLocalDescription(answer)
                await channel.send({
                  type: 'broadcast',
                  event: 'webrtc-signal',
                  payload: {
                    sender: role,
                    type: 'answer',
                    sdp: answer,
                  },
                })

                while (pendingCandidatesRef.current.length > 0) {
                  const cand = pendingCandidatesRef.current.shift()
                  if (cand && (cand.candidate || cand.sdpMid !== undefined || cand.sdpMLineIndex !== undefined)) {
                    await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {})
                  }
                }
              } else if (payload.type === 'answer' && payload.sdp) {
                console.warn(`[WebRTC] [${role}] Received answer from ${payload.sender}`)
                if (initialOfferTimeoutRef.current) {
                  clearTimeout(initialOfferTimeoutRef.current)
                  initialOfferTimeoutRef.current = null
                }
                const pc = peerConnectionRef.current
                if (pc && pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp))
                  while (pendingCandidatesRef.current.length > 0) {
                    const cand = pendingCandidatesRef.current.shift()
                    if (cand && (cand.candidate || cand.sdpMid !== undefined || cand.sdpMLineIndex !== undefined)) {
                      await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {})
                    }
                  }
                }
              } else if (payload.type === 'candidate' && payload.candidate) {
                const pc = peerConnectionRef.current
                const candidateInit = payload.candidate
                if (
                  !candidateInit ||
                  (!candidateInit.candidate &&
                    candidateInit.sdpMid === undefined &&
                    candidateInit.sdpMLineIndex === undefined)
                ) {
                  return
                }
                if (pc && pc.remoteDescription && pc.signalingState !== 'closed') {
                  await pc.addIceCandidate(new RTCIceCandidate(candidateInit)).catch((e) => {
                    console.warn('[WebRTC] addIceCandidate non-fatal warning:', e?.message)
                  })
                } else {
                  pendingCandidatesRef.current.push(candidateInit)
                }
              }
            } catch (err) {
              console.error('[WebRTC Signaling Error]:', err)
            }
          })
          .subscribe(async (status) => {
            console.warn(`[WebRTC] [${role}] Channel subscription status: ${status}`)
            if (status === 'SUBSCRIBED') {
              isChannelSubscribedRef.current = true
              while (localOutgoingCandidatesRef.current.length > 0) {
                const cand = localOutgoingCandidatesRef.current.shift()
                if (cand) {
                  channel
                    .send({
                      type: 'broadcast',
                      event: 'webrtc-signal',
                      payload: {
                        sender: role,
                        type: 'candidate',
                        candidate: cand,
                      },
                    })
                    .catch(() => {})
                }
              }

              channel.send({
                type: 'broadcast',
                event: 'webrtc-signal',
                payload: {
                  sender: role,
                  type: 'join',
                },
              })

              if (role === 'vet') {
                initialOfferTimeoutRef.current = setTimeout(async () => {
                  const pc = peerConnectionRef.current
                  if (pc && pc.signalingState === 'stable' && !isOffering && !pc.remoteDescription) {
                    console.warn('[WebRTC] Timeout fallback: sending proactive offer...')
                    await sendOffer(pc)
                  }
                }, 2500)
              }
            } else {
              isChannelSubscribedRef.current = false
            }
          })
      } catch (err: any) {
        console.error('Error al inicializar llamada WebRTC:', err)
        media.handleMediaError(err)
        await cleanup()
      }
    }

    initCallRef.current = () => initCall(true)
    initCall()

    return () => {
      isCancelled = true
      if (initialOfferTimeoutRef.current) {
        clearTimeout(initialOfferTimeoutRef.current)
        initialOfferTimeoutRef.current = null
      }
      cleanup()
    }
  }, [appointmentId, role, cleanup, iceServersKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const hangUp = useCallback(async () => {
    await cleanup()
  }, [cleanup])

  const requestPermissions = useCallback(async () => {
    if (initCallRef.current) {
      await initCallRef.current()
    }
  }, [])

  const setVideoDevice = useCallback(
    async (deviceId: string) => {
      await media.setVideoDevice(deviceId, peerConnectionRef.current)
    },
    [media]
  )

  const setAudioDevice = useCallback(
    async (deviceId: string) => {
      await media.setAudioDevice(deviceId, peerConnectionRef.current)
    },
    [media]
  )

  return {
    localStream: media.localStream,
    remoteStream,
    connectionState,
    isMicMuted: media.isMicMuted,
    isCamOff: media.isCamOff,
    error: media.error,
    audioDevices: media.audioDevices,
    videoDevices: media.videoDevices,
    selectedAudioId: media.selectedAudioId,
    selectedVideoId: media.selectedVideoId,
    networkQuality,
    muteMic: media.muteMic,
    toggleCamera: media.toggleCamera,
    hangUp,
    setAudioDevice,
    setVideoDevice,
    permissionState: media.permissionState,
    requestPermissions,
  }
}
