'use client'

import React, { useState, useEffect, useRef } from 'react'
import { Mic, MicOff, X, Sparkles, AlertCircle } from 'lucide-react'

interface ConsultationReasonInputProps {
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  petName?: string
}

const QUICK_SUGGESTIONS = [
  'Chequeo general preventivo',
  'Vacunación o desparasitación',
  'Vómitos o problemas estomacales',
  'Decaimiento o pérdida de apetito',
  'Problemas de piel o picores',
  'Cojera o molestia al caminar',
  'Revisión o seguimiento médico',
]

export function ConsultationReasonInput({
  value,
  onChange,
  disabled = false,
  petName = 'tu mascota',
}: ConsultationReasonInputProps) {
  const [isListening, setIsListening] = useState(false)
  const [isSupported, setIsSupported] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const recognitionRef = useRef<any>(null)
  const baseTextRef = useRef<string>('')
  const latestFinalTextRef = useRef<string>(value)
  const shouldKeepListeningRef = useRef(false)
  const isListeningRef = useRef(false)

  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const valueRef = useRef(value)
  useEffect(() => {
    valueRef.current = value
  }, [value])

  useEffect(() => {
    if (typeof window === 'undefined') return

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition

    if (!SpeechRecognition) {
      setIsSupported(false)
      return
    }

    try {
      const recognition = new SpeechRecognition()
      recognition.continuous = true
      recognition.interimResults = true
      recognition.lang = 'es-ES'

      recognition.onstart = () => {
        setIsListening(true)
        isListeningRef.current = true
        setErrorMessage(null)
      }

      recognition.onresult = (event: any) => {
        let finalAccumulated = ''
        let interimAccumulated = ''

        for (let i = 0; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || ''
          if (event.results[i].isFinal) {
            finalAccumulated += transcript + ' '
          } else {
            interimAccumulated += transcript
          }
        }

        const base = baseTextRef.current ? baseTextRef.current.trim() + ' ' : ''
        const updated = (base + finalAccumulated + interimAccumulated).replace(/\s+/g, ' ').slice(0, 500)
        latestFinalTextRef.current = (base + finalAccumulated).replace(/\s+/g, ' ').slice(0, 500)
        onChangeRef.current(updated)
      }

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          shouldKeepListeningRef.current = false
          setIsListening(false)
          isListeningRef.current = false
          setErrorMessage('Permiso de micrófono denegado. Permite el acceso al micrófono en los ajustes de tu navegador.')
        } else if (event.error === 'no-speech' || event.error === 'aborted') {
          // No speech detected or user stopped; keep listening state unless explicitly cancelled
        } else {
          shouldKeepListeningRef.current = false
          setIsListening(false)
          isListeningRef.current = false
          setErrorMessage('Error al transcribir voz. Puedes escribirlo directamente.')
        }
      }

      recognition.onend = () => {
        if (shouldKeepListeningRef.current) {
          // Browser paused on speech silence; advance base text and seamlessly restart
          baseTextRef.current = latestFinalTextRef.current
          try {
            recognitionRef.current?.start()
          } catch {
            setTimeout(() => {
              if (shouldKeepListeningRef.current) {
                try {
                  recognitionRef.current?.start()
                } catch {
                  setIsListening(false)
                  isListeningRef.current = false
                }
              }
            }, 150)
          }
        } else {
          setIsListening(false)
          isListeningRef.current = false
        }
      }

      recognitionRef.current = recognition
    } catch {
      setIsSupported(false)
    }

    return () => {
      shouldKeepListeningRef.current = false
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore on unmount
      }
    }
  }, [])

  const toggleListening = () => {
    if (disabled) return

    if (!isSupported || !recognitionRef.current) {
      setErrorMessage(
        'El dictado por voz directo requiere Google Chrome, Safari, Samsung Internet o Edge. En tu navegador actual puedes escribir los detalles directamente en el campo.'
      )
      return
    }

    if (isListening) {
      shouldKeepListeningRef.current = false
      setIsListening(false)
      isListeningRef.current = false
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore
      }
    } else {
      setErrorMessage(null)
      shouldKeepListeningRef.current = true
      baseTextRef.current = valueRef.current
      latestFinalTextRef.current = valueRef.current
      try {
        recognitionRef.current?.start()
        setIsListening(true)
        isListeningRef.current = true
      } catch (err: any) {
        if (err.name === 'InvalidStateError') {
          setIsListening(true)
          isListeningRef.current = true
        } else {
          shouldKeepListeningRef.current = false
          setIsListening(false)
          isListeningRef.current = false
          setErrorMessage('No se pudo iniciar el micrófono. Verifica que los permisos estén concedidos.')
        }
      }
    }
  }

  const handleChipClick = (suggestion: string) => {
    if (disabled) return
    let updated = ''
    if (!value.trim()) {
      updated = suggestion
    } else if (!value.toLowerCase().includes(suggestion.toLowerCase())) {
      updated = `${value.trim()}, ${suggestion.toLowerCase()}`
    } else {
      return
    }
    baseTextRef.current = updated
    latestFinalTextRef.current = updated
    onChange(updated)
  }

  const handleClear = () => {
    if (disabled) return
    if (isListening) {
      shouldKeepListeningRef.current = false
      setIsListening(false)
      isListeningRef.current = false
      try {
        recognitionRef.current?.stop()
      } catch {
        // ignore
      }
    }
    baseTextRef.current = ''
    latestFinalTextRef.current = ''
    onChange('')
  }

  return (
    <div className="space-y-2.5">
      {/* ── Encabezado y etiqueta ── */}
      <div className="flex items-center justify-between">
        <label htmlFor="consultation-reason" className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
          <span>Motivo de la consulta</span>
          <span className="text-vp-coral">*</span>
        </label>
      </div>

      {/* ── Contenedor del Área de Texto con Barra de Herramientas ── */}
      <div className={`rounded-2xl border transition-all bg-white overflow-hidden ${
        isListening
          ? 'border-vp-coral ring-2 ring-vp-coral/20 shadow-sm'
          : 'border-slate-200 focus-within:border-vp-coral focus-within:ring-2 focus-within:ring-vp-coral/10'
      }`}>
        <textarea
          id="consultation-reason"
          rows={4}
          maxLength={500}
          value={value}
          disabled={disabled}
          onChange={(e) => {
            const nextVal = e.target.value
            baseTextRef.current = nextVal
            latestFinalTextRef.current = nextVal
            onChange(nextVal)
          }}
          placeholder={`Describe qué le ocurre a ${petName}: síntomas, desde cuándo, cambios de ánimo, apetito o cualquier detalle importante...`}
          className="w-full p-3.5 text-sm sm:text-base text-slate-800 placeholder:text-slate-400 focus:outline-none resize-none min-h-[110px] leading-relaxed bg-transparent"
        />

        {/* ── Barra inferior integrada: contador, borrar y botón secundario de voz ── */}
        <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-2 flex items-center justify-between gap-2">
          <span className="text-[11px] text-slate-400 font-medium">
            {value.length}/500 caracteres
          </span>

          <div className="flex items-center gap-2">
            {value.trim() && !disabled && (
              <button
                type="button"
                onClick={handleClear}
                title="Borrar texto"
                className="text-xs text-slate-500 hover:text-slate-700 flex items-center gap-1 font-medium px-2 py-1 rounded-lg hover:bg-slate-200/60 transition-colors cursor-pointer"
              >
                <X size={13} />
                <span>Borrar</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleListening}
              disabled={disabled}
              title={isListening ? 'Detener dictado por voz' : 'Dictar motivo por voz'}
              className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs ${
                isListening
                  ? 'bg-vp-coral text-white animate-pulse shadow-md shadow-vp-coral/25 ring-2 ring-vp-coral/30'
                  : 'bg-vp-brand-soft text-vp-coral hover:bg-vp-coral/15 border border-vp-coral/25'
              }`}
            >
              {isListening ? (
                <>
                  <MicOff size={14} className="shrink-0 text-white" />
                  <span>Detener</span>
                </>
              ) : (
                <>
                  <Mic size={14} className="shrink-0 text-vp-coral" />
                  <span>Dictar por voz</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── Banner de Estado del Dictador ── */}
      {isListening && (
        <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-vp-coral-soft/25 border border-vp-coral/30 text-xs text-vp-coral font-medium animate-in fade-in">
          <span className="relative flex h-2.5 w-2.5 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-vp-coral opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-vp-coral"></span>
          </span>
          <span>Escuchando tu voz... Habla con naturalidad para transcribir lo que le ocurre a {petName}. Toca &quot;Detener dictado&quot; al terminar.</span>
        </div>
      )}

      {/* ── Mensaje de Ayuda / Error ── */}
      {errorMessage && (
        <div className="flex items-start gap-2 text-xs text-amber-800 bg-amber-50 p-3 rounded-xl border border-amber-200">
          <AlertCircle size={15} className="shrink-0 text-amber-600 mt-0.5" />
          <span className="leading-relaxed">{errorMessage}</span>
        </div>
      )}

      {/* ── Sugerencias Rápidas para Móvil ── */}
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
          <Sparkles size={12} className="text-vp-coral" />
          <span>O selecciona un motivo frecuente:</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUICK_SUGGESTIONS.map((sug) => {
            const isSelected = value.toLowerCase().includes(sug.toLowerCase())
            return (
              <button
                key={sug}
                type="button"
                onClick={() => handleChipClick(sug)}
                disabled={disabled}
                className={`text-xs px-2.5 py-1.5 rounded-xl border transition-all cursor-pointer text-left ${
                  isSelected
                    ? 'bg-vp-brand-soft border-vp-coral text-vp-coral font-bold shadow-xs'
                    : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {sug}
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
