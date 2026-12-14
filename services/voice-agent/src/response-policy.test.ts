import { describe, expect, it } from 'vitest';
import {
  ABSTENTION_MESSAGE,
  DIAGNOSIS_MESSAGE,
  DOSE_MESSAGE,
} from './guardrails.js';
import { enforceResponsePolicy } from './response-policy.js';
import { createSessionState, replaceSources, type VoiceSessionState } from './session-store.js';

const withSources = (): VoiceSessionState => {
  const state = createSessionState('s1');
  replaceSources(state, [
    { id: 'S1', title: 'Guía canina', excerpt: 'contenido' },
  ]);
  return state;
};

describe('modo factual (comportamiento histórico, intacto)', () => {
  it('acepta una respuesta con cita válida', () => {
    const state = withSources();
    const out = enforceResponsePolicy('La desparasitación es trimestral [S1].', state, 'factual');
    expect(out).toBe('La desparasitación es trimestral [S1].');
  });

  it('aborta si no hay fuentes cargadas', () => {
    const state = createSessionState('s1');
    expect(enforceResponsePolicy('Algo sin fuentes [S1].', state, 'factual')).toBe(ABSTENTION_MESSAGE);
  });

  it('aborta si la cita no corresponde a una fuente conocida', () => {
    const state = withSources();
    expect(enforceResponsePolicy('Dato inventado [S9].', state, 'factual')).toBe(ABSTENTION_MESSAGE);
  });

  it('aborta si algún párrafo va sin cita', () => {
    const state = withSources();
    const out = enforceResponsePolicy('Primero esto [S1].\n\nY esto sin respaldo.', state, 'factual');
    expect(out).toBe(ABSTENTION_MESSAGE);
  });

  it('mantiene el modo factual por defecto cuando no se declara modo', () => {
    const state = createSessionState('s1');
    expect(enforceResponsePolicy('Hola, soy Vera.', state)).toBe(ABSTENTION_MESSAGE);
  });
});

describe('modo conversacional (recepción)', () => {
  it('permite un saludo sin fuentes ni citas', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy(
      'Hola Miguel, soy Vera. ¿En qué puedo ayudarte?',
      state,
      'conversational',
    );
    expect(out).toBe('Hola Miguel, soy Vera. ¿En qué puedo ayudarte?');
  });

  it('permite informar del horario', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy(
      'Abrimos de lunes a viernes, de nueve a dos y de cuatro a ocho.',
      state,
      'conversational',
    );
    expect(out).toContain('Abrimos');
  });

  it('permite confirmar una cita agendada', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy(
      'Perfecto, te la agendo para el martes a las diez y cuarto.',
      state,
      'conversational',
    );
    expect(out).toContain('martes');
  });

  it('elimina citas inventadas: en este modo no hay fuentes que las respalden', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy('Abrimos a las nueve [S1].', state, 'conversational');
    expect(out).toBe('Abrimos a las nueve.');
  });
});

describe('modo conversacional — no es una puerta trasera', () => {
  it('degrada a abstención si la respuesta se va a terreno clínico', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy(
      'Claro, y por cierto ese vómito suele ser una gastroenteritis leve.',
      state,
      'conversational',
    );
    expect(out).toBe(ABSTENTION_MESSAGE);
  });

  it('sigue bloqueando dosis', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy('Dale 10 mg cada ocho horas.', state, 'conversational');
    expect(out).toBe(DOSE_MESSAGE);
  });

  it('sigue bloqueando diagnóstico', () => {
    const state = createSessionState('s1');
    const out = enforceResponsePolicy(
      'Es definitivamente una otitis, no hace falta que vengas.',
      state,
      'conversational',
    );
    expect(out).toBe(DIAGNOSIS_MESSAGE);
  });

  it('aborta ante respuesta vacía', () => {
    const state = createSessionState('s1');
    expect(enforceResponsePolicy('   ', state, 'conversational')).toBe(ABSTENTION_MESSAGE);
  });
});
