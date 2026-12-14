'use client'

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { usePathname } from 'next/navigation'
import { useCallSession } from '@/hooks/useCallSession'
import { useVideoProvider } from '@/hooks/useVideoProvider'

export interface VideoCallContextType {
  appointmentId: string | null
  role: 'vet' | 'owner' | null
  petName: string
  dateLabel: string
  isOpen: boolean
  isPiP: boolean
  isVideoCall: boolean
  tokenData: any
  initialCallOptions?: { startAudioMuted?: boolean; startVideoMuted?: boolean; isVideo?: boolean }
  tokenLoading: boolean
  tokenError: string | null
  provider: 'webrtc' | 'jitsi' | null
  providerLoading: boolean
  remoteStream: MediaStream | null
  setRemoteStream: (stream: MediaStream | null) => void
  vetInRoom: boolean
  ownerInRoom: boolean
  sessionStatus: string
  openCall: (appointmentId: string, role: 'vet' | 'owner', petName: string, dateLabel: string, options?: { startAudioMuted?: boolean; startVideoMuted?: boolean; isVideo?: boolean; tier?: 'low' | 'fast' }) => Promise<void>
  closeCall: () => Promise<void>
  setPiP: (pip: boolean) => void
  triggerSentinelId: string | null
  setTriggerSentinelId: (id: string | null) => void
  callError: string | null
  setCallError: (err: string | null) => void
  serverTier: 'low' | 'fast'
  switchServerTier: (tier: 'low' | 'fast') => Promise<void>
  switchToCloudFallback?: () => Promise<void>
}

const VideoCallContext = createContext<VideoCallContextType | undefined>(undefined)

