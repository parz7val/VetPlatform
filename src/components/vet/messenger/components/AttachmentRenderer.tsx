'use client'

import React, { useState, useEffect } from 'react'
import { getPetDocumentSignedUrlAction } from '@/app/actions/conversations'

interface AttachmentRendererProps {
  path: string
}

export function AttachmentRenderer({ path }: AttachmentRendererProps) {
  const [url, setUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    if (!path) {
      setError(true)
      setLoading(false)
      return
    }

    if (path.startsWith('http://') || path.startsWith('https://')) {
      setUrl(path)
      setLoading(false)
      return
    }

    const cleanPath = path.replace(/^(pet-documents\/|\/)+/, '')
    getPetDocumentSignedUrlAction(cleanPath)
      .then((res) => {
        if (res.success && res.signedUrl) {
          setUrl(res.signedUrl)
          setError(false)
        } else {
          console.warn('[AttachmentRenderer] Storage access error:', res.error)
          setError(true)
        }
        setLoading(false)
      })
      .catch(() => {
        setError(true)
        setLoading(false)
      })
  }, [path])

  if (loading) {
    return <span style={{ fontSize: 11.5, color: 'var(--vp-muted)' }}>Cargando adjunto...</span>
  }

  if (error || !url) {
    return <span style={{ fontSize: 11.5, color: '#dc2626' }}>Error al cargar adjunto</span>
  }

  const lower = path.toLowerCase()
  const isImage = /\.(jpg|jpeg|png|gif|webp|svg)$/.test(lower)
  const isAudio = /\.(mp3|wav|ogg|m4a|aac)$/.test(lower)
  const isVideo = /\.(mp4|webm|ogv|mov)$/.test(lower)

  if (isImage) {
    return (
      <div style={{ marginTop: 6, maxWidth: '100%' }}>
        <a href={url} target="_blank" rel="noopener noreferrer">
          <img
            src={url}
            alt="Adjunto"
            style={{
              maxWidth: '100%',
              maxHeight: 200,
              borderRadius: 8,
              display: 'block',
              objectFit: 'contain',
            }}
          />
        </a>
      </div>
    )
  }

  if (isAudio) {
    return (
      <div style={{ marginTop: 6 }}>
        <audio src={url} controls style={{ width: '100%', maxWidth: 260 }} />
      </div>
    )
  }

  if (isVideo) {
    return (
      <div style={{ marginTop: 6, maxWidth: '100%' }}>
        <video src={url} controls style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8 }} />
      </div>
    )
  }

  const filename = path.split('/').pop() || 'documento'
  return (
    <div style={{ marginTop: 6 }}>
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 6,
          color: 'inherit',
          textDecoration: 'underline',
          fontSize: 12.5,
          fontWeight: 600,
        }}
      >
        Descargar {filename}
      </a>
    </div>
  )
}
