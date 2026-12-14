const AVATAR_GRADIENT_PALETTE: ReadonlyArray<readonly [string, string]> = [
  ['#6366f1', '#818cf8'],
  ['#0ea5e9', '#38bdf8'],
  ['#14b8a6', '#5eead4'],
  ['#f97316', '#fb923c'],
  ['#a855f7', '#c084fc'],
  ['#10b981', '#34d399'],
] as const

const cache = new Map<string, string>()

/** Deterministic linear-gradient from a seed string (e.g. contact name).
 *  Stable across renders / SSR — same input always produces same gradient. */
export function avatarGradient(seed: string): string {
  const cached = cache.get(seed)
  if (cached) return cached

  let hash = 0
  for (let i = 0; i < seed.length; i++) hash = (hash * 31 + seed.charCodeAt(i)) | 0
  const [a, b] = AVATAR_GRADIENT_PALETTE[Math.abs(hash) % AVATAR_GRADIENT_PALETTE.length]
  const gradient = `linear-gradient(135deg, ${a}, ${b})`

  cache.set(seed, gradient)
  return gradient
}
