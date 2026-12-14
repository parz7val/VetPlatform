'use client'

import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
  getConversationMessagesAction,
  type MessageRow,
} from '@/app/actions/conversations'
import { useConversationRealtime } from '@/hooks/useConversationRealtime'
import type { ConvItem } from '../types'
import { useVoiceRecorder } from '../hooks/useVoiceRecorder'
import { useMessageSender } from '../hooks/useMessageSender'
import { MessageThreadHeader } from './MessageThreadHeader'
import { MessageListStream } from './MessageListStream'
import { MessageComposer } from './MessageComposer'

interface MessageThreadProps {
  conv: ConvItem
  myProfileId: string
  onBack: () => void
  onPinToggle: (id: string) => void
  onDelete: (id: string) => void
  onClear: (id: string) => Promise<boolean>
  isPinned: boolean
  onReadMessages?: (convId: string) => void
  onMessageSent?: (convId: string, body: string, createdAt: string) => void
}

export function MessageThread({
  conv,
  myProfileId,
  onBack,
  onPinToggle,
  onDelete,
  onClear,
  isPinned,
  onReadMessages,
  onMessageSent,
}: MessageThreadProps) {
  const [messages, setMessages] = useState<MessageRow[]>([])
  const [loading, setLoading] = useState(true)

  const bottomRef = useRef<HTMLDivElement>(null)
  const isFirstScroll = useRef(true)
  const isClosed = conv.status !== 'open'

  const {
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
  } = useMessageSender({
    convId: conv.id,
    myProfileId,
    isClosed,
    setMessages,
    onMessageSent,
  })

  const {
    recordingState,
    recordingDuration,
    formatDuration,
    handleRecordStart,
    handleRecordMove,
    stopAndSaveRecording,
    cancelRecording,
  } = useVoiceRecorder({
    onAudioReady: handleUploadAndSendAudio,
    onError: setError,
  })

  const handleClearChat = async () => {
    const success = await onClear(conv.id)
    if (success) {
      setMessages([])
    }
  }

  const onReadRef = useRef(onReadMessages)
  useEffect(() => {
    onReadRef.current = onReadMessages
  }, [onReadMessages])

  // Load messages
  useEffect(() => {
    setLoading(true)
    setMessages([])
    isFirstScroll.current = true

    getConversationMessagesAction(conv.id)
      .then((res) => {
        const data = res.messages ?? []
        setMessages(data)
        setLoading(false)
        const unreadIds = data
          .filter((m) => !m.read_by_recipient && m.sender_profile_id !== myProfileId)
          .map((m) => m.id)
        if (unreadIds.length > 0) {
          fetch(`/api/conversations/${conv.id}/read`, { method: 'POST' })
            .then(() => {
              onReadRef.current?.(conv.id)
            })
            .catch(() => {})
        }
      })
      .catch((err) => {
        console.error('[VetMessengerLayout] Error loading messages:', err)
        setLoading(false)
      })
  }, [conv.id, myProfileId])

  // Realtime subscription
  const handleNewMessage = useCallback(
    (data: MessageRow) => {
      if (data.sender_profile_id !== myProfileId && !data.read_by_recipient) {
        fetch(`/api/conversations/${conv.id}/read`, { method: 'POST' })
          .then(() => {
            onReadRef.current?.(conv.id)
          })
          .catch(() => {})
      }
      setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data]))
    },
    [conv.id, myProfileId]
  )

  useConversationRealtime({
    conversationId: conv.id,
    myProfileId,
    isClosed,
    onNewMessage: handleNewMessage,
  })

  // Auto-scroll
  useEffect(() => {
    if (!loading) {
      bottomRef.current?.scrollIntoView({
        behavior: isFirstScroll.current ? 'auto' : 'smooth',
        block: 'end',
      })
      isFirstScroll.current = false
    }
  }, [messages, loading])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      <MessageThreadHeader
        conv={conv}
        isClosed={isClosed}
        isPinned={isPinned}
        onBack={onBack}
        onPinToggle={onPinToggle}
        onClear={handleClearChat}
        onDelete={onDelete}
      />

      <MessageListStream
        messages={messages}
        loading={loading}
        myProfileId={myProfileId}
        conv={conv}
        bottomRef={bottomRef}
      />

      {error && (
        <p
          style={{
            fontSize: 12,
            color: '#dc2626',
            margin: '0 16px',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          {error}
        </p>
      )}

      <MessageComposer
        body={body}
        setBody={setBody}
        attachment={attachment}
        setAttachment={setAttachment}
        attachmentPreview={attachmentPreview}
        isClosed={isClosed}
        sending={sending}
        uploading={uploading}
        onSend={handleSend}
        onKeyDown={handleKeyDown}
        recordingState={recordingState}
        recordingDuration={recordingDuration}
        onRecordStart={handleRecordStart}
        onRecordMove={handleRecordMove}
        onRecordEnd={() => {
          if (recordingState === 'recording') stopAndSaveRecording(false)
        }}
        cancelRecording={cancelRecording}
        stopAndSaveRecording={stopAndSaveRecording}
        formatDuration={formatDuration}
        textareaRef={textareaRef}
        fileInputRef={fileInputRef}
        handleFileChange={handleFileChange}
      />
    </div>
  )
}
