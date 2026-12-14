'use client'

import React from 'react'
import { avatarGradient } from '@/lib/avatar'

interface MessengerAvatarProps {
  name: string
  avatarUrl: string | null
  size?: number
  online?: boolean
}

export function MessengerAvatar({
  name,
  avatarUrl,
  size = 36,
  online = false,
}: MessengerAvatarProps) {
  const ini = name
    .trim()
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase()

  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={name}
          style={{
            width: size,
            height: size,
            borderRadius: '50%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <div
          style={{
            width: size,
            height: size,
            borderRadius: '50%',
            background: avatarGradient(name),
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#fff',
            fontWeight: 700,
            fontSize: size * 0.36,
            userSelect: 'none',
          }}
        >
          {ini}
        </div>
      )}
      {online && (
        <span
          style={{
            position: 'absolute',
            bottom: 1,
            right: 1,
            width: size * 0.28,
            height: size * 0.28,
            borderRadius: '50%',
            background: '#22c55e',
            border: '2px solid #fff',
          }}
        />
      )}
    </div>
  )
}
