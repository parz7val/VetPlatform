import React from 'react'
import { initials } from '../types'

export interface TeamAvatarProps {
  name: string
  avatarUrl: string | null
  size?: number
  className?: string
}

export function TeamAvatar({
  name,
  avatarUrl,
  size = 44,
  className = '',
}: TeamAvatarProps) {
  const ini = initials(name)
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: size * 0.28,
          objectFit: 'cover',
          border: '1.5px solid var(--vp-border)',
          flexShrink: 0,
        }}
      />
    )
  }
  return (
    <div
      className={className}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.28,
        flexShrink: 0,
        background: 'var(--vp-coral-soft)',
        color: 'var(--vp-coral)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: size * 0.36,
        userSelect: 'none',
        border: '1.5px solid color-mix(in srgb, var(--vp-coral) 20%, transparent)',
      }}
    >
      {ini}
    </div>
  )
}
