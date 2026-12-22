'use client'

import React from 'react'

export type AIMessageContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

export interface AiChatMessage {
  role: 'user' | 'assistant'
  content: string | AIMessageContentPart[]
}

function parseInlineMarkdown(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = []
  let remaining = text
  let key = 0

  while (remaining) {
    const boldMatch = remaining.match(/^([\s\S]*?)\*\*(.+?)\*\*([\s\S]*)$/)
    if (boldMatch) {
      const [, before, boldText, after] = boldMatch
      if (before) parts.push(<span key={key++}>{before}</span>)
      parts.push(<strong key={key++} style={{ fontWeight: 700 }}>{boldText}</strong>)
      remaining = after
      continue
    }

    const italicMatch = remaining.match(/^([\s\S]*?)\*(.+?)\*([\s\S]*)$/)
    if (italicMatch) {
      const [, before, italicText, after] = italicMatch
      if (before) parts.push(<span key={key++}>{before}</span>)
      parts.push(<em key={key++}>{italicText}</em>)
      remaining = after
      continue
    }

    parts.push(<span key={key++}>{remaining}</span>)
    break
  }

  return parts
}

export function FormattedMarkdown({ text, isUser = false }: { text: string; isUser?: boolean }) {
  if (isUser) {
    return <span style={{ whiteSpace: 'pre-wrap' }}>{text}</span>
  }

  const normalized = text
    .replace(/(\S)\s+(\d+\.\s+\*\*)/g, '$1\n\n$2')
    .replace(/(\S)\s+(\d+\.\s+[A-Z])/g, '$1\n\n$2')

  const lines = normalized.split(/\n+/).map(l => l.trim()).filter(Boolean)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, lineHeight: 1.6 }}>
      {lines.map((line, index) => {
        const numMatch = line.match(/^(\d+)\.\s+(.*)$/)
        if (numMatch) {
          const [, num, content] = numMatch
          return (
            <div key={index} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <span style={{ fontWeight: 700, color: 'var(--vp-coral)', flexShrink: 0, minWidth: 18 }}>
                {num}.
              </span>
              <div style={{ flex: 1 }}>{parseInlineMarkdown(content)}</div>
            </div>
          )
        }

        const bulletMatch = line.match(/^[-*]\s+(.*)$/)
        if (bulletMatch) {
          const [, content] = bulletMatch
          return (
            <div key={index} style={{ display: 'flex', gap: 8, alignItems: 'flex-start', paddingLeft: 4 }}>
              <span style={{ color: 'var(--vp-coral)', fontWeight: 700, flexShrink: 0 }}>•</span>
              <div style={{ flex: 1 }}>{parseInlineMarkdown(content)}</div>
            </div>
          )
        }

        return (
          <p key={index} style={{ margin: 0 }}>
            {parseInlineMarkdown(line)}
          </p>
        )
      })}
    </div>
  )
}

export function extractPlainText(content: string | AIMessageContentPart[]): string {
  if (typeof content === 'string') return content
  return content
    .filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map(p => p.text)
    .join(' ')
}
