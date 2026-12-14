'use client'

import React, { useEffect, useRef, useState } from 'react'
import { Bot, User as UserIcon, X, Send, Sparkles, Loader2 } from 'lucide-react'

export type ChatMsg = { role: 'user' | 'assistant'; content: string }

export default function AIChatModal({ onClose }: { onClose: () => void }) {
  const [history, setHistory] = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => { inputRef.current?.focus() }, [])
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [history, loading])

  async function send() {
    const msg = input.trim()
    if (!msg || loading) return
    setInput('')
    const userMsg: ChatMsg = { role: 'user', content: msg }
    setHistory(h => [...h, userMsg])
    setLoading(true)
    try {
      const res = await fetch('/api/vet/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg, history }),
      })
      const data = await res.json()
      setHistory(h => [...h, { role: 'assistant', content: data.reply ?? 'Sin respuesta.' }])
    } catch {
      setHistory(h => [...h, { role: 'assistant', content: 'Error de conexión con el asistente IA.' }])
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
      style={{ background: 'rgba(15,15,25,0.45)', backdropFilter: 'blur(4px)' }}
      onClick={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        className="relative w-full sm:max-w-lg flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden"
        style={{
          height: '80dvh',
          background: '#fff',
          boxShadow: '0 24px 80px rgba(0,0,0,0.18)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center gap-3 px-5 py-4 shrink-0"
          style={{ background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)' }}
        >
          <div className="p-2 rounded-xl bg-white/20">
            <Bot size={16} className="text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-white leading-tight">Dr. VetPlatform IA</p>
            <p className="text-[10px] text-indigo-200">Asistente clínico inteligente</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-white/20 text-white transition-colors border-none bg-transparent cursor-pointer">
            <X size={16} />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-4">
          {history.length === 0 && (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center">
              <div
                className="p-4 rounded-2xl"
                style={{ background: 'var(--vp-info)', color: 'var(--vp-info-fg)' }}
              >
                <Sparkles size={24} />
              </div>
              <p className="text-sm font-bold text-slate-700">¿En qué puedo ayudarte hoy?</p>
              <p className="text-xs text-slate-400 max-w-xs leading-relaxed">
                Escribe síntomas, diagnósticos preliminares u observaciones. Te asistiré con redacciones, dosis y diagnósticos diferenciales.
              </p>
              {/* Quick prompts */}
              <div className="flex flex-col gap-2 w-full max-w-xs mt-2">
                {[
                  'Borrador de informe para Golden Retriever de 5 años con gastroenteritis',
                  'Diagnóstico diferencial de cojera en felino geronte',
                  'Instrucciones claras de cuidados post-quirúrgicos para el tutor',
                ].map(p => (
                  <button
                    key={p}
                    onClick={() => { setInput(p) }}
                    className="text-left text-[11px] text-slate-600 px-3.5 py-2 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-all font-medium cursor-pointer"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
          {history.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
              <div
                className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center"
                style={
                  m.role === 'assistant'
                    ? { background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: '#fff' }
                    : { background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }
                }
              >
                {m.role === 'assistant' ? <Bot size={13} /> : <UserIcon size={13} />}
              </div>
              <div
                className="max-w-[80%] px-3.5 py-2.5 rounded-2xl text-[12px] leading-relaxed whitespace-pre-wrap font-medium"
                style={
                  m.role === 'user'
                    ? { background: 'var(--vp-coral)', color: '#fff', borderBottomRightRadius: 4 }
                    : { background: '#f8f9ff', border: '1px solid #e8eaff', color: '#334155', borderBottomLeftRadius: 4 }
                }
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex gap-2.5">
              <div className="shrink-0 w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)', color: '#fff' }}>
                <Bot size={13} />
              </div>
              <div className="px-3.5 py-3 rounded-2xl bg-[#f8f9ff] border border-[#e8eaff]" style={{ borderBottomLeftRadius: 4 }}>
                <Loader2 size={14} className="animate-spin text-indigo-400" />
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="shrink-0 px-4 pb-4 pt-2 border-t border-slate-100 bg-white">
          <div className="flex items-center gap-2 p-2 rounded-2xl border border-slate-200 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 transition-all bg-slate-50 focus-within:bg-white">
            <input
              ref={inputRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
              placeholder="Pregúntale a la IA o escribe notas..."
              className="flex-1 bg-transparent text-xs outline-none text-slate-700 placeholder:text-slate-400 px-2 font-medium"
            />
            <button
              onClick={send}
              disabled={!input.trim() || loading}
              className="shrink-0 p-2 rounded-xl text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90 active:scale-95 border-none cursor-pointer"
              style={{ background: 'linear-gradient(135deg,#6366f1,#8b5cf6)' }}
            >
              <Send size={14} />
            </button>
          </div>
          <p className="text-[9px] text-slate-400 text-center mt-2">
            El asistente IA no reemplaza la evaluación o criterio profesional veterinario.
          </p>
        </div>
      </div>
    </div>
  )
}
