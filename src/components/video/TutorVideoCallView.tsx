'use client'

import React, { useState, useEffect, useRef } from 'react'
import { 
  Mic, MicOff, Video, VideoOff, SwitchCamera, MessageSquare, 
  PhoneOff, Wifi, WifiOff, X, Send, ExternalLink, 
  Minimize2, AlertCircle, Sparkles, MessageCircle
} from 'lucide-react'

interface ChatMessage {
  id: string
  sender: string
  text: string
  time: string
  isSelf: boolean
}

interface TutorVideoCallViewProps {
  petName: string
  dateLabel?: string
  jitsiApi: any
  onHangup: () => void
  onTogglePiP?: () => void
  onOSPiP?: () => void
  isPiP?: boolean
  children: React.ReactNode
}

export default function TutorVideoCallView({
  petName,
  dateLabel,
  jitsiApi,
  onHangup,
  onTogglePiP,
  onOSPiP,
  isPiP = false,
  children
}: TutorVideoCallViewProps) {
  const [isAudioMuted, setIsAudioMuted] = useState(false)
  const [isVideoMuted, setIsVideoMuted] = useState(false)
  const [connectionQuality, setConnectionQuality] = useState<'good' | 'medium' | 'poor'>('good')
  const [isChatOpen, setIsChatOpen] = useState(false)
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([])
  const [chatInput, setChatInput] = useState('')
  const [unreadCount, setUnreadCount] = useState(0)
  const [warningMessage, setWarningMessage] = useState<string | null>(null)

  const chatScrollRef = useRef<HTMLDivElement>(null)

  // Ref para leer isChatOpen dentro de los event listeners de Jitsi sin re-suscribir
  // los handlers cada vez que el chat abre/cierra (evita perder mensajes entrantes)
  const isChatOpenRef = useRef(isChatOpen)
  useEffect(() => { isChatOpenRef.current = isChatOpen }, [isChatOpen])

  const [remoteParticipantCount, setRemoteParticipantCount] = useState<number>(0)

  // ── Sync with Jitsi API events ───────────────────────────────────────────
  useEffect(() => {
    if (!jitsiApi) return

    const updateParticipants = () => {
      try {
        const participants = jitsiApi.getParticipantsInfo()
        setRemoteParticipantCount(Array.isArray(participants) ? participants.length : 0)
      } catch {
        /* Ignore if method not supported yet */
      }
    }

    const handleAudioChange = ({ muted }: { muted: boolean }) => setIsAudioMuted(muted)
    const handleVideoChange = ({ muted }: { muted: boolean }) => setIsVideoMuted(muted)
    
    const handleQuality = ({ quality }: { quality: number }) => {
      if (quality >= 70) setConnectionQuality('good')
      else if (quality >= 35) setConnectionQuality('medium')
      else setConnectionQuality('poor')
    }

    const handleIncomingMessage = (data: any) => {
      const text = data.message || data.text || ''
      const sender = data.displayName || data.nick || 'Veterinario'
      if (!text) return

      const newMsg: ChatMessage = {
        id: Math.random().toString(36).substring(7),
        sender,
        text,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSelf: false
      }

      setChatMessages(prev => [...prev, newMsg])
      // Leer desde ref para no necesitar isChatOpen como dependencia del effect
      if (!isChatOpenRef.current) {
        setUnreadCount(c => c + 1)
      }
    }

    const handleTalkingMuted = () => {
      setWarningMessage('Estás hablando pero tu micrófono está silenciado.')
    }

    jitsiApi.addEventListener('audioMuteStatusChanged', handleAudioChange)
    jitsiApi.addEventListener('videoMuteStatusChanged', handleVideoChange)
    jitsiApi.addEventListener('connectionQualityChanged', handleQuality)
    jitsiApi.addEventListener('incomingMessage', handleIncomingMessage)
    jitsiApi.addEventListener('talkingWhileMutedNotification', handleTalkingMuted)
    jitsiApi.addEventListener('participantJoined', updateParticipants)
    jitsiApi.addEventListener('participantLeft', updateParticipants)

    const checkTimer = setTimeout(updateParticipants, 1500)

    return () => {
      clearTimeout(checkTimer)
      try {
        jitsiApi.removeEventListener('audioMuteStatusChanged', handleAudioChange)
        jitsiApi.removeEventListener('videoMuteStatusChanged', handleVideoChange)
        jitsiApi.removeEventListener('connectionQualityChanged', handleQuality)
        jitsiApi.removeEventListener('incomingMessage', handleIncomingMessage)
        jitsiApi.removeEventListener('talkingWhileMutedNotification', handleTalkingMuted)
        jitsiApi.removeEventListener('participantJoined', updateParticipants)
        jitsiApi.removeEventListener('participantLeft', updateParticipants)
      } catch {
        /* Ignore cleanup errors if API disposed */
      }
    }
  }, [jitsiApi])

  // Auto-dismiss warnings
  useEffect(() => {
    if (warningMessage) {
      const timer = setTimeout(() => setWarningMessage(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [warningMessage])

  // Auto-scroll chat
  useEffect(() => {
    if (isChatOpen && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight
    }
  }, [chatMessages, isChatOpen])

  // ── Actions ──────────────────────────────────────────────────────────────
  const toggleAudio = () => {
    if (jitsiApi) {
      jitsiApi.executeCommand('toggleAudio')
    } else {
      setIsAudioMuted(!isAudioMuted)
    }
  }

  const toggleVideo = () => {
    if (jitsiApi) {
      jitsiApi.executeCommand('toggleVideo')
    } else {
      setIsVideoMuted(!isVideoMuted)
    }
  }

  const flipCamera = () => {
    if (jitsiApi) {
      try {
        jitsiApi.executeCommand('toggleCamera')
      } catch {
        // Fallback for devices supporting switchCamera
        jitsiApi.executeCommand('switchCamera')
      }
    }
  }

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault()
    if (!chatInput.trim()) return

    const text = chatInput.trim()
    if (jitsiApi) {
      jitsiApi.executeCommand('sendChatMessage', text, '')
    }

    const selfMsg: ChatMessage = {
      id: Math.random().toString(36).substring(7),
      sender: 'Tutor',
      text,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isSelf: true
    }

    setChatMessages(prev => [...prev, selfMsg])
    setChatInput('')
  }

  const toggleChatDrawer = () => {
    setIsChatOpen(!isChatOpen)
    if (!isChatOpen) setUnreadCount(0)
  }

  return (
    <div className="relative w-full h-full bg-[#0b0f19] flex flex-col overflow-hidden font-sans select-none">
      {/* ── Main Video Layer ────────────────────────────────────────────────── */}
      <div className="relative flex-1 w-full h-full overflow-hidden">
        {children}

        {/* ── Warning Pill Overlay ────────────────────────────────────────── */}
        {warningMessage && !isPiP && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-40 bg-red-500/90 backdrop-blur-md text-white text-xs font-semibold px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-bounce">
            <AlertCircle size={14} />
            <span>{warningMessage}</span>
            <button onClick={() => setWarningMessage(null)} className="ml-1 opacity-80 hover:opacity-100">
              <X size={12} />
            </button>
          </div>
        )}

        {/* ── Waiting for Vet Overlay Banner ─────────────────────────────── */}
        {remoteParticipantCount === 0 && !isPiP && (
          <div className="absolute top-20 left-1/2 -translate-x-1/2 z-40 bg-slate-900/90 backdrop-blur-xl border border-white/15 text-white text-xs font-semibold px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2.5 pointer-events-none">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse shrink-0" />
            <span>Esperando a que el veterinario ingrese a la consulta...</span>
          </div>
        )}
      </div>

      {/* ── Custom Top Floating Header (Tutor) ──────────────────────────────── */}
      {!isPiP && (
        <div className="absolute top-0 left-0 right-0 z-30 p-3 sm:p-4 bg-gradient-to-b from-black/80 via-black/40 to-transparent flex items-center justify-between pointer-events-auto">
          {/* Left: Patient & Status Info */}
          <div className="flex items-center gap-2.5 bg-black/40 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-white/10 shadow-lg">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <div className="flex flex-col">
              <span className="text-xs sm:text-sm font-bold text-white tracking-wide capitalize">
                Consulta · {petName}
              </span>
              {dateLabel && <span className="text-[10px] text-gray-300 font-medium">{dateLabel}</span>}
            </div>
          </div>

          {/* Right: Signal Quality & PiP Window Controls */}
          <div className="flex items-center gap-2">
            {/* Network Signal Indicator */}
            <div 
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold backdrop-blur-md border shadow-md ${
                connectionQuality === 'good' 
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                  : connectionQuality === 'medium'
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                  : 'bg-red-500/20 text-red-300 border-red-500/30'
              }`}
              title={`Calidad de conexión: ${connectionQuality}`}
            >
              {connectionQuality === 'poor' ? <WifiOff size={13} /> : <Wifi size={13} />}
              <span className="hidden sm:inline capitalize">{connectionQuality === 'good' ? 'Excelente' : connectionQuality === 'medium' ? 'Regular' : 'Inestable'}</span>
            </div>

            {/* OS PiP Button */}
            {onOSPiP && (
              <button
                onClick={onOSPiP}
                title="PiP del Sistema Operativo"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white flex items-center justify-center transition"
              >
                <ExternalLink size={14} />
              </button>
            )}

            {/* In-App PiP Button */}
            {onTogglePiP && (
              <button
                onClick={onTogglePiP}
                title="Minimizar videollamada"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 backdrop-blur-md border border-white/15 text-white flex items-center justify-center transition"
              >
                <Minimize2 size={14} />
              </button>
            )}
          </div>
        </div>
      )}

      {/* ── Custom Bottom Floating Control Bar (Tutor) ───────────────────────── */}
      {!isPiP && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 sm:gap-3 bg-black/70 backdrop-blur-xl border border-white/15 px-3 sm:px-4 py-2 sm:py-2.5 rounded-full shadow-2xl pointer-events-auto max-w-[96vw]">
          {/* Mic Mute Button */}
          <button
            onClick={toggleAudio}
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border transition-all duration-200 ${
              isAudioMuted
                ? 'bg-red-500 text-white border-red-400 shadow-lg shadow-red-500/30'
                : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
            }`}
            title={isAudioMuted ? 'Activar Micrófono' : 'Silenciar Micrófono'}
          >
            {isAudioMuted ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          {/* Video Toggle Button */}
          <button
            onClick={toggleVideo}
            className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border transition-all duration-200 ${
              isVideoMuted
                ? 'bg-red-500 text-white border-red-400 shadow-lg shadow-red-500/30'
                : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
            }`}
            title={isVideoMuted ? 'Encender Cámara' : 'Apagar Cámara'}
          >
            {isVideoMuted ? <VideoOff size={18} /> : <Video size={18} />}
          </button>

          {/* Voltear Cámara (Prominent Primary Coral Action) */}
          <button
            onClick={flipCamera}
            className="w-11 h-11 sm:w-13 sm:h-13 px-2 sm:px-4 rounded-full bg-[var(--vp-coral)] hover:brightness-110 active:scale-95 text-white font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-[var(--vp-coral)]/30 border border-white/20 transition-all"
            title="Voltear Cámara (Frontal / Trasera para mostrar la mascota)"
          >
            <SwitchCamera size={20} className="animate-spin-once" />
            <span className="hidden sm:inline text-xs font-bold uppercase tracking-wider">Voltear</span>
          </button>

          {/* Quick Text Chat Toggle */}
          <button
            onClick={toggleChatDrawer}
            className={`relative w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center border transition-all duration-200 ${
              isChatOpen
                ? 'bg-indigo-600 text-white border-indigo-400 shadow-lg shadow-indigo-500/30'
                : 'bg-white/10 hover:bg-white/20 text-white border-white/20'
            }`}
            title="Chat con el Veterinario"
          >
            <MessageSquare size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4.5 h-4.5 bg-red-500 text-white text-[9px] font-extrabold rounded-full flex items-center justify-center border-2 border-[#0b0f19]">
                {unreadCount}
              </span>
            )}
          </button>

          {/* End Call Button */}
          <button
            onClick={onHangup}
            className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-red-600 hover:bg-red-700 active:scale-95 text-white flex items-center justify-center shadow-lg shadow-red-600/40 border border-red-500 transition-all"
            title="Finalizar Consulta"
          >
            <PhoneOff size={18} />
          </button>
        </div>
      )}

      {/* ── Tutor Quick Chat Side Drawer ─────────────────────────────────────── */}
      {isChatOpen && !isPiP && (
        <div className="absolute top-16 left-3 right-3 sm:left-auto sm:right-4 bottom-20 z-40 sm:w-96 bg-slate-900/95 backdrop-blur-2xl border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
          {/* Chat Header */}
          <div className="p-3.5 bg-slate-800/80 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <MessageCircle size={18} className="text-[var(--vp-coral)]" />
              <span>Chat de Consulta</span>
            </div>
            <button
              onClick={() => setIsChatOpen(false)}
              className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition"
            >
              <X size={14} />
            </button>
          </div>

          {/* Messages Feed */}
          <div ref={chatScrollRef} className="flex-1 p-3.5 overflow-y-auto flex flex-col gap-2.5">
            {chatMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-gray-400 p-4">
                <Sparkles size={24} className="text-gray-500 mb-2" />
                <p className="text-xs font-medium">Puedes escribir o leer mensajes del doctor aquí durante la llamada.</p>
              </div>
            ) : (
              chatMessages.map(msg => (
                <div
                  key={msg.id}
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs font-medium leading-relaxed ${
                    msg.isSelf
                      ? 'self-end bg-[var(--vp-coral)] text-white rounded-br-none ml-auto'
                      : 'self-start bg-slate-800 text-gray-100 border border-white/10 rounded-bl-none mr-auto'
                  }`}
                >
                  {!msg.isSelf && (
                    <span className="block text-[10px] text-gray-400 font-bold mb-0.5">{msg.sender}</span>
                  )}
                  <p className="m-0 whitespace-pre-wrap">{msg.text}</p>
                  <span className={`block text-[9px] mt-1 text-right ${msg.isSelf ? 'text-white/70' : 'text-gray-400'}`}>
                    {msg.time}
                  </span>
                </div>
              ))
            )}
          </div>

          {/* Chat Input Bar */}
          <form onSubmit={handleSendChat} className="p-3 bg-slate-950 border-t border-white/10 flex items-center gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              placeholder="Escribe un mensaje al doctor..."
              className="flex-1 bg-slate-800/80 text-white text-xs rounded-xl px-3.5 py-2.5 border border-white/10 focus:outline-none focus:border-[var(--vp-coral)] placeholder-gray-400"
            />
            <button
              type="submit"
              disabled={!chatInput.trim()}
              className="w-9 h-9 rounded-xl bg-[var(--vp-coral)] disabled:opacity-40 hover:brightness-110 text-white flex items-center justify-center transition"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </div>
  )
}
