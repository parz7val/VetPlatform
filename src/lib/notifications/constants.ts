/** Polling cadence for the owner-side appointment-confirmation toast. */
export const APPOINTMENT_CONFIRMATION_POLL_MS = 20_000

/** Backoff cap when the confirmation endpoint is failing. */
export const APPOINTMENT_CONFIRMATION_MAX_BACKOFF_MS = 5 * 60_000

/** Window the confirmation endpoint scans for newly-confirmed appointments. */
export const APPOINTMENT_CONFIRMATION_WINDOW_MS = 48 * 60 * 60 * 1000

/** Cap on how many "seen" notification ids we persist per browser. */
export const SEEN_NOTIFICATION_RETENTION = 50

/**
 * Canonical notification type keys.
 * Use these constants everywhere instead of raw string literals
 * to prevent typos and ease future refactors.
 */
export const NOTIFICATION_TYPES = {
  // ── Appointments ─────────────────────────────────────────────────────────
  APPOINTMENT_REQUEST:    'appointment_request',     // Tutor solicita cita → Vet
  APPOINTMENT_CONFIRMED:  'appointment_confirmed',   // Vet confirma cita → Tutor
  APPOINTMENT_REJECTED:   'appointment_rejected',    // Vet rechaza solicitud pendiente → Tutor
  APPOINTMENT_CANCELLED:  'appointment_cancelled',   // Cualquiera cancela cita confirmada → otra parte
  CONSULTATION_COMPLETED: 'consultation_completed',  // Vet cierra consulta → Tutor

  // ── Medical Records & Prescriptions ──────────────────────────────────────
  RECORD_PUBLISHED:    'record_published',    // Vet publica informe → Tutor
  PRESCRIPTION_READY:  'prescription_ready',  // Informe publicado con medicamentos → Tutor

  // ── Messages & Files ─────────────────────────────────────────────────────
  NEW_MESSAGE: 'new_message',  // Mensaje en conversación → otra parte
  NEW_FILE:    'new_file',     // Vet sube documento a mascota → Tutor

  // ── Video Calls ───────────────────────────────────────────────────────────
  VIDEO_CALL_RINGING:  'video_call_ringing',   // Alguien llama → otra parte
  VIDEO_CALL_ACCEPTED: 'video_call_accepted',  // Se aceptó la llamada → Tutor
  VIDEO_CALL_REJECTED: 'video_call_rejected',  // Se rechazó la llamada → Tutor
  VIDEO_CALL_ENDED:    'video_call_ended',     // Llamada finalizada → ambos
  VIDEO_CALL_WAITING:  'video_call_waiting',   // Alguien entró a la sala → otra parte

  // ── Vaccines ─────────────────────────────────────────────────────────────
  VACCINE_RECORDED: 'vaccine_recorded',  // Vet registra vacuna → Tutor
  VACCINE_REMINDER: 'vaccine_reminder',  // CRON: vacuna próxima/vencida → Tutor

  // ── Emergency & AI ───────────────────────────────────────────────────────
  IMMEDIATE_ALERT:    'immediate_alert',     // Tutor dispara emergencia → Vets cercanos
  IMMEDIATE_ACCEPTED: 'immediate_accepted',  // Vet acepta emergencia → Tutor
  AI_TIPS_GENERATED:    'ai_tips_generated',    // IA generó consejos → Tutor (self)
  AI_RECIPES_GENERATED: 'ai_recipes_generated', // IA generó recetas → Tutor (self)
} as const

export type NotificationType = typeof NOTIFICATION_TYPES[keyof typeof NOTIFICATION_TYPES]
