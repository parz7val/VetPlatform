/**
 * Agendado SIMULADO de citas.
 *
 * ⚠️ ESTO NO AGENDA NADA REAL. No toca la base de datos, no consulta la
 * disponibilidad del veterinario y no persiste al terminar la sesión.
 *
 * Sólo se activa con VOICE_SCHEDULING_MODE=simulated; con el valor por defecto
 * (`off`) la herramienta ni siquiera llega al agente.
 */

import {
  APPOINTMENT_MODALITIES,
  APPOINTMENT_REASONS,
  type AppointmentModality,
} from './business-info.js';
import type { SessionPet, SimulatedAppointment } from './session-store.js';

const DEMO_SLOTS = [
  '09:30',
  '10:15',
  '11:00',
  '12:30',
  '16:30',
  '17:15',
  '18:00',
  '19:00',
] as const;

export type SimulateAppointmentInput = {
  petName: string;
  reason: string;
  modality?: string;
  preferredDay: string;
  preferredTime?: string;
};

export type SimulateAppointmentResult =
  | {
      ok: true;
      appointment: SimulatedAppointment;
      simulated: true;
    }
  | {
      ok: false;
      reason: 'unknown_pet' | 'closed_day' | 'no_slot';
      knownPets: string[];
      simulated: true;
    };

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Domingo: la clínica sólo atiende urgencias, no se agenda. */
const isClosedDay = (preferredDay: string): boolean =>
  /\bdomingo\b/.test(normalize(preferredDay));

/**
 * El sábado la clínica cierra a las 14:00, así que su franja de tarde no
 * existe. Sin esta comprobación la asistente confirmaba las 18:00 justo
 * después de recitar el horario que lo desmiente.
 */
const isSaturday = (preferredDay: string): boolean =>
  /\bsabado\b/.test(normalize(preferredDay));

const SATURDAY_CLOSING_HOUR = 14;

const resolveModality = (modality?: string): AppointmentModality => {
  const normalized = normalize(modality ?? '');
  const match = APPOINTMENT_MODALITIES.find((option) => normalized.includes(option));
  return match ?? 'presencial';
};

const resolveReason = (reason: string): string => {
  const normalized = normalize(reason);
  const match = APPOINTMENT_REASONS.find((option) => normalized.includes(normalize(option)));
  return match ?? reason.trim().slice(0, 60);
};

/**
 * Elige una franja estable a partir del texto pedido. Determinista a
 * propósito: la misma petición produce siempre la misma hora, para que una
 * demo se pueda repetir sin sorpresas.
 */
const resolveSlot = (
  preferredTime: string | undefined,
  seed: string,
  maxHour: number,
): string | null => {
  const withinHours = (slot: string): boolean => Number(slot.slice(0, 2)) < maxHour;
  const openSlots = DEMO_SLOTS.filter(withinHours);
  if (openSlots.length === 0) return null;

  const explicit = (preferredTime ?? '').match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  if (explicit?.[1] && explicit[2]) {
    const asked = `${explicit[1].padStart(2, '0')}:${explicit[2]}`;
    return withinHours(asked) ? asked : null;
  }

  // Los anchors deben envolver TODA la alternancia: sin el grupo,
  // `\bmanana|matinal|temprano\b` parsea como `\bmanana` o `matinal` (sin
  // anclar, casaría dentro de otra palabra) o `temprano\b`.
  const wantsMorning = /\b(manana|matinal|temprano)\b/.test(normalize(preferredTime ?? ''));
  const wantsAfternoon = /\btarde\b/.test(normalize(preferredTime ?? ''));

  const pool = wantsMorning
    ? openSlots.filter((slot) => Number(slot.slice(0, 2)) < 15)
    : wantsAfternoon
      ? openSlots.filter((slot) => Number(slot.slice(0, 2)) >= 15)
      : openSlots;

  if (pool.length === 0) return null;

  let hash = 0;
  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) % 100_000;
  return pool[hash % pool.length] ?? null;
};

const buildReference = (seed: string): string => {
  let hash = 7;
  for (const char of seed) hash = (hash * 33 + char.charCodeAt(0)) % 1_000_000;
  return `PF-${hash.toString().padStart(6, '0')}`;
};

/**
 * Simula la creación de una cita. Valida que la mascota pertenezca al tutor
 * (el agente no puede agendar para un animal que no está en la sesión) y que
 * el día pedido sea laborable.
 */
export const simulateAppointment = (
  input: SimulateAppointmentInput,
  pets: readonly SessionPet[],
): SimulateAppointmentResult => {
  const knownPets = pets.map((pet) => pet.name);
  const requested = normalize(input.petName);

  const matchedPet = pets.find((pet) => normalize(pet.name) === requested);

  if (!matchedPet) {
    return { ok: false, reason: 'unknown_pet', knownPets, simulated: true };
  }

  if (isClosedDay(input.preferredDay)) {
    return { ok: false, reason: 'closed_day', knownPets, simulated: true };
  }

  const seed = `${matchedPet.name}|${input.preferredDay}|${input.reason}`;
  const maxHour = isSaturday(input.preferredDay) ? SATURDAY_CLOSING_HOUR : 24;
  const slot = resolveSlot(input.preferredTime, seed, maxHour);

  if (!slot) {
    return { ok: false, reason: 'no_slot', knownPets, simulated: true };
  }

  const appointment: SimulatedAppointment = {
    petName: matchedPet.name,
    reason: resolveReason(input.reason),
    modality: resolveModality(input.modality),
    when: `${input.preferredDay.trim().slice(0, 40)} a las ${slot}`,
    reference: buildReference(seed),
  };

  return { ok: true, appointment, simulated: true };
};
