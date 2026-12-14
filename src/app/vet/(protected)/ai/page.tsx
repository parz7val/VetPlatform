'use client'

import { useState, useEffect, useRef } from 'react'
import PageHeader from '@/components/shared/PageHeader'
import PetSearch from '@/components/shared/PetSearch'
import { Sparkles } from 'lucide-react'

import { useVetPets } from '@/components/vet/providers/VetDataContext'

interface Message { role: 'user' | 'assistant'; content: string }

export default function AIPage() {
  const { pets } = useVetPets()
  const [selectedPet, setSelectedPet] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  const sendMessage = async () => {
    if (!input.trim() || loading) return
    const userMsg = input.trim()
    setInput('')
    setMessages(p => [...p, { role: 'user', content: userMsg }])
    setLoading(true)

    try {
      const res = await fetch('/api/vet/ai-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: userMsg, pet_id: selectedPet, history: messages }),
      })
      const data = await res.json()
      setMessages(p => [...p, { role: 'assistant', content: data.reply ?? 'Error al obtener respuesta.' }])
    } catch {
      setMessages(p => [...p, { role: 'assistant', content: 'Error de conexión. Intenta de nuevo.' }])
    }
    setLoading(false)
  }

  return (
    <>
      <style>{`
        /* ai-header uses vp-page-hdr from globals.css */ .ai-header { margin-bottom:16px; }
        .ai-pet-wrap { width:260px; flex-shrink:0; }
        .ai-chat { height:calc(100vh - 220px); }
        @media (max-width:767px) {
          .ai-header { flex-direction:column; align-items:flex-start; gap:10px; }
          .ai-pet-wrap { width:100%; }
          .ai-chat { height:calc(100svh - 280px); min-height:360px; }
        }
      `}</style>

      <PageHeader
        title="IA Clínica"
        subtitle="Consulta el historial y analiza casos"
        actions={
          pets.length > 0 ? (
            <div className="ai-pet-wrap">
              <PetSearch pets={pets} value={selectedPet} onChange={setSelectedPet} />
            </div>
          ) : undefined
        }
      />

      <div className="ai-chat bg-white rounded-2xl border overflow-hidden flex flex-col" style={{ borderColor: 'var(--vp-border)' }}>
        {/* Chat */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {messages.length === 0 && (
            <div className="h-full flex flex-col items-center justify-center text-center">
              <div style={{ width:56, height:56, borderRadius:16, background:'var(--vp-info)', color:'var(--vp-info-fg)', display:'flex', alignItems:'center', justifyContent:'center', marginBottom:16 }}>
                <Sparkles size={28} strokeWidth={1.75} />
              </div>
              <p style={{ fontFamily:'var(--vp-font-display)', fontWeight:700, fontSize:17, color:'var(--vp-ink)', margin:'0 0 8px' }}>IA Clínica VetPlatform</p>
              <p className="text-sm max-w-sm" style={{ color: 'var(--vp-muted)' }}>
                Consulta Historiales clínicos, compara síntomas con casos similares o analiza diagnósticos.
                {selectedPet ? ' Tengo el historial del paciente seleccionado.' : ' Selecciona un paciente para contexto específico.'}
              </p>
              <div className="flex flex-wrap gap-2 mt-6 justify-center">
                {[
                  '¿Cuál es el historial de este paciente?',
                  '¿Qué vacunas le faltan?',
                  'Analiza los síntomas: vómitos y apatía',
                  '¿Qué dosis de amoxicilina para un perro de 10kg?',
                ].map(s => (
                  <button key={s} onClick={() => setInput(s)}
                    className="text-xs px-3 py-2 rounded-xl border transition"
                    style={{ borderColor: 'var(--vp-info-fg)', color: 'var(--vp-info-fg)', background: 'var(--vp-info)' }}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((m, i) => (
            <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[75%] px-4 py-3 rounded-2xl text-sm leading-relaxed`}
                style={m.role === 'user'
                  ? { background: 'var(--vp-coral)', color: '#fff', borderBottomRightRadius: '4px' }
                  : { background: 'var(--vp-info)', color: 'var(--vp-ink)', borderBottomLeftRadius: '4px', border: '0.5px solid var(--vp-border)' }
                }>
                {m.content}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="px-4 py-3 rounded-2xl text-sm" style={{ background: 'var(--vp-info)', border: '0.5px solid var(--vp-border)' }}>
                <span style={{ color: 'var(--vp-info-fg)' }}>
                  <span className="animate-pulse">●</span>{' '}
                  <span className="animate-pulse" style={{ animationDelay: '0.2s' }}>●</span>{' '}
                  <span className="animate-pulse" style={{ animationDelay: '0.4s' }}>●</span>
                </span>
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="border-t p-4 flex gap-3" style={{ borderColor: 'var(--vp-border)' }}>
          <input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            placeholder="Escribe tu consulta clínica..."
            className="flex-1 px-4 py-3 rounded-xl border outline-none"
            style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', fontSize: 16 }}
            onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
            onBlur={e => e.target.style.borderColor = 'var(--vp-border)'}
          />
          <button onClick={sendMessage} disabled={loading || !input.trim()} className="btn-vp px-5 py-3 text-sm">
            Enviar
          </button>
        </div>
      </div>
    </>
  )
}
