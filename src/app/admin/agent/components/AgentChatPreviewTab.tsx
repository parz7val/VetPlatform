'use client'

import { Sparkles, Loader2, Send } from 'lucide-react'

interface AgentChatPreviewTabProps {
  agentName: string
  messages: { role: string; content: string }[]
  chatInput: string
  chatLoading: boolean
  onInputChange: (val: string) => void
  onSend: () => void
}

export function AgentChatPreviewTab({
  agentName,
  messages,
  chatInput,
  chatLoading,
  onInputChange,
  onSend,
}: AgentChatPreviewTabProps) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden shadow-sm flex flex-col" style={{ height: '60vh' }}>
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-12">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto mb-3">
              <Sparkles size={24} />
            </div>
            <p className="text-sm font-bold text-slate-900">Habla con {agentName}</p>
            <p className="text-xs text-slate-500 mt-1">
              Prueba con: &quot;Analiza el historial del paciente&quot; o &quot;¿Qué síntomas indican infección?&quot;
            </p>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className="max-w-[75%] rounded-2xl px-4 py-3 text-sm shadow-2xs"
              style={{
                background: m.role === 'user' ? 'var(--vp-coral)' : '#f8fafc',
                color: m.role === 'user' ? '#fff' : '#0f172a',
                borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
                border: m.role === 'user' ? 'none' : '1px solid #f1f5f9',
              }}
            >
              {m.role === 'assistant' && (
                <p className="text-xs font-bold mb-1 flex items-center gap-1 text-rose-600">
                  <Sparkles size={11} /> {agentName}
                </p>
              )}
              <p style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{m.content}</p>
            </div>
          </div>
        ))}
        {chatLoading && (
          <div className="flex justify-start">
            <div className="px-4 py-3 rounded-2xl text-xs bg-slate-100 text-slate-500 flex items-center gap-2">
              <Loader2 size={14} className="animate-spin text-rose-600" />
              <span>Analizando información...</span>
            </div>
          </div>
        )}
      </div>

      <div className="border-t border-slate-100 p-4 flex gap-3 bg-slate-50/50">
        <input
          value={chatInput}
          onChange={e => onInputChange(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), onSend())}
          placeholder="Pregunta algo al agente... (Enter para enviar)"
          className="flex-1 px-4 py-2.5 text-sm border border-slate-200 rounded-xl outline-none focus:border-rose-500 transition-all text-slate-800 bg-white"
        />
        <button
          onClick={onSend}
          disabled={chatLoading || !chatInput.trim()}
          className="btn-vp px-5 py-2.5 text-sm font-semibold rounded-xl disabled:opacity-50 flex items-center gap-2 cursor-pointer"
        >
          <Send size={15} />
          <span>Enviar</span>
        </button>
      </div>
    </div>
  )
}
