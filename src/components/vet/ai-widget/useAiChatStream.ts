'use client'

import type React from 'react'
import { useState, useRef, useEffect } from 'react'
import { extractPlainText, type AIMessageContentPart, type AiChatMessage } from './AiMarkdown'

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

export function useAiChatStream(petId: string, endpoint: string, isOpen: boolean) {
  const [messages, setMessages] = useState<AiChatMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [streaming, setStreaming] = useState(false)
  const [attachments, setAttachments] = useState<{ file: File; base64: string }[]>([])
  const [isRecording, setIsRecording] = useState(false)
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null)
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null)

  const abortRef = useRef<AbortController | null>(null)
  const bottomRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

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

  useEffect(() => {
    if (isOpen) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, isOpen])

  const toggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop()
      setIsRecording(false)
    } else if (recognitionRef.current) {
      setInput('')
      recognitionRef.current.start()
      setIsRecording(true)
    } else {
      alert('Tu navegador no soporta reconocimiento de voz.')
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

  const sendMessage = async () => {
    if ((!input.trim() && attachments.length === 0) || loading || streaming) return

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

  return {
    messages,
    input,
    setInput,
    loading,
    streaming,
    attachments,
    setAttachments,
    isRecording,
    speakingIdx,
    copiedIdx,
    bottomRef,
    fileInputRef,
    toggleRecording,
    handleFileChange,
    speakText,
    handleCopyText,
    sendMessage,
  }
}
