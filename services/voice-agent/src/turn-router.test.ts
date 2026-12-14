import { describe, expect, it } from 'vitest';
import { classifyTurn, hasClinicalContent } from './turn-router.js';

describe('classifyTurn — recepción', () => {
  it.each([
    'hola',
    'buenos días',
    'hola, ¿qué tal?',
    '¿quién eres?',
    '¿en qué me puedes ayudar?',
    '¿cuál es vuestro horario?',
    '¿a qué hora abrís los sábados?',
    '¿dónde estáis?',
    '¿cuánto cuesta una consulta?',
    'quiero pedir cita',
    'necesito agendar un turno',
    '¿qué mascotas tengo registradas?',
    'gracias, eso es todo',
    'adiós',
  ])('clasifica como conversacional: %s', (input) => {
    expect(classifyTurn(input)).toBe('conversational');
  });
});

describe('classifyTurn — consulta clínica', () => {
  it.each([
    '¿cada cuánto hay que desparasitar a un cachorro?',
    'mi perro lleva dos días vomitando',
    '¿qué pienso es mejor para un gato senior?',
    '¿es normal que beba tanta agua?',
    '¿puedo darle ibuprofeno?',
    'tiene una herida en la pata',
    '¿cuándo toca la vacuna de la rabia?',
  ])('clasifica como factual: %s', (input) => {
    expect(classifyTurn(input)).toBe('factual');
  });

  it('devuelve factual ante entrada vacía', () => {
    expect(classifyTurn('')).toBe('factual');
    expect(classifyTurn('   ')).toBe('factual');
  });

  it('devuelve factual ante entrada desconocida (fail-safe)', () => {
    expect(classifyTurn('asdfghjkl qwerty')).toBe('factual');
  });
});

describe('classifyTurn — el veto clínico gana al patrón conversacional', () => {
  it.each([
    // El caso peligroso: empieza como saludo, sigue como consulta médica.
    'hola, mi perro lleva dos días vomitando',
    'buenos días, quería pedir cita porque cojea de la pata trasera',
    'gracias, y una última cosa: ¿le puedo dar paracetamol?',
    '¿cuál es vuestro horario? es que tiene diarrea desde ayer',
    'quiero agendar una revisión porque tiene un bulto en el cuello',
  ])('no se relaja con: %s', (input) => {
    expect(classifyTurn(input)).toBe('factual');
  });
});

describe('agenda: pedir cita por un motivo del catálogo es recepción', () => {
  it.each([
    'quiero cita para vacunar a Toby',
    'necesito agendar la vacunación de Luna',
    'quiero pedir hora para desparasitar al perro',
    'me das cita para una revisión',
    'quiero reservar para la castración de Luna',
    'necesito cita para una analítica',
  ])('clasifica como conversacional: %s', (input) => {
    expect(classifyTurn(input)).toBe('conversational');
  });

  it.each([
    // El motivo NO es del catálogo: sigue siendo consulta clínica.
    'quiero cita porque lleva dos días vomitando',
    'necesito hora urgente, tiene un bulto en el cuello',
    'quiero agendar, le duele mucho la pata',
  ])('sigue siendo factual: %s', (input) => {
    expect(classifyTurn(input)).toBe('factual');
  });
});

describe('patologías por nombre, sin raíz de síntoma', () => {
  it.each([
    'El moquillo se previene con la polivalente',
    'Eso suele ser una otitis externa',
    'Puede tener displasia de cadera',
    'La leishmania es endémica aquí',
    'Parece una gastroenteritis leve',
  ])('detecta contenido clínico en: %s', (text) => {
    expect(hasClinicalContent(text, { allowAppointmentReasons: true })).toBe(true);
  });
});

describe('hasClinicalContent', () => {
  it('detecta contenido clínico en la salida del modelo', () => {
    expect(hasClinicalContent('Puede tener una infección de oído')).toBe(true);
    expect(hasClinicalContent('Te recomiendo cambiar el tratamiento')).toBe(true);
  });

  it('no marca texto de recepción', () => {
    expect(hasClinicalContent('Abrimos de nueve a dos y de cuatro a ocho')).toBe(false);
    expect(hasClinicalContent('Perfecto, te la agendo para el martes')).toBe(false);
  });

  it('permite confirmar una cita cuyo motivo es del catálogo', () => {
    const confirmation = 'Toby tiene vacunación el martes a las diez y cuarto';
    expect(hasClinicalContent(confirmation)).toBe(true);
    expect(hasClinicalContent(confirmation, { allowAppointmentReasons: true })).toBe(false);
  });

  it('la excepción de agenda no tapa contenido clínico real', () => {
    const advice = 'Para la vacunación, dale antes un antiinflamatorio';
    expect(hasClinicalContent(advice, { allowAppointmentReasons: true })).toBe(true);
  });
});
