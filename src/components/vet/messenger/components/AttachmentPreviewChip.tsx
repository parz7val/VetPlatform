'use client'

import React from 'react'
import { X } from 'lucide-react'

interface AttachmentPreviewChipProps {
  attachment: File
  attachmentPreview: string | null
  onRemove: () => void
}

export function AttachmentPreviewChip({
  attachment,
  attachmentPreview,
  onRemove,
}: AttachmentPreviewChipProps) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        background: 'var(--vp-surface)',
        padding: '8px 12px',
        borderRadius: 14,
        border: '1.5px solid var(--vp-border)',
        margin: '0 8px 8px',
        fontSize: 12.5,
        maxWidth: 'fit-content',
      }}
    >
      {attachmentPreview ? (
        <img
          src={attachmentPreview}
          alt="Vista previa"
          style={{
            width: 44,
            height: 44,
            objectFit: 'cover',
            borderRadius: 8,
            border: '1px solid var(--vp-border)',
          }}
        />
      ) : (
        <div
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            background: '#eff6ff',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--vp-brand)',
            fontWeight: 700,
            fontSize: 16,
          }}
        >
          📄
        </div>
      )}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span
          style={{
            color: 'var(--vp-ink)',
            fontWeight: 700,
            fontSize: 12.5,
            maxWidth: 220,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {attachment.name}
        </span>
        <span style={{ fontSize: 10.5, color: 'var(--vp-muted)' }}>
          {(attachment.size / 1024 / 1024).toFixed(2)} MB
        </span>
      </div>
      <button
        type="button"
        onClick={onRemove}
        style={{
          border: 'none',
          background: 'rgba(0,0,0,0.05)',
          borderRadius: '50%',
          padding: 4,
          cursor: 'pointer',
          display: 'flex',
          color: 'var(--vp-muted)',
          marginLeft: 4,
        }}
        title="Quitar archivo"
      >
        <X size={14} />
      </button>
    </div>
  )
}
