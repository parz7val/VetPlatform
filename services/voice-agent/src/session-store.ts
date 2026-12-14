import type { AppointmentModality } from './business-info.js';
import type { TurnMode } from './turn-router.js';

export type KnowledgeSource = {
  id: string;
  title: string;
  url?: string;
  excerpt: string;
};

export type SessionTurn = {
  role: 'user' | 'assistant';
  category: 'normal' | 'emergency' | 'diagnosis' | 'dose' | 'injection' | 'abstention';
  createdAt: number;
};

/**
 * Mascota del tutor, en su versión mínima para conversación.
 *
 * Sólo nombre y especie: lo justo para que la asistente sepa a cuál se
 * refiere el tutor. Sin IDs, sin historial clínico, sin fechas.
 */
export type SessionPet = {
  name: string;
  species: string;
};

export type SimulatedAppointment = {
  petName: string;
  reason: string;
  modality: AppointmentModality;
  when: string;
  reference: string;
};

export type VoiceSessionState = {
  sessionId: string;
  sources: Map<string, KnowledgeSource>;
  turns: SessionTurn[];
  ended: boolean;
  ownerFirstName?: string;
  pets: SessionPet[];
  currentTurnMode: TurnMode;
  appointments: SimulatedAppointment[];
};

const MAX_TURNS = 20;

export type CreateSessionStateInput = {
  ownerFirstName?: string;
  pets?: SessionPet[];
};

export const createSessionState = (
  sessionId: string,
  { ownerFirstName, pets = [] }: CreateSessionStateInput = {},
): VoiceSessionState => ({
  sessionId,
  sources: new Map(),
  turns: [],
  ended: false,
  ...(ownerFirstName ? { ownerFirstName } : {}),
  pets,
  currentTurnMode: 'factual',
  appointments: [],
});

export const addTurn = (
  state: VoiceSessionState,
  turn: Omit<SessionTurn, 'createdAt'>,
): void => {
  state.turns.push({ ...turn, createdAt: Date.now() });

  if (state.turns.length > MAX_TURNS) {
    state.turns.splice(0, state.turns.length - MAX_TURNS);
  }
};

export const replaceSources = (
  state: VoiceSessionState,
  sources: KnowledgeSource[],
): void => {
  state.sources.clear();

  for (const source of sources) {
    state.sources.set(source.id, source);
  }
};

export const clearSessionState = (state: VoiceSessionState): void => {
  state.sources.clear();
  state.turns.length = 0;
  state.pets.length = 0;
  state.appointments.length = 0;
  state.ended = true;
};
