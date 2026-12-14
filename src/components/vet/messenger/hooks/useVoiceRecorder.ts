'use client'

import React, { useState, useRef } from 'react'

interface UseVoiceRecorderOptions {
  onAudioReady: (file: File) => Promise<void>
  onError: (msg: string) => void
}

export function useVoiceRecorder({ onAudioReady, onError }: UseVoiceRecorderOptions) {
  const [recordingState, setRecordingState] = useState<'idle' | 'recording' | 'locked'>('idle')
  const [recordingDuration, setRecordingDuration] = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const timerIntervalRef = useRef<any>(null)
  const dragStartY = useRef<number>(0)
  const wasCancelledRef = useRef<boolean>(false)

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0')
    const s = (sec % 60).toString().padStart(2, '0')
    return `${m}:${s}`
  }

  const handleRecordStart = async (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault()
    onError('')
    if (!navigator?.mediaDevices?.getUserMedia) {
      onError('La grabación de audio no está disponible en este navegador/contexto (se requiere HTTPS o localhost).')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mediaRecorder = new MediaRecorder(stream)
      mediaRecorderRef.current = mediaRecorder
      audioChunksRef.current = []

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data)
        }
      }

      wasCancelledRef.current = false

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        if (wasCancelledRef.current) {
          return
        }

        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/mpeg' })
        const audioFile = new File([audioBlob], `Nota_de_voz_${Date.now()}.mp3`, {
          type: 'audio/mpeg',
        })
        await onAudioReady(audioFile)
      }

      mediaRecorder.start()
      setRecordingState('recording')
      setRecordingDuration(0)

      timerIntervalRef.current = setInterval(() => {
        setRecordingDuration((d) => d + 1)
      }, 1000)

      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
      dragStartY.current = clientY
    } catch (err) {
      console.error('Error starting voice record:', err)
      setRecordingState('idle')
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
      mediaRecorderRef.current = null
      onError('Permiso de micrófono denegado o no disponible en este dispositivo.')
    }
  }

  const handleRecordMove = (e: React.MouseEvent | React.TouchEvent) => {
    if (recordingState !== 'recording') return
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    const deltaY = clientY - dragStartY.current
    if (deltaY < -60) {
      setRecordingState('locked')
    }
  }

  const stopAndSaveRecording = (cancel: boolean) => {
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current)
      timerIntervalRef.current = null
    }
    wasCancelledRef.current = cancel
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    setRecordingState('idle')
  }

  const cancelRecording = () => {
    stopAndSaveRecording(true)
  }

  return {
    recordingState,
    recordingDuration,
    formatDuration,
    handleRecordStart,
    handleRecordMove,
    stopAndSaveRecording,
    cancelRecording,
  }
}
