'use client'

import { useRef, useState } from 'react'
import { Sparkles } from 'lucide-react'
import { useDraggableFloatingButton } from './ai-widget/useDraggableFloatingButton'
import { useAiChatStream } from './ai-widget/useAiChatStream'
import { AiFloatingPanel } from './ai-widget/AiFloatingPanel'

export type { AIMessageContentPart } from './ai-widget/AiMarkdown'

interface AiFloatingWidgetProps {
  petId: string
  petName: string
  endpoint: string
  /** También fija el aria-label del botón flotante, no solo el header del panel. */
  title?: string
  /** El default está orientado a historial clínico — pasar prompts propios fuera del uso veterinario. */
  suggestedPrompts?: string[]
  showDictation?: boolean
  /**
   * Cuando se pasa, reemplaza el botón de dictado por uno que abre el
   * asistente de voz en tiempo real (ver OwnerFloatingWidgets) — cierra este
   * panel al activarse para que solo quede un panel flotante visible.
   */
  onOpenVoice?: () => void
}

const DEFAULT_SUGGESTED_PROMPTS = ['¿Cuál es el historial de este paciente?', 'Analiza sus últimos síntomas']

export default function AiFloatingWidget({
  petId,
  petName,
  endpoint,
  title = 'IA Clínica',
  suggestedPrompts = DEFAULT_SUGGESTED_PROMPTS,
  showDictation = true,
  onOpenVoice,
}: AiFloatingWidgetProps) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const drag = useDraggableFloatingButton(open, buttonRef)
  const chat = useAiChatStream(petId, endpoint, open)

  return (
    <>
      <style>{`
        .vp-ai-btn {
          position: fixed; bottom: 24px; right: 24px; z-index: 50;
          width: 56px; height: 56px; border-radius: 50%;
          background: var(--vp-info); color: var(--vp-info-fg);
          display: flex; align-items: center; justify-content: center;
          box-shadow: 0 4px 12px rgba(0,0,0,0.15); border: none; cursor: pointer;
          user-select: none;
        }
        .vp-ai-panel {
          position: fixed; bottom: 24px; right: 24px; z-index: 50;
          width: calc(100vw - 48px); max-width: 400px; height: 600px; max-height: calc(100vh - 48px);
          background: var(--vp-white); border-radius: 20px;
          box-shadow: 0 8px 32px rgba(0,0,0,0.15); border: 1px solid var(--vp-border);
          display: flex; flex-direction: column; overflow: hidden;
        }
        .vp-ai-voice-cta {
          display: flex; align-items: center; gap: 6px;
          background: #4f46e5; color: #fff; border: none; border-radius: 999px;
          padding: 8px 14px; font-size: 12.5px; font-weight: 600; cursor: pointer;
          box-shadow: 0 2px 8px rgba(79, 70, 229, 0.35);
          animation: vp-ai-voice-pulse 2.2s ease-in-out infinite;
          transition: transform 0.15s;
        }
        .vp-ai-voice-cta:hover { transform: scale(1.04); }
        @keyframes vp-ai-voice-pulse {
          0%, 100% { box-shadow: 0 2px 8px rgba(79, 70, 229, 0.35); }
          50% { box-shadow: 0 2px 16px rgba(79, 70, 229, 0.65); }
        }
        @media (max-width: 767px) {
          .vp-ai-btn {
            bottom: calc(76px + env(safe-area-inset-bottom));
            right: 16px;
          }
          .vp-ai-panel {
            bottom: calc(76px + env(safe-area-inset-bottom));
            right: 12px;
            width: calc(100vw - 24px);
            max-height: calc(100vh - 96px - env(safe-area-inset-bottom));
          }
        }
      `}</style>

      {!open ? (
        <button
          ref={buttonRef}
          onClick={e => {
            if (drag.checkWasDragged()) {
              e.preventDefault()
              e.stopPropagation()
              return
            }
            setOpen(true)
          }}
          className="vp-ai-btn"
          style={{
            transform: drag.dragEnabled ? 'scale(1.15)' : undefined,
            opacity: drag.dragEnabled ? 0.9 : 1,
            boxShadow: drag.dragEnabled ? '0 8px 24px rgba(0,0,0,0.25)' : undefined,
            cursor: drag.dragEnabled ? 'move' : 'pointer',
            position: drag.position ? 'fixed' : undefined,
            left: drag.position ? `${drag.position.x}px` : undefined,
            top: drag.position ? `${drag.position.y}px` : undefined,
            bottom: drag.position ? 'auto' : undefined,
            right: drag.position ? 'auto' : undefined,
            transition: drag.dragEnabled ? 'none' : 'transform 0.2s',
          }}
          onMouseEnter={e => { if (!drag.dragEnabled) e.currentTarget.style.transform = 'scale(1.05)' }}
          onMouseLeave={e => { if (!drag.dragEnabled) e.currentTarget.style.transform = 'scale(1)' }}
          aria-label={`Abrir ${title}`}
        >
          <Sparkles size={24} strokeWidth={2} />
        </button>
      ) : (
        <AiFloatingPanel
          title={title}
          petName={petName}
          suggestedPrompts={suggestedPrompts}
          showDictation={showDictation}
          onOpenVoice={onOpenVoice}
          position={drag.position}
          isLeftHalf={drag.isLeftHalf}
          messages={chat.messages}
          input={chat.input}
          loading={chat.loading}
          streaming={chat.streaming}
          attachments={chat.attachments}
          isRecording={chat.isRecording}
          speakingIdx={chat.speakingIdx}
          copiedIdx={chat.copiedIdx}
          bottomRef={chat.bottomRef}
          fileInputRef={chat.fileInputRef}
          onClose={() => setOpen(false)}
          onInputChange={chat.setInput}
          onSendMessage={chat.sendMessage}
          onToggleRecording={chat.toggleRecording}
          onFileChange={chat.handleFileChange}
          onRemoveAttachment={idx => chat.setAttachments(p => p.filter((_, i) => i !== idx))}
          onCopyText={chat.handleCopyText}
          onSpeakText={chat.speakText}
        />
      )}
    </>
  )
}
