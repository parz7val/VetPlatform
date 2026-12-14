'use client'

import React, { useRef, useEffect } from 'react'
import { Image as ImageIcon, FileText, Music } from 'lucide-react'

interface AttachMenuPopoverProps {
  isOpen: boolean
  onClose: () => void
  onSelectType: (acceptType: string) => void
}

export function AttachMenuPopover({ isOpen, onClose, onSelectType }: AttachMenuPopoverProps) {
  const attachMenuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutsideAttach(event: MouseEvent) {
      if (attachMenuRef.current && !attachMenuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutsideAttach)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutsideAttach)
    }
  }, [isOpen, onClose])

  if (!isOpen) return null

  return (
    <div
      ref={attachMenuRef}
      style={{
        position: 'absolute',
        bottom: '100%',
        right: 36,
        marginBottom: 10,
        background: '#fff',
        border: '1px solid var(--vp-border)',
        borderRadius: 16,
        boxShadow: '0 10px 25px rgba(0,0,0,0.08)',
        padding: '6px 0',
        display: 'flex',
        flexDirection: 'column',
        minWidth: 165,
        zIndex: 100,
      }}
    >
      <button
        type="button"
        onClick={() => onSelectType('image/*,video/*')}
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          color: 'var(--vp-ink)',
          fontSize: 13,
          fontWeight: 600,
          textAlign: 'left',
          width: '100%',
          transition: 'background 0.15s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-surface)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        <ImageIcon size={14} style={{ color: 'var(--vp-coral)' }} />
        <span>Imagen o Video</span>
      </button>

      <button
        type="button"
        onClick={() =>
          onSelectType('.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,application/*')
        }
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          color: 'var(--vp-ink)',
          fontSize: 13,
          fontWeight: 600,
          textAlign: 'left',
          width: '100%',
          transition: 'background 0.15s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-surface)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        <FileText size={14} style={{ color: 'var(--vp-coral)' }} />
        <span>Documento</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectType('audio/*')}
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          color: 'var(--vp-ink)',
          fontSize: 13,
          fontWeight: 600,
          textAlign: 'left',
          width: '100%',
          transition: 'background 0.15s',
        }}
        onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--vp-surface)')}
        onMouseLeave={(e) => (e.currentTarget.style.background = 'transparent')}
      >
        <Music size={14} style={{ color: 'var(--vp-coral)' }} />
        <span>Audio</span>
      </button>
    </div>
  )
}
