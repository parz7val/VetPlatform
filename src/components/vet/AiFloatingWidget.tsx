'use client'

import { useState, useRef, useEffect } from 'react'
import { Sparkles, X, Paperclip, Mic, Square, Volume2, Copy, Check } from 'lucide-react'

export type AIMessageContentPart = 
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

interface Message { role: 'user' | 'assistant'; content: string | AIMessageContentPart[] }

function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  let remaining = text
  let key = 0

  while (remaining) {
    const boldMatch = remaining.match(/^([\s\S]*?)\*\*(.+?)\*\*([\s\S]*)$/)
    if (boldMatch) {
      const [, before, boldText, after] = boldMatch
      if (before) parts.push(<span key={key++}>{before}</span>)
      parts.push(<strong key={key++} style={{ fontWeight: 700 }}>{boldText}</strong>)
      remaining = after
      continue
    }

    const italicMatch = remaining.match(/^([\s\S]*?)\*(.+?)\*([\s\S]*)$/)
    if (italicMatch) {
      const [, before, italicText, after] = italicMatch
      if (before) parts.push(<span key={key++}>{before}</span>)
      parts.push(<em key={key++}>{italicText}</em>)
      remaining = after
      continue
    }

    parts.push(<span key={key++}>{remaining}</span>)
    break
  }

  return parts
}

function FormattedMarkdown({ text, isUser = false }: { text: string; isUser?: boolean }) {
  if (isUser) {
    return <span style={{ whiteSpace: 'pre-wrap' }}>{text}</span>
  }

  // Pre-process text: convert inline numbered list items into separate block lines
  const normalized = text
    .replace(/(\S)\s+(\d+\.\s+\*\*)/g, '$1\n\n$2')
    .replace(/(\S)\s+(\d+\.\s+[A-Z])/g, '$1\n\n$2')

  const lines = normalized.split(/\n+/).map(l => l.trim()).filter(Boolean)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, lineHeight: 1.6 }}>
      {lines.map((line, index) => {
        const numMatch = line.match(/^(\d+)\.\s+(.*)$/)
        if (numMatch) {
          const [, num, content] = numMatch
          return (
            <div key={index} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <span style={{ fontWeight: 700, color: 'var(--vp-coral)', flexShrink: 0, minWidth: 18 }}>
                {num}.
              </span>
              <div style={{ flex: 1 }}>{parseInlineMarkdown(content)}</div>
            </div>
          )
        }

        const bulletMatch = line.match(/^[-*]\s+(.*)$/)
        if (bulletMatch) {
          const [, content] = bulletMatch
          return (
            <div key={index} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', paddingLeft: 4 }}>
              <span style={{ color: 'var(--vp-coral)', fontWeight: 700, flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>{parseInlineMarkdown(content)}</div>
            </div>
          )
        }

        return (
          <p key={index} style={{ margin: 0 }}>
            {parseInlineMarkdown(line)}
          </p>
        )
      })}
    </div>
  )
}

function extractPlainText(content: string | AIMessageContentPart[]): string {
  if (typeof content === 'string') return content
  return content
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map(p => p.text)
    .join(' ')
}

