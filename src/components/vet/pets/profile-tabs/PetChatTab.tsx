'use client'

import React, { useRef } from 'react'
import { MessageSquare, Sparkles, Send, Mic, Square, Paperclip } from 'lucide-react'
import type { PetWithOwner } from '@/types'

interface PetChatTabProps {
  petId: string
  pet: PetWithOwner
  chatTarget: 'tutor' | 'ai'
  setChatTarget: (target: 'tutor' | 'ai') => void
  chatMessages: any[]
  aiMessages: any[]
  aiLoading: boolean
  chatInput: string
  setChatInput: (val: string) => void
  sendChatMessage: (e: React.FormEvent) => void
  chatRecording: boolean
  toggleChatRecording: () => void
  chatAttachments: { file: File; base64: string }[]
  handleChatFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export default function PetChatTab({
  pet,
  chatTarget,
  setChatTarget,
  chatMessages,
  aiMessages,
  aiLoading,
  chatInput,
  setChatInput,
  sendChatMessage,
  chatRecording,
  toggleChatRecording,
  chatAttachments,
  handleChatFileChange,
}: PetChatTabProps) {
  const chatFileInputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="bg-white rounded-3xl border border-slate-200/70 p-6 shadow-sm space-y-4 animate-in fade-in duration-200 h-[600px] flex flex-col">
      <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
        <div className="flex items-center gap-2">
          {chatTarget === 'tutor' ? (
            <>
              <MessageSquare size={18} className="text-vp-coral" />
              <h2 className="text-base font-bold text-slate-800 display-font">Conversación directa con el tutor</h2>
            </>
          ) : (
            <>
              <Sparkles size={18} className="text-indigo-500 animate-pulse" />
              <h2 className="text-base font-bold text-slate-800 display-font">Asistente IA Clínica VetPlatform</h2>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setChatTarget(chatTarget === 'tutor' ? 'ai' : 'tutor')}
            className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-white text-slate-700 transition-all cursor-pointer flex items-center gap-1"
          >
            <span>Cambiar a {chatTarget === 'tutor' ? 'Asistente IA ✨' : 'Chat Tutor 👤'}</span>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-2 text-xs">
        {chatTarget === 'tutor' ? (
          chatMessages.map(m => (
            <div key={m.id} className={`flex flex-col ${m.role === 'vet' ? 'items-end' : 'items-start'}`}>
              <span className="text-[10px] text-slate-400 font-bold mb-1">
                {m.role === 'vet' ? 'Tú (Veterinario)' : pet.profiles?.full_name || 'Mía Nicols'} · {m.time}
              </span>
              <div 
                className="px-4 py-3 rounded-2xl max-w-[70%] leading-relaxed font-medium shadow-sm"
                style={{
                  backgroundColor: m.role === 'vet' ? 'var(--vp-coral)' : '#f1f5f9',
                  color: m.role === 'vet' ? '#fff' : '#334155',
                  borderBottomRightRadius: m.role === 'vet' ? 4 : 16,
                  borderBottomLeftRadius: m.role === 'vet' ? 16 : 4
                }}
              >
                {m.text}
              </div>
            </div>
          ))
        ) : (
          <>
            {aiMessages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                <span className="text-[10px] text-slate-400 font-bold mb-1">
                  {m.role === 'user' ? 'Tú (Veterinario)' : 'Asistente IA Clínica'} · {m.time}
                </span>
                <div 
                  className="px-4 py-3 rounded-2xl max-w-[75%] leading-relaxed font-medium shadow-sm"
                  style={{
                    backgroundColor: m.role === 'user' ? 'var(--vp-coral)' : '#f1f5f9',
                    color: m.role === 'user' ? '#fff' : '#334155',
                    borderBottomRightRadius: m.role === 'user' ? 4 : 16,
                    borderBottomLeftRadius: m.role === 'user' ? 16 : 4
                  }}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {aiLoading && (
              <div className="flex flex-col items-start">
                <span className="text-[10px] text-slate-400 font-bold mb-1">Asistente IA Clínica</span>
                <div className="px-4 py-3 rounded-2xl bg-slate-100 text-slate-400 leading-relaxed font-medium animate-pulse">
                  Analizando el historial clínico de {pet.name}...
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <form onSubmit={sendChatMessage} className="pt-3 border-t border-slate-100 flex flex-col gap-2 shrink-0">
        {chatAttachments.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {chatAttachments.map((a, i) => (
              <div key={i} className="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 shrink-0">
                <img src={a.base64} alt="adjunto" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        )}

        <div className="flex items-center gap-2">
          <input
            type="file"
            ref={chatFileInputRef}
            onChange={handleChatFileChange}
            className="hidden"
            accept="image/*"
          />
          <button
            type="button"
            onClick={() => chatFileInputRef.current?.click()}
            className="p-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 transition-colors cursor-pointer"
            title="Adjuntar foto"
          >
            <Paperclip size={15} />
          </button>

          <button
            type="button"
            onClick={toggleChatRecording}
            className={`p-2.5 rounded-xl border transition-all cursor-pointer ${
              chatRecording ? 'bg-red-50 text-red-600 border-red-200 animate-pulse' : 'border-slate-200 hover:bg-slate-50 text-slate-500'
            }`}
            title={chatRecording ? "Detener grabación" : "Dictar mensaje por voz (STT)"}
          >
            {chatRecording ? <Square size={15} /> : <Mic size={15} />}
          </button>

          <input 
            type="text" 
            placeholder={chatTarget === 'tutor' ? "Escribe un mensaje para el tutor..." : "Haz una consulta clínica sobre la mascota..."} 
            value={chatInput}
            onChange={e => setChatInput(e.target.value)}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 text-xs outline-none bg-slate-50 focus:bg-white focus:border-vp-coral transition-all font-medium"
          />

          <button 
            type="submit"
            className="px-4 py-2.5 rounded-xl text-white font-bold hover:opacity-90 active:scale-95 transition-all shrink-0 cursor-pointer flex items-center gap-1.5 text-xs"
            style={{ backgroundColor: 'var(--vp-coral)' }}
          >
            <span>Enviar</span>
            <Send size={13} />
          </button>
        </div>
      </form>
    </div>
  )
}
