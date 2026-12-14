/**
 * Identidad de la recepcionista e información del negocio.
 *
 * Todo lo de aquí es contenido NO clínico. Ningún dato habilita a dar consejo
 * veterinario: las respuestas clínicas siguen exigiendo evidencia citada
 * (ver response-policy.ts).
 */

import type { VoiceConfig } from './config.js';

export type BusinessIdentity = {
  readonly assistantName: string;
  readonly businessName: string;
};

export const identityFromConfig = (
  config: Pick<VoiceConfig, 'VOICE_ASSISTANT_NAME' | 'VOICE_BUSINESS_NAME'>,
): BusinessIdentity => ({
  assistantName: config.VOICE_ASSISTANT_NAME,
  businessName: config.VOICE_BUSINESS_NAME,
});

export type BusinessHours = {
  readonly days: string;
  readonly hours: string;
};

export const BUSINESS_HOURS: readonly BusinessHours[] = [
  { days: 'Lunes a viernes', hours: '09:00 a 14:00 y 16:00 a 20:00' },
  { days: 'Sábados', hours: '10:00 a 14:00' },
  { days: 'Domingos', hours: 'cerrado, solo urgencias' },
];

export const BUSINESS_SERVICES: readonly string[] = [
  'consulta general presencial y por videollamada',
  'vacunación y desparasitación',
  'analítica y diagnóstico por imagen',
  'cirugía programada',
  'control de crónicos y seguimiento post-operatorio',
  'urgencias en horario de clínica',
];

export const APPOINTMENT_REASONS: readonly string[] = [
  'consulta general',
  'vacunación',
  'revisión',
  'seguimiento',
  'urgencia',
];

export const APPOINTMENT_MODALITIES = ['presencial', 'videollamada'] as const;
export type AppointmentModality = (typeof APPOINTMENT_MODALITIES)[number];

export const formatHours = (): string =>
  BUSINESS_HOURS.map(({ days, hours }) => `${days}: ${hours}`).join('; ');

/**
 * Bloque de contexto de negocio para las instrucciones del agente. Es texto de
 * sistema, no una fuente RAG: no se cita.
 */
export const buildBusinessContext = (identity: BusinessIdentity): string =>
  [
    `Clínica: ${identity.businessName}.`,
    `Horarios: ${formatHours()}.`,
    `Servicios: ${BUSINESS_SERVICES.join(', ')}.`,
    `Motivos de cita disponibles: ${APPOINTMENT_REASONS.join(', ')}.`,
    `Modalidades de cita: ${APPOINTMENT_MODALITIES.join(' o ')}.`,
    'Las urgencias fuera de horario se derivan al servicio de urgencias veterinarias.',
  ].join(' ');
