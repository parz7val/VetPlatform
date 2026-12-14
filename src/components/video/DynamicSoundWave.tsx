'use client'

import React, { useEffect, useRef, useState } from 'react'

interface DynamicSoundWaveProps {
  isListening: boolean
  /** Nodo de análisis de audio ya existente del engine STT.
   *  Si se provee, se reutiliza en lugar de abrir un nuevo stream de micrófono. */
  analyserNode?: AnalyserNode | null
}

// Las alturas base del diseño original
const baseHeights = [16, 24, 12, 32, 20, 16, 28, 12]

export default function DynamicSoundWave({ isListening, analyserNode }: DynamicSoundWaveProps) {
  
  const [scales, setScales] = useState<number[]>(baseHeights.map(() => 1))
  
  const audioContextRef = useRef<AudioContext | null>(null)
  const analyzerRef = useRef<AnalyserNode | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const requestRef = useRef<number | null>(null)

  useEffect(() => {
    if (!isListening) {
      if (requestRef.current) cancelAnimationFrame(requestRef.current)
      // Solo detener el stream si fue abierto por este componente (no reutilizado del STT engine)
      if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop())
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(console.error)
      }
      analyzerRef.current = null
      streamRef.current = null
      setScales(baseHeights.map(() => 1))
      return
    }

    let isMounted = true

    const startLoop = (analyzer: AnalyserNode) => {
      analyzerRef.current = analyzer
      const dataArray = new Uint8Array(analyzer.frequencyBinCount)

      const updateWave = () => {
        if (!analyzerRef.current) return
        analyzerRef.current.getByteFrequencyData(dataArray)
        const newScales = []
        for (let i = 0; i < 8; i++) {
          const val = dataArray[i + 1] || 0
          const scale = 0.3 + (val / 255) * 1.7
          newScales.push(scale)
        }
        setScales(newScales)
        requestRef.current = requestAnimationFrame(updateWave)
      }
      updateWave()
    }

    if (analyserNode) {
      // Reutilizar el AnalyserNode del engine STT — sin abrir un segundo stream de micrófono
      startLoop(analyserNode)
    } else {
      // Fallback: abrir stream propio (compatibilidad con call sites sin analyserNode)
      const initAudio = async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          if (!isMounted) { stream.getTracks().forEach(t => t.stop()); return }
          
          streamRef.current = stream
          const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
          audioContextRef.current = ctx
          
          const analyzer = ctx.createAnalyser()
          analyzer.fftSize = 32 
          analyzer.smoothingTimeConstant = 0.6
          
          const source = ctx.createMediaStreamSource(stream)
          source.connect(analyzer)
          startLoop(analyzer)
        } catch (err) {
          console.error('[DynamicSoundWave] Error accediendo al micrófono:', err)
        }
      }
      initAudio()
    }

    return () => {
      isMounted = false
      if (requestRef.current) cancelAnimationFrame(requestRef.current)
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop())
        streamRef.current = null
      }
      if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
        audioContextRef.current.close().catch(console.error)
        audioContextRef.current = null
      }
      analyzerRef.current = null
    }
  }, [isListening, analyserNode])

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 4, height: 40 }}>
      {baseHeights.map((h, i) => (
        <div 
          key={i} 
          style={{ 
            width: 4, 
            height: h, 
            background: 'var(--vp-brand)', 
            borderRadius: 2,
            transform: `scaleY(${scales[i]})`,
            transition: 'transform 0.05s ease-out'
          }} 
        />
      ))}
    </div>
  )
}
