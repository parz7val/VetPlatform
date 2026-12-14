'use client'
import React, { useState } from 'react'

export interface AvatarProps {
  url?: string | null
  name?: string
  size?: number
  type?: 'user' | 'pet'
  className?: string
  style?: React.CSSProperties
}

export default function Avatar({
  url,
  name = '',
  size = 40,
  type = 'user',
  className = '',
  style,
}: AvatarProps) {
  const [imgError, setImgError] = useState(false)
  const isPet = type === 'pet'
  
  // Clean fallback label
  const initial = isPet ? '🐾' : (name ? name.charAt(0).toUpperCase() : '?')
  
  const baseStyle: React.CSSProperties = {
    width: size,
    height: size,
    minWidth: size,
    minHeight: size,
    borderRadius: size / 2,
    flexShrink: 0,
    ...style
  }

  if (url && !imgError) {
    return (
      <img
        src={url}
        alt={name || type}
        className={className}
        style={{ ...baseStyle, objectFit: 'cover' }}
        onError={() => setImgError(true)}
      />
    )
  }

  // Fallback rendering
  return (
    <div
      className={className}
      style={{
        ...baseStyle,
        background: 'var(--vp-bg-alt)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--vp-muted)',
        fontSize: isPet ? size * 0.45 : size * 0.4,
        fontWeight: 700,
      }}
    >
      {initial}
    </div>
  )
}
