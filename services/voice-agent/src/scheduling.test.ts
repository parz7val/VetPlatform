import { describe, expect, it } from 'vitest';
import { simulateAppointment } from './scheduling.js';
import type { SessionPet } from './session-store.js';

const pets: SessionPet[] = [
  { name: 'Toby', species: 'perro' },
  { name: 'Luna', species: 'gato' },
];

describe('simulateAppointment', () => {
  it('agenda para una mascota del tutor', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'vacunación', preferredDay: 'martes' },
      pets,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.appointment.petName).toBe('Toby');
    expect(result.appointment.reason).toBe('vacunación');
    expect(result.appointment.when).toContain('martes');
    expect(result.appointment.reference).toMatch(/^PF-\d{6}$/);
  });

  it('rechaza una mascota que no es del tutor', () => {
    const result = simulateAppointment(
      { petName: 'Rex', reason: 'consulta general', preferredDay: 'lunes' },
      pets,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('unknown_pet');
    expect(result.knownPets).toEqual(['Toby', 'Luna']);
  });

  it('no agenda en domingo', () => {
    const result = simulateAppointment(
      { petName: 'Luna', reason: 'revisión', preferredDay: 'domingo' },
      pets,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('closed_day');
  });

  it('respeta una hora explícita', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'jueves', preferredTime: '17:15' },
      pets,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.appointment.when).toContain('17:15');
  });

  it('respeta la franja de tarde', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'jueves', preferredTime: 'por la tarde' },
      pets,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const hour = Number(result.appointment.when.slice(-5, -3));
    expect(hour).toBeGreaterThanOrEqual(15);
  });

  it('es determinista: la misma petición da la misma franja', () => {
    const input = { petName: 'Toby', reason: 'revisión', preferredDay: 'jueves' };
    const a = simulateAppointment(input, pets);
    const b = simulateAppointment(input, pets);
    expect(a).toEqual(b);
  });

  it('ignora mayúsculas y acentos al identificar la mascota', () => {
    const result = simulateAppointment(
      { petName: '  TOBY ', reason: 'revisión', preferredDay: 'lunes' },
      pets,
    );
    expect(result.ok).toBe(true);
  });

  it('marca siempre el resultado como simulado', () => {
    const ok = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'lunes' },
      pets,
    );
    const ko = simulateAppointment(
      { petName: 'Rex', reason: 'revisión', preferredDay: 'lunes' },
      pets,
    );
    expect(ok.simulated).toBe(true);
    expect(ko.simulated).toBe(true);
  });

  it('no ofrece franja de tarde el sábado: la clínica cierra a las 14:00', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'sábado', preferredTime: 'por la tarde' },
      pets,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe('no_slot');
  });

  it('rechaza una hora explícita fuera del horario del sábado', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'sábado', preferredTime: '18:00' },
      pets,
    );
    expect(result.ok).toBe(false);
  });

  it('el sábado por la mañana sí agenda, dentro del horario', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'sábado', preferredTime: 'por la mañana' },
      pets,
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(Number(result.appointment.when.slice(-5, -3))).toBeLessThan(14);
  });

  it('sin mascotas en la sesión no agenda nada', () => {
    const result = simulateAppointment(
      { petName: 'Toby', reason: 'revisión', preferredDay: 'lunes' },
      [],
    );
    expect(result.ok).toBe(false);
  });
});
