'use client'

import React, { useState } from 'react'
import { Send, Loader2, Paperclip } from 'lucide-react'
import { VoiceNoteRecorder } from './VoiceNoteRecorder'
import { AttachmentPreviewChip } from './AttachmentPreviewChip'
import { AttachMenuPopover } from './AttachMenuPopover'

interface MessageComposerProps {
  body: string
  setBody: React.Dispatch<React.SetStateAction<string>>
  attachment: File | null
  setAttachment: (file: File | null) => void
  attachmentPreview: string | null
  isClosed: boolean
  sending: boolean
  uploading: boolean
  onSend: () => void
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void
  recordingState: 'idle' | 'recording' | 'locked'
  recordingDuration: number
  onRecordStart: (e: React.MouseEvent | React.TouchEvent) => void
  onRecordMove: (e: React.MouseEvent | React.TouchEvent) => void
  onRecordEnd: () => void
  cancelRecording: () => void
  stopAndSaveRecording: (cancel: boolean) => void
  formatDuration: (sec: number) => string
  textareaRef: React.RefObject<HTMLTextAreaElement | null>
  fileInputRef: React.RefObject<HTMLInputElement | null>
  handleFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void
}

export function MessageComposer({
  body,
  setBody,
  attachment,
  setAttachment,
  attachmentPreview,
  isClosed,
  sending,
  uploading,
  onSend,
  onKeyDown,
  recordingState,
  recordingDuration,
  onRecordStart,
  onRecordMove,
  onRecordEnd,
  cancelRecording,
  stopAndSaveRecording,
  formatDuration,
  textareaRef,
  fileInputRef,
  handleFileChange,
}: MessageComposerProps) {
  const [showAttachMenu, setShowAttachMenu] = useState(false)

  const triggerFilePicker = (acceptType: string) => {
    if (fileInputRef.current) {
      fileInputRef.current.accept = acceptType
      fileInputRef.current.click()
    }
    setShowAttachMenu(false)
  }

  return (
    <div style={{ padding: '8px 12px 12px', flexShrink: 0 }}>
      {attachment && (
        <AttachmentPreviewChip
          attachment={attachment}
          attachmentPreview={attachmentPreview}
          onRemove={() => {
            setAttachment(null)
            if (fileInputRef.current) fileInputRef.current.value = ''
          }}
        />
      )}

      {isClosed ? (
        <div
          style={{
            background: 'var(--vp-surface)',
            borderRadius: 14,
            padding: '10px 16px',
            textAlign: 'center',
            border: '1px solid var(--vp-border)',
          }}
        >
          <p style={{ margin: 0, fontSize: 12, color: 'var(--vp-muted)' }}>
            Esta conversación está cerrada
          </p>
        </div>
      ) : recordingState !== 'idle' ? (
        <VoiceNoteRecorder
          recordingState={recordingState}
          recordingDuration={recordingDuration}
          onRecordMove={onRecordMove}
          onRecordEnd={onRecordEnd}
          onCancel={cancelRecording}
          onSendLocked={() => stopAndSaveRecording(false)}
          formatDuration={formatDuration}
        />
      ) : (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 8,
            background: '#fff',
            borderRadius: 24,
            border: '1.5px solid var(--vp-border)',
            padding: '6px 6px 6px 14px',
            boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
            transition: 'border-color .15s',
            position: 'relative',
          }}
          onFocusCapture={(e) => (e.currentTarget.style.borderColor = 'var(--vp-coral)')}
          onBlurCapture={(e) => (e.currentTarget.style.borderColor = 'var(--vp-border)')}
        >
          <textarea
            ref={textareaRef}
            value={body}
            onChange={(e) => {
              setBody(e.target.value)
              e.target.style.height = 'auto'
              e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`
            }}
            onKeyDown={onKeyDown}
            placeholder="Escribe un mensaje…"
            rows={1}
            maxLength={5000}
            style={{
              flex: 1,
              border: 'none',
              outline: 'none',
              resize: 'none',
              maxHeight: 120,
              fontFamily: 'var(--vp-font-body)',
              fontSize: 13.5,
              lineHeight: 1.45,
              color: 'var(--vp-ink)',
              background: 'transparent',
              padding: '6px 0',
            }}
          />

          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            style={{ display: 'none' }}
            accept="image/*,application/*,audio/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt"
          />

          <AttachMenuPopover
            isOpen={showAttachMenu}
            onClose={() => setShowAttachMenu(false)}
            onSelectType={triggerFilePicker}
          />

          <button
            type="button"
            onClick={() => setShowAttachMenu((prev) => !prev)}
            disabled={uploading || sending}
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              flexShrink: 0,
              border: 'none',
              background: 'transparent',
              color: showAttachMenu ? 'var(--vp-coral)' : 'var(--vp-muted)',
              cursor: uploading || sending ? 'default' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'color .15s',
            }}
            onMouseEnter={(e) => {
              if (!(uploading || sending)) e.currentTarget.style.color = 'var(--vp-coral)'
            }}
            onMouseLeave={(e) => {
              if (!(uploading || sending) && !showAttachMenu)
                e.currentTarget.style.color = 'var(--vp-muted)'
            }}
            title="Adjuntar archivo"
          >
            {uploading ? (
              <Loader2 size={15} className="animate-spin" />
            ) : (
              <Paperclip size={15} />
            )}
          </button>

          {!body.trim() && !attachment ? (
            <button
              type="button"
              onMouseDown={onRecordStart}
              onTouchStart={onRecordStart}
              onMouseUp={onRecordEnd}
              onTouchEnd={onRecordEnd}
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                flexShrink: 0,
                border: 'none',
                background: 'var(--vp-surface)',
                color: 'var(--vp-muted)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background .15s, color .15s',
                userSelect: 'none',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--vp-coral)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--vp-muted)')}
              title="Mantén presionado y desliza hacia arriba para grabar audio"
            >
              <Send size={15} strokeWidth={2.2} />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSend}
              disabled={sending || uploading}
              style={{
                width: 36,
                height: 36,
                borderRadius: '50%',
                flexShrink: 0,
                border: 'none',
                background: 'var(--vp-coral)',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'background .15s, transform .1s',
              }}
              aria-label="Enviar"
            >
              {sending ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <Send size={15} strokeWidth={2.2} />
              )}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
