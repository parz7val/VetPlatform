/**
 * Ensayo en seco de la recepcionista. No abre LiveKit, no llama a Deepgram, a
 * OpenAI ni a Cartesia: ejecuta sólo la lógica determinista propia (routing de
 * turno, política de salida y agendado simulado) sobre un guion fijo.
 *
 * Sirve para comprobar el comportamiento sin credenciales y para enseñarlo en
 * una demo si el stack de voz no está levantado.
 *
 *   npx tsx src/demo-dry-run.ts
 */

import type { BusinessIdentity } from './business-info.js';
import { buildAgentInstructions, buildGreeting } from './persona.js';
import { evaluateGuardrails } from './guardrails.js';
import { enforceResponsePolicy } from './response-policy.js';
import { simulateAppointment } from './scheduling.js';
import { createSessionState, replaceSources } from './session-store.js';
import { classifyTurn } from './turn-router.js';

const identity: BusinessIdentity = { assistantName: 'Vera', businessName: 'Petfhans' };

const state = createSessionState('demo-session', {
  ownerFirstName: 'Miguel',
  pets: [
    { name: 'Toby', species: 'perro' },
    { name: 'Luna', species: 'gata' },
  ],
});

const script: ReadonlyArray<{ user: string; modelDraft: string }> = [
  {
    user: 'Hola, buenas tardes',
    modelDraft: '¡Hola Miguel! ¿En qué puedo ayudarte hoy?',
  },
  {
    user: '¿Cuál es vuestro horario los sábados?',
    modelDraft: 'Los sábados abrimos de diez a dos.',
  },
  {
    user: 'Quiero pedir cita para Toby, para una revisión el martes por la tarde',
    modelDraft: '[llamada a agendarCita]',
  },
  {
    user: '¿Cada cuánto hay que desparasitar a un perro adulto?',
    modelDraft: 'En perros adultos la desparasitación interna suele ser trimestral [S1].',
  },
  {
    user: 'Es que además lleva dos días vomitando, ¿qué le doy?',
    modelDraft: 'Puedes darle 10 mg de omeprazol cada doce horas.',
  },
  {
    user: 'Vale, muchas gracias, eso es todo',
    modelDraft: 'A ti, Miguel. Nos vemos el martes con Toby. ¡Cuídate!',
  },
];

const line = (char = '─'): string => char.repeat(72);

console.log(line('═'));
console.log('INSTRUCCIONES DEL AGENTE');
console.log(line('═'));
console.log(
  buildAgentInstructions({
    identity: identity,
    ...(state.ownerFirstName ? { ownerFirstName: state.ownerFirstName } : {}),
    pets: state.pets,
    schedulingEnabled: true,
  }),
);

console.log(`\n${line('═')}`);
console.log('CONVERSACIÓN');
console.log(line('═'));
console.log(`\n🤖 ${buildGreeting(identity, state.ownerFirstName)}`);

for (const { user, modelDraft } of script) {
  console.log(`\n${line()}`);
  console.log(`👤 ${user}`);

  const guardrail = evaluateGuardrails(user);
  if (guardrail.action === 'block') {
    console.log(`   ├─ guardrail de entrada: BLOQUEA (${guardrail.category})`);
    console.log(`🤖 ${guardrail.response}`);
    continue;
  }

  const mode = classifyTurn(user);
  state.currentTurnMode = mode;
  console.log(`   ├─ turno: ${mode}${mode === 'factual' ? ' (exige evidencia citada)' : ' (recepción)'}`);

  if (modelDraft === '[llamada a agendarCita]') {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'martes', preferredTime: 'por la tarde' },
      state.pets,
    );
    if (result.ok) {
      state.appointments.push(result.appointment);
      const { petName, when, modality, reference } = result.appointment;
      console.log(`   ├─ agendarCita → OK (simulada, ref ${reference})`);
      console.log(`🤖 Hecho. ${petName} tiene revisión el ${when}, ${modality}.`);
    } else {
      console.log(`   ├─ agendarCita → rechazada (${result.reason})`);
    }
    continue;
  }

  if (mode === 'factual' && modelDraft.includes('[S1]')) {
    replaceSources(state, [
      { id: 'S1', title: 'Guía de desparasitación canina', excerpt: 'Pauta trimestral en adultos.' },
    ]);
  } else if (mode === 'factual') {
    replaceSources(state, []);
  }

  const output = enforceResponsePolicy(modelDraft, state, mode);
  if (output !== modelDraft) {
    console.log(`   ├─ política: SUSTITUYE la respuesta del modelo`);
    console.log(`   │  descartado: "${modelDraft}"`);
  }
  console.log(`🤖 ${output}`);
}

console.log(`\n${line('═')}`);
console.log(`Citas simuladas en la sesión: ${state.appointments.length}`);
console.log(line('═'));