export function VideoCallProvider({ children }: { children: React.ReactNode }) {
  const [appointmentId, setAppointmentId] = useState<string | null>(null)
  const [role, setRole] = useState<'vet' | 'owner' | null>(null)
  const [petName, setPetName] = useState('')
  const [dateLabel, setDateLabel] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [isPiP, setPiP] = useState(false)
  const [isVideoCall, setIsVideoCall] = useState(true)
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null)
  
  const [tokenData, setTokenData] = useState<any>(null)
  const [initialCallOptions, setInitialCallOptions] = useState<{ startAudioMuted?: boolean; startVideoMuted?: boolean; isVideo?: boolean } | undefined>(undefined)
  const [tokenLoading, setTokenLoading] = useState(false)
  const [tokenError, setTokenError] = useState<string | null>(null)
  const [triggerSentinelId, setTriggerSentinelId] = useState<string | null>(null)
  const [callError, setCallError] = useState<string | null>(null)

  const pathname = usePathname()
  const { provider, isLoading: providerLoading } = useVideoProvider()

  // Connect useCallSession hook using either active appointmentId or disabled dummy
  const activeAppointmentId = appointmentId || '__disabled__'
  const {
    vetInRoom,
    ownerInRoom,
    sessionStatus,
    ring,
    accept,
    end,
    trackPresence,
    untrackPresence
  } = useCallSession(activeAppointmentId)

  // Auto-PiP on page navigation (if not on appointment page)
  useEffect(() => {
    if (!isOpen || role !== 'vet' || !appointmentId) return
    
    // Normalize path and appointmentId to avoid casing/query/trailing-slash mismatches
    const cleanPath = (pathname || '').toLowerCase().split('?')[0].replace(/\/+$/, '')
    const targetPath = `/vet/consultation/${appointmentId.toLowerCase()}`
    const isAtConsultationWorkspace = cleanPath.includes(targetPath)
    
    setPiP(!isAtConsultationWorkspace)
  }, [pathname, isOpen, role, appointmentId])

  // Presence tracking inside Context (lifecycle tied strictly to call open/close)
  useEffect(() => {
    if (!isOpen || !appointmentId || !role) return

    trackPresence(role)

    return () => {
      untrackPresence()
    }
  }, [isOpen, appointmentId, role, trackPresence, untrackPresence])

  // Signaling state machine (ring / accept transitions)
  useEffect(() => {
    if (!isOpen || !appointmentId || !role) return

    const initCallSession = async () => {
      if (role === 'owner') {
        if (sessionStatus === 'idle') {
          try {
            await ring('owner')
          } catch (err: unknown) {
            console.warn('[VideoCallContext] ring warning (non-fatal):', err)
          }
        }
      } else {
        try {
          if (sessionStatus === 'ringing') {
            await accept()
          } else if (sessionStatus === 'idle') {
            await ring('vet')
            await accept()
          }
        } catch (err: unknown) {
          console.warn('[VideoCallContext] vet accept warning (non-fatal):', err)
        }
      }
    }

    initCallSession()
  }, [isOpen, appointmentId, role, sessionStatus, ring, accept])

  const openCall = useCallback(async (
    apptId: string,
    userRole: 'vet' | 'owner',
    pName: string,
    dLabel: string,
    options?: { startAudioMuted?: boolean; startVideoMuted?: boolean; isVideo?: boolean; tier?: 'low' | 'fast' }
  ) => {
    const isVideo = options?.isVideo !== false

    setAppointmentId(apptId)
    setRole(userRole)
    setPetName(pName)
    setDateLabel(dLabel)
    setInitialCallOptions(options)
    setIsOpen(true)
    setPiP(false)
    setIsVideoCall(isVideo)
    setTokenLoading(true)
    setTokenError(null)

    if (!isVideo) {
      setTokenData({ isPresencial: true })
      setTokenLoading(false)
      return
    }

    try {
      const tierQuery = options?.tier ? `&tier=${options.tier}` : ''
      const res = await fetch(`/api/video/token?appointmentId=${apptId}${tierQuery}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        const msg = errData.error || `Error ${res.status} al obtener token`
        if (res.status === 400) {
          console.warn('[VideoCallContext] Video token rejected (business rule):', msg)
        } else {
          console.error('[VideoCallContext] Error fetching video token:', msg)
        }
        setTokenError(msg)
        return
      }
      const data = await res.json()
      setTokenData(data)
    } catch (err) {
      console.error('[VideoCallContext] Error fetching video token:', err)
      setTokenError(err instanceof Error ? err.message : 'Error de conexión al iniciar la llamada')
    } finally {
      setTokenLoading(false)
    }
  }, [])

  const switchServerTier = useCallback(async (targetTier: 'low' | 'fast') => {
    if (!appointmentId) return
    setTokenLoading(true)
    setTokenError(null)
    setCallError(null)
    try {
      console.log(`[VideoCallContext] 🚀 Switching server tier to ${targetTier}...`)
      const res = await fetch(`/api/video/token?appointmentId=${appointmentId}&tier=${targetTier}`)
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}))
        throw new Error(errData.error || `Error ${res.status} al cambiar de servidor`)
      }
      const data = await res.json()
      setTokenData(data)
    } catch (err) {
      console.error('[VideoCallContext] Error switching server tier:', err)
      setTokenError(err instanceof Error ? err.message : 'Error al cambiar de servidor de videollamada')
    } finally {
      setTokenLoading(false)
    }
  }, [appointmentId])

  const switchToCloudFallback = useCallback(async () => {
    await switchServerTier('fast')
  }, [switchServerTier])

  const closeCall = useCallback(async () => {
    if (!isOpen) return
    setIsOpen(false)
    setPiP(false)
    setIsVideoCall(true)
    setTokenData(null)
    setTokenError(null)

    // Capturar valores antes de limpiar el estado para que end() tenga los args correctos
    const apptIdToEnd = appointmentId
    const roleToEnd   = role

    // Limpiar el estado de forma garantizada incluso si end() lanza
    setAppointmentId(null)
    setRole(null)

    if (roleToEnd && apptIdToEnd) {
      try {
        await end(roleToEnd)
      } catch (err) {
        console.error('[VideoCallContext] closeCall end() error:', err)
      }
    }
  }, [isOpen, role, appointmentId, end])

  const serverTier: 'low' | 'fast' = tokenData?.tierLabel || (tokenData?.jitsiServerUrl?.includes('8x8.vc') ? 'fast' : 'low')

  return (
    <VideoCallContext.Provider
      value={{
        appointmentId,
        role,
        petName,
        dateLabel,
        isOpen,
        isPiP,
        isVideoCall,
        tokenData,
        initialCallOptions,
        tokenLoading,
        tokenError,
        provider,
        providerLoading,
        remoteStream,
        setRemoteStream,
        vetInRoom,
        ownerInRoom,
        sessionStatus,
        openCall,
        closeCall,
        serverTier,
        switchServerTier,
        switchToCloudFallback,
        setPiP,
        triggerSentinelId,
        setTriggerSentinelId,
        callError,
        setCallError
      }}
    >
      {children}
    </VideoCallContext.Provider>
  )
}

export function useVideoCall() {
  return useContext(VideoCallContext)
}
