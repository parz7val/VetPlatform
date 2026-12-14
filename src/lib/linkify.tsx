import type { CSSProperties, ReactNode } from 'react'

const URL_RE = /\bhttps?:\/\/[^\s<>"']+/g

const PAIRS: ReadonlyArray<readonly [open: string, close: string]> = [
  ['(', ')'],
  ['[', ']'],
  ['{', '}'],
] as const

const SENTENCE_TRAIL_RE = /[.,;:!?]+$/

/** Splits a candidate URL into the canonical link and the trailing chunk
 *  that's actually punctuation, not part of the URL.
 *
 *  Handles two distinct cases:
 *    1. Sentence-ending punctuation (`.,;:!?`) — always trimmed.
 *    2. Closing bracket-like chars (`)`, `]`, `}`) — only trimmed when
 *       the URL itself does not contain a matching opener, so balanced
 *       URLs like `https://en.wikipedia.org/wiki/X_(programming_language)`
 *       keep the trailing `)`.
 */
function splitTrailingPunct(url: string): { url: string; trailing: string } {
  let u = url
  let trailing = ''

  for (;;) {
    const before = u

    const sentMatch = SENTENCE_TRAIL_RE.exec(u)
    if (sentMatch) {
      trailing = sentMatch[0] + trailing
      u = u.slice(0, -sentMatch[0].length)
    }

    for (const [open, close] of PAIRS) {
      while (u.endsWith(close)) {
        // Count unmatched opens vs closes inside the candidate URL.
        let opens = 0
        let closes = 0
        for (const ch of u) {
          if (ch === open)  opens++
          if (ch === close) closes++
        }
        if (closes > opens) {
          trailing = close + trailing
          u = u.slice(0, -1)
        } else {
          break
        }
      }
    }

    if (u === before) break
  }

  return { url: u, trailing }
}

export function linkify(text: string, linkStyle?: CSSProperties): ReactNode[] {
  const parts: ReactNode[] = []
  let lastIndex = 0
  let key = 0

  for (const match of text.matchAll(URL_RE)) {
    const start = match.index ?? 0
    const { url, trailing } = splitTrailingPunct(match[0])

    if (start > lastIndex) parts.push(text.slice(lastIndex, start))
    parts.push(
      <a
        key={`l${key++}`}
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        style={{
          color: 'inherit',
          textDecoration: 'underline',
          textUnderlineOffset: 2,
          wordBreak: 'break-all',
          ...linkStyle,
        }}
      >
        {url}
      </a>
    )
    if (trailing) parts.push(trailing)
    lastIndex = start + match[0].length
  }

  if (lastIndex < text.length) parts.push(text.slice(lastIndex))
  return parts
}
