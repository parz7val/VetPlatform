import { describe, it, expect } from 'vitest'
import { formatDbError } from '../db-error'

describe('formatDbError — PostgreSQL / PostgREST Error Sanitizer', () => {
  it('maps code 23505 (unique_violation) to user-friendly message', () => {
    const error = { code: '23505', message: 'duplicate key value violates unique constraint "users_email_key"' }
    expect(formatDbError(error)).toBe('El registro ya existe o contiene un valor duplicado.')
  })

  it('maps code 23503 (foreign_key_violation) to user-friendly message', () => {
    const error = { code: '23503', message: 'violates foreign key constraint' }
    expect(formatDbError(error)).toBe('No se puede completar la operación debido a registros dependientes o una referencia inválida.')
  })

  it('maps code 23502 (not_null_violation) to user-friendly message', () => {
    const error = { code: '23502', message: 'null value in column "name" violates not-null constraint' }
    expect(formatDbError(error)).toBe('Uno o más campos obligatorios no fueron proporcionados.')
  })

  it('maps code 22P02 (invalid_text_representation) to user-friendly message', () => {
    const error = { code: '22P02', message: 'invalid input syntax for type uuid: "abc"' }
    expect(formatDbError(error)).toBe('El formato de uno de los identificadores o parámetros es inválido.')
  })

  it('maps code 42501 (insufficient_privilege) to user-friendly message', () => {
    const error = { code: '42501', message: 'permission denied for table appointments' }
    expect(formatDbError(error)).toBe('No tienes los permisos necesarios para realizar esta operación.')
  })

  it('maps code PGRST116 (PostgREST not found / 0 rows) to user-friendly message', () => {
    const error = { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' }
    expect(formatDbError(error)).toBe('El recurso solicitado no fue encontrado o no tienes permisos para acceder a él.')
  })

  it('sanitizes raw Error strings containing table or constraint names', () => {
    const error = new Error('insert into "appointments" violates foreign key constraint "fk_owner"')
    expect(formatDbError(error)).toBe('Ha ocurrido un error al procesar la solicitud en la base de datos')
  })

  it('uses provided fallback message when error is null/undefined or unknown tech string', () => {
    expect(formatDbError(null, 'Error personalizado')).toBe('Error personalizado')
    expect(formatDbError(undefined, 'Error personalizado')).toBe('Error personalizado')
    expect(formatDbError(new Error('relation "secret_table" does not exist'), 'Fallo general')).toBe('Fallo general')
  })

  it('preserves clean non-technical error messages', () => {
    const error = new Error('La cita ya fue cancelada previamente')
    expect(formatDbError(error)).toBe('La cita ya fue cancelada previamente')
  })
})
