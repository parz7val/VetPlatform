import { notFound } from 'next/navigation'
import { resolveVoiceOwner } from '@/lib/voice/auth'
import { VoiceAgentsUiPreviewClient } from './VoiceAgentsUiPreviewClient'

export const metadata = {
  title: 'Vista previa interna — LiveKit Agents UI',
  robots: { index: false, follow: false },
}

/**
 * Dev-only, isolated comparison surface for LiveKit's official prebuilt
 * "Agents UI" React components (`@agents-ui` shadcn registry).
 *
 * This is explicitly NOT the production voice assistant experience — it
 * exists purely to visually compare LiveKit's official components against
 * the existing hand-built widget in `src/components/owner/voice/`. It is
 * intentionally unreachable except by typing the URL directly: it must
 * never be linked from any navigation, menu, or sidebar.
 *
 * Access gate: reuses `resolveVoiceOwner()` (feature flag → session → role,
 * fail-closed on any unexpected error). Any denial renders a genuine 404 via
 * `notFound()` — no redirect, no error page that would reveal the route
 * exists.
 */
export default async function VoiceAgentsUiPreviewPage() {
  const auth = await resolveVoiceOwner()

  if (!auth.ok) {
    notFound()
  }

  return <VoiceAgentsUiPreviewClient />
}
