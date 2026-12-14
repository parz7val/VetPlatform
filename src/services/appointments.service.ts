/**
 * Appointments Business Logic Service (Facade)
 *
 * Patrón Controller-Service & Facade Pattern:
 * Toda la lógica de negocio se encuentra modularizada en subdominios dentro de `src/services/appointments/`:
 *  - validation.ts: Esquemas Zod de entrada y tipos.
 *  - auth.ts: Autenticación de tutores y perfiles.
 *  - overlaps.service.ts: Detección matemática de solapamientos y turnos.
 *  - creation.service.ts: Creación atómica, locks distribuidos Redis y outbox.
 *  - cancellation.service.ts: Cancelación, penalizaciones, reembolsos y cierre RPC.
 *  - reschedule.service.ts: Reprogramaciones directas y propuestas entre tutor y veterinario.
 *
 * Este archivo actúa como un Facade 100% retrocompatible para evitar breaking changes en consumidores existentes.
 */

export * from './appointments/validation'
export * from './appointments/auth'
export * from './appointments/overlaps.service'
export * from './appointments/creation.service'
export * from './appointments/cancellation.service'
export * from './appointments/reschedule.service'
