'use client'

import React, { useState, useRef, useEffect } from 'react'
import type { MessageRow } from '@/app/actions/conversations'

interface UseMessageSenderOptions {
  convId: string
  myProfileId: string
  isClosed: boolean
  setMessages: React.Dispatch<React.SetStateAction<MessageRow[]>>
  onMessageSent?: (convId: string, body: string, createdAt: string) => void
}

export function useMessageSender({
  convId,
  myProfileId,
  isClosed,
  setMessages,
  onMessageSent,
}: UseMessageSenderOptions) {
  const [body, setBody] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [attachment, setAttachment] = useState<File | null>(null)
  const [attachmentPreview, setAttachmentPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!attachment) {
      setAttachmentPreview(null)
      return
    }
    if (attachment.type.startsWith('image/')) {
      const url = URL.createObjectURL(attachment)
      setAttachmentPreview(url)
      return () => {
        URL.revokeObjectURL(url)
      }
    }
    setAttachmentPreview(null)
  }, [attachment])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setAttachment(file)
    }
  }

  const handleUploadAndSendAudio = async (audioFile: File) => {
    setSending(true)
    setError('')
    setUploading(true)

    const formData = new FormData()
    formData.append('file', audioFile)
    formData.append('conversation_id', convId)

    let uploadedPath: string | null = null

    try {
      const uploadRes = await fetch('/api/files/chat-upload', {
        method: 'POST',
        body: formData,
      })
      const uploadData = await uploadRes.json()
      if (!uploadRes.ok) throw new Error(uploadData.error ?? 'Error al subir el archivo de audio')
      uploadedPath = uploadData.path
    } catch (err: any) {
      setError(err.message ?? 'Error al subir el audio')
      setSending(false)
      setUploading(false)
      return
    } finally {
      setUploading(false)
    }

    const messageBody = 'Nota de voz'
    const tempId = `temp-${Date.now()}`
    const tempMsg: MessageRow = {
      id: tempId,
      sender_profile_id: myProfileId,
      sender_role: 'veterinarian',
      body: messageBody,
      attachment_path: uploadedPath,
      read_by_recipient: false,
      created_at: new Date().toISOString(),
      profiles: null,
    }

    setMessages((prev) => [...prev, tempMsg])

    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: messageBody,
          attachment_path: uploadedPath ?? undefined,
        }),
      })
      if (!res.ok) throw new Error('Error al enviar nota de voz')
      const sentMsg = await res.json()
      setMessages((prev) => prev.map((m) => (m.id === tempId ? sentMsg : m)))
    } catch (err: any) {
      setError(err.message ?? 'Error al guardar la nota de voz')
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
    } finally {
      setSending(false)
    }
  }

  const handleSend = async () => {
    const trimmed = body.trim()
    if ((!trimmed && !attachment) || sending || isClosed) return
    setSending(true)
    setError('')

    let uploadedPath: string | null = null

    if (attachment) {
      setUploading(true)
      const formData = new FormData()
      formData.append('file', attachment)
      formData.append('conversation_id', convId)

      try {
        const uploadRes = await fetch('/api/files/chat-upload', {
          method: 'POST',
          body: formData,
        })
        const uploadData = await uploadRes.json()
        if (!uploadRes.ok) throw new Error(uploadData.error ?? 'Error al subir el archivo')
        uploadedPath = uploadData.path
      } catch (err: any) {
        setError(err.message ?? 'Error al subir archivo')
        setSending(false)
        setUploading(false)
        return
      } finally {
        setUploading(false)
      }
    }

    const messageBody = trimmed || `Archivo adjunto: ${attachment?.name || 'documento'}`
    const tempId = `temp-${Date.now()}`
    const tempMsg: MessageRow = {
      id: tempId,
      sender_profile_id: myProfileId,
      sender_role: 'veterinarian',
      body: messageBody,
      attachment_path: uploadedPath,
      read_by_recipient: false,
      created_at: new Date().toISOString(),
      profiles: null,
    }

    setBody('')
    setAttachment(null)
    if (textareaRef.current) textareaRef.current.style.height = 'auto'
    if (fileInputRef.current) fileInputRef.current.value = ''

    setMessages((prev) => [...prev, tempMsg])
    onMessageSent?.(convId, messageBody, tempMsg.created_at)

    try {
      const res = await fetch(`/api/conversations/${convId}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          body: messageBody,
          attachment_path: uploadedPath ?? undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Error al enviar')
      setMessages((prev) => prev.map((m) => (m.id === tempId ? data.message : m)))
    } catch (err: any) {
      setError(err.message ?? 'Error al enviar')
      setMessages((prev) => prev.filter((m) => m.id !== tempId))
      setBody(trimmed)
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return {
    body,
    setBody,
    sending,
    uploading,
    error,
    setError,
    attachment,
    setAttachment,
    attachmentPreview,
    textareaRef,
    fileInputRef,
    handleFileChange,
    handleUploadAndSendAudio,
    handleSend,
    handleKeyDown,
  }
}
