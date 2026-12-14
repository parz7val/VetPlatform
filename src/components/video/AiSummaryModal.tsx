'use client'

import React, { useEffect, useState } from 'react'
import { FileText, X, Copy, Check, Loader2 } from 'lucide-react'

export default function AiSummaryModal({
  transcript,
  petName,
  onClose
}: {
  appointmentId: string
  transcript: string
  petName: string
  onClose: () => void
}) {
  const [summary, setSummary] = useState('')
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    const generateSummary = async () => {
      try {
        const prompt = `Por favor, genera un breve resumen clínico estructurado (Motivo, Hallazgos, Diagnóstico Presuntivo, Tratamiento/Plan) a partir de la siguiente transcripción de la consulta en vivo de la mascota ${petName}. Extrae lo más relevante.\n\nTranscripción: "${transcript}"`
        
        const res = await fetch('/api/vet/ai-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: prompt, history: [] }),
          signal: controller.signal,
        })
        const data = await res.json()
        if (data.reply) {
          setSummary(data.reply)
        } else {
          setError('No se pudo generar el resumen.')
        }
      } catch {
        if (controller.signal.aborted) return
        setError('Error de conexión al generar el resumen.')
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }
    generateSummary()

    return () => {
      controller.abort()
    }
  }, [transcript, petName])

  const handleCopy = () => {
    navigator.clipboard.writeText(summary)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <div className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-vp-coral/10 flex items-center justify-center">
              <FileText size={20} className="text-vp-coral" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-800">Resumen Clínico IA</h3>
              <p className="text-xs text-slate-500">Generado a partir de la escucha de fondo</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-10 gap-3 text-slate-400">
              <Loader2 size={28} className="animate-spin text-vp-coral" />
              <p>Analizando la conversación y estructurando el registro...</p>
            </div>
          ) : error ? (
            <div className="text-red-500 bg-red-50 p-4 rounded-xl text-center">
              {error}
            </div>
          ) : (
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
              {summary}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-5 border-t border-slate-100 bg-white flex justify-end gap-3">
          <button 
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
          >
            Cerrar
          </button>
          <button 
            onClick={handleCopy}
            disabled={loading || !!error}
            className="px-5 py-2.5 text-sm font-medium text-white bg-vp-coral hover:bg-[#ff5555] rounded-xl transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? 'Copiado!' : 'Copiar Resumen'}
          </button>
        </div>
      </div>
    </div>
  )
}