interface SpeechRecognitionLike {
  continuous: boolean
  interimResults: boolean
  lang: string
  start: () => void
  stop: () => void
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
}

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
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  // True while the assistant reply is still arriving; the typing indicator hides once
  // the first chunk is on screen but the composer stays disabled until the stream ends.
  const [streaming, setStreaming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => () => abortRef.current?.abort(), [])
  const [attachments, setAttachments] = useState<{file: File, base64: string}[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [isRecording, setIsRecording] = useState(false)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike
        webkitSpeechRecognition?: new () => SpeechRecognitionLike
      }
      const SpeechRecognition = win.SpeechRecognition || win.webkitSpeechRecognition
      if (SpeechRecognition) {
        recognitionRef.current = new SpeechRecognition()
        recognitionRef.current.continuous = true
        recognitionRef.current.interimResults = true
        recognitionRef.current.lang = 'es-ES'

        recognitionRef.current.onresult = (e) => {
          let currentTranscript = ''
          for (let i = e.resultIndex; i < e.results.length; i++) {
            currentTranscript += e.results[i][0].transcript
          }
          setInput(prev => prev + ' ' + currentTranscript)
        }
        
        recognitionRef.current.onerror = () => setIsRecording(false)
        recognitionRef.current.onend = () => setIsRecording(false)
      }
    }
  }, [])

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop()
      setIsRecording(false)
    } else {
      if (recognitionRef.current) {
        setInput('')
        recognitionRef.current.start()
        setIsRecording(true)
      } else {
        alert("Tu navegador no soporta reconocimiento de voz.")
      }
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      Array.from(e.target.files).forEach(file => {
        const reader = new FileReader()
        reader.onloadend = () => {
          setAttachments(p => [...p, { file, base64: reader.result as string }])
        }
        reader.readAsDataURL(file)
      })
    }
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)

  const speakText = (text: string, idx: number) => {
    if (speakingIdx === idx) {
      window.speechSynthesis.cancel()
      setSpeakingIdx(null)
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'es-ES'
    utterance.onend = () => setSpeakingIdx(null)
    window.speechSynthesis.speak(utterance)
    setSpeakingIdx(idx)
  }

  const handleCopyText = (content: string | AIMessageContentPart[], idx: number) => {
    const plainText = extractPlainText(content)
    if (!plainText) return

    const doSuccess = () => {
      setCopiedIdx(idx)
      setTimeout(() => setCopiedIdx(null), 2000)
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(plainText).then(doSuccess).catch(() => fallbackCopy(plainText, doSuccess))
    } else {
      fallbackCopy(plainText, doSuccess)
    }
  }

  const fallbackCopy = (text: string, onSuccess: () => void) => {
    try {
      const textarea = document.createElement('textarea')
      textarea.value = text
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      document.body.removeChild(textarea)
      onSuccess()
    } catch (err) {
      console.error('[AiFloatingWidget] Copy error:', err)
    }
  }

  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)
  const positionRef = useRef<{ x: number; y: number } | null>(null)
  const [dragEnabled, setDragEnabled] = useState(false)
  const longPressTimer = useRef<NodeJS.Timeout | null>(null)
  const startPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const dragStartOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const isDraggingActive = useRef(false)
  const wasDraggedRef = useRef(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedPos = localStorage.getItem('pf_ai_chat_position')
      if (savedPos) {
        try {
          const parsed = JSON.parse(savedPos)
          setPosition(parsed)
          positionRef.current = parsed
        } catch {}
      }
    }
  }, [])

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, open])

  const sendMessage = async () => {
    if (!input.trim() && attachments.length === 0) return
    if (loading || streaming) return

    const userText = input.trim()
    let msgContent: string | AIMessageContentPart[] = userText

    if (attachments.length > 0) {
      const parts: AIMessageContentPart[] = attachments.map(a => ({
        type: 'image_url',
        image_url: { url: a.base64 }
      }))
      if (userText) parts.unshift({ type: 'text', text: userText })
      msgContent = parts
    }

    setInput('')
    setAttachments([])
    if (isRecording) toggleRecording()

    setMessages(p => [...p, { role: 'user', content: msgContent }])
    setLoading(true)

    const appendToLastAssistant = (chunk: string) => {
      setMessages(p => {
        const last = p[p.length - 1]
        if (!last || last.role !== 'assistant' || typeof last.content !== 'string') return p
        return [...p.slice(0, -1), { ...last, content: last.content + chunk }]
      })
    }

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msgContent, pet_id: petId, history: messages, stream: true }),
        signal: controller.signal,
      })

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string; reply?: string } | null
        setMessages(p => [...p, { role: 'assistant', content: data?.error ?? data?.reply ?? 'Error al obtener respuesta.' }])
      } else if ((res.headers.get('content-type') ?? '').startsWith('text/plain') && res.body) {
        setMessages(p => [...p, { role: 'assistant', content: '' }])
        setStreaming(true)
        const reader = res.body.getReader()
        const decoder = new TextDecoder()
        let first = true
        try {
          for (;;) {
            const { done, value } = await reader.read()
            if (done) break
            const chunk = decoder.decode(value, { stream: true })
            if (!chunk) continue
            if (first) { first = false; setLoading(false) }
            appendToLastAssistant(chunk)
          }
          const tail = decoder.decode()
          if (tail) appendToLastAssistant(tail)
        } catch {
          if (controller.signal.aborted) return
          appendToLastAssistant('\n\n(La respuesta se interrumpió.)')
        }
      } else {
        const data = (await res.json()) as { reply?: string }
        setMessages(p => [...p, { role: 'assistant', content: data.reply ?? 'Error al obtener respuesta.' }])
      }
    } catch {
      if (controller.signal.aborted) return
      setMessages(p => [...p, { role: 'assistant', content: 'Error de conexión. Intenta de nuevo.' }])
    }
    setLoading(false)
    setStreaming(false)
  }

  const handleStart = (clientX: number, clientY: number) => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current)
    
    startPos.current = { x: clientX, y: clientY }
    setDragEnabled(false)
    isDraggingActive.current = false

    longPressTimer.current = setTimeout(() => {
      setDragEnabled(true)
      isDraggingActive.current = true
      
      if (buttonRef.current) {
        const rect = buttonRef.current.getBoundingClientRect()
        dragStartOffset.current = {
          x: clientX - rect.left,
          y: clientY - rect.top,
        }
      }
    }, 1000)
  }

  const handleMove = (clientX: number, clientY: number, e: MouseEvent | TouchEvent) => {
    if (longPressTimer.current && !isDraggingActive.current) {
      const dx = clientX - startPos.current.x
      const dy = clientY - startPos.current.y
      const distance = Math.sqrt(dx * dx + dy * dy)
      // Cancel long press timer if pointer moves too far before activation
      if (distance > 8) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
    }

    if (isDraggingActive.current) {
      if (e.cancelable) {
        e.preventDefault()
      }
      
      const newX = clientX - dragStartOffset.current.x
      const newY = clientY - dragStartOffset.current.y
      
      const btnSize = 56
      const maxX = window.innerWidth - btnSize - 8
      const maxY = window.innerHeight - btnSize - 8
      
      const newPos = {
        x: Math.max(8, Math.min(newX, maxX)),
        y: Math.max(8, Math.min(newY, maxY)),
      }
      setPosition(newPos)
      positionRef.current = newPos
    }
  }

  const handleEnd = () => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
    
    const wasDragging = isDraggingActive.current
    isDraggingActive.current = false
    setDragEnabled(false)

    if (wasDragging && positionRef.current) {
      localStorage.setItem('pf_ai_chat_position', JSON.stringify(positionRef.current))
    }

    return wasDragging
  }

  useEffect(() => {
    if (open) return

    const onMove = (e: MouseEvent) => {
      handleMove(e.clientX, e.clientY, e)
    }
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleMove(e.touches[0].clientX, e.touches[0].clientY, e)
      }
    }
    
    const onEnd = () => {
      const wasDragging = handleEnd()
      if (wasDragging) {
        wasDraggedRef.current = true
        setTimeout(() => {
          wasDraggedRef.current = false
        }, 50)
      }
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onEnd)
    }

    const onMouseDownHandler = (e: MouseEvent) => {
      if (e.button !== 0) return
      handleStart(e.clientX, e.clientY)
      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onEnd)
    }

    const onTouchStartHandler = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleStart(e.touches[0].clientX, e.touches[0].clientY)
        window.addEventListener('touchmove', onTouchMove, { passive: false })
        window.addEventListener('touchend', onEnd)
      }
    }

    const buttonEl = buttonRef.current
    if (buttonEl) {
      buttonEl.addEventListener('mousedown', onMouseDownHandler)
      buttonEl.addEventListener('touchstart', onTouchStartHandler, { passive: true })
    }

    return () => {
      if (buttonEl) {
        buttonEl.removeEventListener('mousedown', onMouseDownHandler)
        buttonEl.removeEventListener('touchstart', onTouchStartHandler)
      }
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onEnd)
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
    }
  }, [open])

  const isLeftHalf = position && typeof window !== 'undefined'
    ? (position.x < window.innerWidth / 2 && window.innerWidth >= 768)
    : false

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
          z-index: 50;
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
            if (wasDraggedRef.current) {
              e.preventDefault()
              e.stopPropagation()
              return
            }
            setOpen(true)
          }}
          className="vp-ai-btn"
          style={{
            transform: dragEnabled ? 'scale(1.15)' : undefined,
            opacity: dragEnabled ? 0.9 : 1,
            boxShadow: dragEnabled ? '0 8px 24px rgba(0,0,0,0.25)' : undefined,
            cursor: dragEnabled ? 'move' : 'pointer',
            position: position ? 'fixed' : undefined,
            left: position ? `${position.x}px` : undefined,
            top: position ? `${position.y}px` : undefined,
            bottom: position ? 'auto' : undefined,
            right: position ? 'auto' : undefined,
            transition: dragEnabled ? 'none' : 'transform 0.2s',
          }}
          onMouseEnter={e => {
            if (!dragEnabled) e.currentTarget.style.transform = 'scale(1.05)'
          }}
          onMouseLeave={e => {
            if (!dragEnabled) e.currentTarget.style.transform = 'scale(1)'
          }}
          aria-label={`Abrir ${title}`}
        >
          <Sparkles size={24} strokeWidth={2} />
        </button>
      ) : (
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
            <button onClick={() => setOpen(false)} style={{ background: 'transparent', border: 'none', color: 'var(--vp-info-fg)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, borderRadius: 8, transition: 'background 0.2s' }}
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
                    <button key={s} onClick={() => setInput(s)}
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
                        onClick={() => handleCopyText(m.content, i)}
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
                        onClick={() => speakText(extractPlainText(m.content), i)}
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
                       <button onClick={() => setAttachments(p => p.filter((_, i) => i !== idx))} style={{ position: 'absolute', top: -4, right: -4, background: 'var(--vp-coral)', color: 'white', borderRadius: '50%', border: 'none', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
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
                <input type="file" accept="image/*,video/*" ref={fileInputRef} style={{ display: 'none' }} multiple onChange={handleFileChange} />
                {showDictation && (
                  <button onClick={toggleRecording} style={{ background: 'transparent', border: 'none', cursor: 'pointer', padding: 4, color: isRecording ? 'var(--vp-coral)' : 'var(--vp-muted)', display: 'flex', alignItems: 'center' }}>
                    {isRecording ? <Square size={18} className="animate-pulse" /> : <Mic size={18} />}
                  </button>
                )}
                {onOpenVoice && (
                  <button
                    type="button"
                    onClick={() => { setOpen(false); onOpenVoice() }}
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
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
                  placeholder={isRecording ? "Escuchando..." : "Pregunta a la IA..."}
                  style={{
                    flex: 1, padding: '10px 14px', borderRadius: 12, border: '1px solid var(--vp-border)',
                    outline: 'none', font: 'var(--vp-text-sm)', color: 'var(--vp-ink)'
                  }}
                />
                <button onClick={sendMessage} disabled={loading || streaming || (!input.trim() && attachments.length === 0)} style={{
                  background: 'var(--vp-brand)', color: '#fff', border: 'none', borderRadius: 12,
                  padding: '0 16px', cursor: 'pointer', font: 'var(--vp-text-sm)', fontWeight: 600,
                  opacity: (loading || streaming || (!input.trim() && attachments.length === 0)) ? 0.5 : 1
                }}>
                  Enviar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
