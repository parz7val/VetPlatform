// Pure helper for the consultation workspace's session-vs-call decoupling.
// See architecture/consultation-end-flow: the workspace "session" now
// outlives the video call. "Finalizar consulta" moves the session into
// wrap-up (call closed, vet still in the workspace); "Guardar y finalizar"
// leaves the workspace entirely and never needs this phase.

export type SessionPhase = 'in-call' | 'wrap-up'

export interface PhaseControls {
  /** Whether the STT engine (mic capture) should be enabled. */
  sttEnabled: boolean
  /** Whether the live video area should render instead of the "call ended" placeholder. */
  showVideo: boolean
  /** Whether the "Finalizar consulta" button should be shown — the call is still open. */
  showFinalizarConsulta: boolean
}

/**
 * Derives which workspace controls are available for a given session phase
 * and call state. In "wrap-up" video and "Finalizar consulta" are off
 * regardless of `callIsOpen` — once the vet ends the call, they never come
 * back automatically (no redial requirement; reopening the page starts
 * fresh). STT is the one exception: the vet can explicitly re-enable
 * dictation post-call (`wrapUpDictationOn`) to keep narrating notes into the
 * same transcript — see architecture/consultation-end-flow.
 */
export function getPhaseControls(
  phase: SessionPhase,
  callIsOpen: boolean,
  wrapUpDictationOn: boolean = false
): PhaseControls {
  if (phase === 'wrap-up') {
    return { sttEnabled: wrapUpDictationOn, showVideo: false, showFinalizarConsulta: false }
  }
  return { sttEnabled: callIsOpen, showVideo: callIsOpen, showFinalizarConsulta: callIsOpen }
}
