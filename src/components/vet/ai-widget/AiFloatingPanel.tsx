'use client'

import type React from 'react'
import { Sparkles, X, Paperclip, Mic, Square, Volume2, Copy, Check } from 'lucide-react'
import { FormattedMarkdown, extractPlainText, type AIMessageContentPart, type AiChatMessage } from './AiMarkdown'

interface AiFloatingPanelProps {
  title: string
  petName: string
  suggestedPrompts: string[]
  showDictation: boolean
  onOpenVoice?: () => void
  position: { x: number; y: number } | null
  isLeftHalf: boolean
  messages: AiChatMessage[]
  input: string
  loading: boolean
  streaming: boolean
  attachments: { file: File; base64: string }[]
  isRecording: boolean
  speakingIdx: number | null
  copiedIdx: number | null
  bottomRef: React.RefObject<HTMLDivElement | null>
  fileInputRef: React.RefObject<HTMLInputElement | null>
  onClose: () => void
  onInputChange: (val: string) => void
  onSendMessage: () => void
  onToggleRecording: () => void
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
  onRemoveAttachment: (idx: number) => void
  onCopyText: (content: string | AIMessageContentPart[], idx: number) => void
  onSpeakText: (text: string, idx: number) => void
}

export function AiFloatingPanel({
  title,
  petName,
  suggestedPrompts,
  showDictation,
  onOpenVoice,
  position,
  isLeftHalf,
  messages,
  input,
  loading,
  streaming,
  attachments,
  isRecording,
  speakingIdx,
  copiedIdx,
  bottomRef,
  fileInputRef,
  onClose,
  onInputChange,
  onSendMessage,
  onToggleRecording,
  onFileChange,
  onRemoveAttachment,
  onCopyText,
  onSpeakText,
}: AiFloatingPanelProps) {
  return (
    <div
      className="vp-ai-panel"
      style={{
        left: position ? (isLeftHalf ? '24px' : 'auto') : undefined,
        right: position ? (isLeftHalf ? 'auto' : '24px') : undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--vp-border)', background: 'var(--vp-info)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, color: 'var(--vp-info-fg)' }}>
          <Sparkles size={20} strokeWidth={2} />
          <div>
            <h3 style={{ font: 'var(--vp-text-h3)', margin: 0, color: 'inherit' }}>{title}</h3>
            <p style={{ font: 'var(--vp-text-sm)', margin: 0, opacity: 0.9 }}>Paciente: {petName}</p>
          </div>
        </div>
        <button
          onClick={onClose}
          style={{ background: 'transparent', border: 'none', color: 'var(--vp-info-fg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, transition: 'background 0.2s' }}
          onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.2)'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          <X size={20} />
        </button>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', color: 'var(--vp-muted)', font: 'var(--vp-text-sm)', marginTop: 40 }}>
            <p style={{ marginBottom: 16 }}>Consulta el Historial clínico o analiza los síntomas de {petName}.</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {suggestedPrompts.map(s => (
                <button
                  key={s}
                  onClick={() => onInputChange(s)}
                  style={{
                    background: 'var(--vp-surface)', color: 'var(--vp-info-fg)', border: '1px solid var(--vp-border)',
                    padding: '8px 12px', borderRadius: 10, font: 'var(--vp-text-xs)', cursor: 'pointer',
                    transition: 'background 0.2s', textAlign: 'left'
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--vp-info)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'var(--vp-surface)'}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((m, i) => (
          <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div style={{
              maxWidth: '88%', padding: '12px 16px', borderRadius: 16, font: 'var(--vp-text-sm)', lineHeight: 1.5,
              ...(m.role === 'user'
                ? { background: 'var(--vp-coral)', color: '#fff', borderBottomRightRadius: 4 }
                : { background: 'var(--vp-surface)', color: 'var(--vp-ink)', borderBottomLeftRadius: 4, border: '0.5px solid var(--vp-border)' }
              )
            }}>
              {typeof m.content === 'string' ? (
                <FormattedMarkdown text={m.content} isUser={m.role === 'user'} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {m.content.map((part, idx) => (
                    part.type === 'text' ? (
                      <FormattedMarkdown key={idx} text={part.text} isUser={m.role === 'user'} />
                    ) : part.type === 'image_url' ? (
                      <img key={idx} src={part.image_url.url} alt="adjunto" style={{ maxWidth: '100%', borderRadius: 8 }} />
                    ) : null
                  ))}
                </div>
              )}

              {m.role === 'assistant' && (
                <div style={{ marginTop: 10, borderTop: '1px solid rgba(0,0,0,0.08)', paddingTop: 8, display: 'flex', justifyContent: 'flex-end', gap: 14 }}>
                  <button
                    onClick={() => onCopyText(m.content, i)}
                    style={{
                      background: 'transparent', border: 'none', cursor: 'pointer',
                      opacity: copiedIdx === i ? 1 : 0.7, display: 'flex', alignItems: 'center', gap: 4, padding: 0,
                      color: copiedIdx === i ? '#16a34a' : 'var(--vp-ink)', transition: 'all 0.15s'
                    }}
                    title="Copiar respuesta"
                  >
                    {copiedIdx === i ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                    <span style={{ fontSize: 11, fontWeight: 600 }}>{copiedIdx === i ? '¡Copiado!' : 'Copiar'}</span>
                  </button>

                  <button
                    onClick={() => onSpeakText(extractPlainText(m.content), i)}
                    style={{
                      background: 'transparent', border: 'none', cursor: 'pointer',
                      opacity: speakingIdx === i ? 1 : 0.7, display: 'flex', alignItems: 'center', gap: 4, padding: 0,
                      color: speakingIdx === i ? 'var(--vp-coral)' : 'var(--vp-ink)', transition: 'all 0.15s'
                    }}
                    title="Escuchar respuesta"
                  >
                    {speakingIdx === i ? <Square size={14} color="var(--vp-coral)" /> : <Volume2 size={14} />}
                    <span style={{ fontSize: 11, fontWeight: 600 }}>{speakingIdx === i ? 'Detener' : 'Escuchar'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
            <div style={{ padding: '10px 14px', borderRadius: 16, background: 'var(--vp-surface)', border: '0.5px solid var(--vp-border)', borderBottomLeftRadius: 4 }}>
              <span style={{ color: 'var(--vp-muted)', font: 'var(--vp-text-sm)' }}>Escribiendo...</span>
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={{ padding: 16, borderTop: '1px solid var(--vp-border)' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {attachments.length > 0 && (
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
              {attachments.map((att, idx) => (
                <div key={idx} style={{ position: 'relative', flexShrink: 0 }}>
                  <img src={att.base64} alt="preview" style={{ height: 48, borderRadius: 8, border: '1px solid var(--vp-border)' }} />
                  <button
                    onClick={() => onRemoveAttachment(idx)}
                    style={{ position: 'absolute', top: -4, right: -4, background: 'var(--vp-coral)', color: 'white', borderRadius: '50%', border: 'none', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                  >
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <button onClick={() => fileInputRef.current?.click()} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: 'var(--vp-muted)', display: 'flex', alignItems: 'center' }}>
              <Paperclip size={18} />
            </button>
            <input type="file" accept="image/*,video/*" ref={fileInputRef} style={{ display: 'none' }} multiple onChange={onFileChange} />
            {showDictation && (
              <button onClick={onToggleRecording} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: isRecording ? 'var(--vp-coral)' : 'var(--vp-muted)', display: 'flex', alignItems: 'center' }}>
                {isRecording ? <Square size={18} className="animate-pulse" /> : <Mic size={18} />}
              </button>
            )}
            {onOpenVoice && (
              <button
                type="button"
                onClick={() => { onClose(); onOpenVoice() }}
                aria-label="Hablar por voz con el asistente"
                title="Hablar por voz"
                className="vp-ai-voice-cta"
              >
                <Mic size={16} />
                Hablar
              </button>
            )}
            <input
              value={input}
              onChange={e => onInputChange(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && !e.shiftKey && onSendMessage()}
              placeholder={isRecording ? 'Escuchando...' : 'Pregunta a la IA...'}
              style={{
                flex: 1, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--vp-border)',
                outline: 'none', font: 'var(--vp-text-sm)', color: 'var(--vp-ink)'
              }}
            />
            <button
              onClick={onSendMessage}
              disabled={loading || streaming || (!input.trim() && attachments.length === 0)}
              style={{
                background: 'var(--vp-brand)', color: '#fff', border: 'none', borderRadius: 12,
                padding: '0 16px', cursor: 'pointer', font: 'var(--vp-text-sm)', fontWeight: 600,
                opacity: (loading || streaming || (!input.trim() && attachments.length === 0)) ? 0.5 : 1
              }}
            >
              Enviar
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
