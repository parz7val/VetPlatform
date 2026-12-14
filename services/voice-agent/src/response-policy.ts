import {
  ABSTENTION_MESSAGE,
  DIAGNOSIS_MESSAGE,
  DOSE_MESSAGE,
  INJECTION_MESSAGE,
  evaluateGuardrails,
} from './guardrails.js';
import type { VoiceSessionState } from './session-store.js';
import { hasClinicalContent, type TurnMode } from './turn-router.js';

const citationPattern = /\[S(\d+)\]/g;

const hasCitationInEveryParagraph = (text: string): boolean =>
  text
    .split(/\n+/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .every((paragraph) => /\[S\d+\]/.test(paragraph));

/**
 * Guardrails de salida comunes a los dos modos. Se aplican SIEMPRE: ningún
 * modo permite que salga una dosis, un diagnóstico o una fuga de prompt.
 */
const blockedBySharedGuardrails = (candidate: string): string | null => {
  const outputGuardrail = evaluateGuardrails(candidate);
  if (outputGuardrail.action !== 'block') return null;
  if (outputGuardrail.category === 'dose') return DOSE_MESSAGE;
  if (outputGuardrail.category === 'diagnosis') return DIAGNOSIS_MESSAGE;
  if (outputGuardrail.category === 'injection') return INJECTION_MESSAGE;
  return null;
};

/**
 * Política del turno conversacional (recepción: saludo, horarios, agenda).
 *
 * No exige fuentes ni citas — no hay afirmación veterinaria que respaldar.
 * A cambio impone tres cosas:
 *  1. Los guardrails de salida completos, igual que el modo factual.
 *  2. Un segundo veto: si la respuesta se fue a terreno clínico pese a que la
 *     pregunta era de recepción, se degrada a abstención. Estrecha —no cierra
 *     del todo— la vía "pregunto por el horario y aprovecho para dar consejo
 *     médico": al ser una lista de patrones, una afirmación veterinaria con
 *     vocabulario que no esté en ella puede colarse. Es una red de seguridad
 *     sobre las instrucciones del prompt, no una prueba de imposibilidad.
 *  3. Las citas se eliminan: en este modo no hay fuentes que las respalden,
 *     así que una [S1] aquí sólo puede ser inventada.
 */
const enforceConversationalPolicy = (candidate: string): string => {
  const blocked = blockedBySharedGuardrails(candidate);
  if (blocked) return blocked;

  // Los motivos del catálogo de citas se permiten: confirmar "Toby tiene
  // vacunación el martes" es logística, no consejo clínico.
  if (hasClinicalContent(candidate, { allowAppointmentReasons: true })) {
    return ABSTENTION_MESSAGE;
  }

  const withoutCitations = candidate
    .replace(citationPattern, '')
    // El hueco que deja la cita no debe quedar pegado a la puntuación: esto
    // se lee en voz alta y " ." altera la prosodia del TTS.
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();

  return withoutCitations.length > 0 ? withoutCitations : ABSTENTION_MESSAGE;
};

/**
 * Política del turno factual (consulta veterinaria). Sin cambios respecto al
 * comportamiento histórico: sin fuentes o sin citas válidas → abstención.
 */
const enforceFactualPolicy = (
  candidate: string,
  state: VoiceSessionState,
): string => {
  if (state.sources.size === 0) return ABSTENTION_MESSAGE;

  const blocked = blockedBySharedGuardrails(candidate);
  if (blocked) return blocked;

  const citedIds = Array.from(candidate.matchAll(citationPattern), (match) => `S${match[1]}`);
  const hasOnlyKnownCitations =
    citedIds.length > 0 && citedIds.every((sourceId) => state.sources.has(sourceId));

  if (!hasOnlyKnownCitations || !hasCitationInEveryParagraph(candidate)) {
    return ABSTENTION_MESSAGE;
  }

  return candidate;
};

/**
 * Aplica la política que corresponde al modo del turno.
 *
 * `mode` por defecto es 'factual': cualquier llamada que no declare modo
 * conserva el comportamiento estricto original.
 */
export const enforceResponsePolicy = (
  candidate: string,
  state: VoiceSessionState,
  mode: TurnMode = 'factual',
): string => {
  const normalizedCandidate = candidate.trim().slice(0, 2_000);

  if (!normalizedCandidate) return ABSTENTION_MESSAGE;

  return mode === 'conversational'
    ? enforceConversationalPolicy(normalizedCandidate)
    : enforceFactualPolicy(normalizedCandidate, state);
};
