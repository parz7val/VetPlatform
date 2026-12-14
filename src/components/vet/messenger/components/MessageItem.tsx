'use client'

import React from 'react'
import type { MessageRow } from '@/app/actions/conversations'
import { formatTime } from '@/lib/utils/date'
import { MessengerAvatar } from './MessengerAvatar'
import { AttachmentRenderer } from './AttachmentRenderer'

interface MessageItemProps {
  msg: MessageRow
  isMine: boolean
  isTemp: boolean
  senderName: string
  showName: boolean
  showAvatar: boolean
  showTimestamp: boolean
  otherName: string
  otherAvatar: string | null
}

export function MessageItem({
  msg,
  isMine,
  isTemp,
  senderName,
  showName,
  showAvatar,
  showTimestamp,
  otherName,
  otherAvatar,
}: MessageItemProps) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isMine ? 'flex-end' : 'flex-start',
        marginBottom: 3,
      }}
    >
      {showName && (
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: 'var(--vp-coral)',
            margin: '6px 44px 2px 0',
          }}
        >
          {senderName}
        </span>
      )}

      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 6,
          flexDirection: isMine ? 'row-reverse' : 'row',
        }}
      >
        {!isMine && showAvatar ? (
          <MessengerAvatar name={otherName} avatarUrl={otherAvatar} size={28} />
        ) : !isMine ? (
          <div style={{ width: 28, flexShrink: 0 }} />
        ) : null}

        <div
          style={{
            maxWidth: 320,
            padding: '9px 13px',
            borderRadius: isMine ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
            background: isMine ? 'var(--vp-coral)' : '#fff',
            border: isMine ? 'none' : '1px solid var(--vp-border)',
            color: isMine ? '#fff' : 'var(--vp-ink)',
            fontSize: 13.5,
            lineHeight: 1.45,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            opacity: isTemp ? 0.65 : 1,
            transition: 'opacity 0.2s',
            boxShadow: isMine
              ? '0 2px 8px rgba(var(--vp-coral-rgb, 239,86,74), 0.25)'
              : '0 1px 4px rgba(0,0,0,0.06)',
          }}
        >
          {msg.body}
          {msg.attachment_path && <AttachmentRenderer path={msg.attachment_path} />}
        </div>
      </div>

      {showTimestamp && (
        <span
          style={{
            fontSize: 10,
            color: 'var(--vp-muted)',
            fontWeight: 400,
            marginTop: 2,
            marginRight: isMine ? 6 : 0,
            marginLeft: isMine ? 0 : 40,
          }}
        >
          {isTemp ? 'Enviando…' : formatTime(msg.created_at)}
        </span>
      )}
    </div>
  )
}
