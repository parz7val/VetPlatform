/**
 * Database Error Sanitizer and Mapper (PostgreSQL & PostgREST)
 *
 * Sanitiza y mapea errores de base de datos a mensajes legibles y seguros para el usuario final,
 * previniendo Information Exposure (CWE-209) al ocultar nombres de tablas, constraints y datos internos.
 */

export interface DatabaseErrorLike {
  code?: string
  message?: string
  details?: string
  hint?: string
}

/**
 * Mapea códigos de error de PostgreSQL y PostgREST a descripciones legibles en español,
 * ocultando nombres de constraints y estructuras de esquemas internas.
 */
export function formatDbError(
  error: unknown,
  fallbackMessage = 'Ha ocurrido un error al procesar la solicitud en la base de datos'
): string {
  if (!error) return fallbackMessage

  if (typeof error === 'string') {
    return sanitizeTechnicalPhrases(error, fallbackMessage)
  }

  const err = error as DatabaseErrorLike

  // Mapeo estándar de códigos PostgreSQL / PostgREST
  if (err.code) {
    switch (err.code) {
      case '23505': // unique_violation
        return 'El registro ya existe o contiene un valor duplicado.'
      case '23503': // foreign_key_violation
        return 'No se puede completar la operación debido a registros dependientes o una referencia inválida.'
      case '23502': // not_null_violation
        return 'Uno o más campos obligatorios no fueron proporcionados.'
      case '22P02': // invalid_text_representation (ej. UUID malformado)
        return 'El formato de uno de los identificadores o parámetros es inválido.'
      case '42501': // insufficient_privilege
        return 'No tienes los permisos necesarios para realizar esta operación.'
      case 'PGRST116': // PostgREST: JSON object requested, multiple (or no) rows returned
        return 'El recurso solicitado no fue encontrado o no tienes permisos para acceder a él.'
      case '23514': // check_violation
        return 'Los datos ingresados no cumplen con las reglas de validación del sistema.'
      case '40001': // serialization_failure
      case '40P01': // deadlock_detected
        return 'Conflicto de concurrencia en la base de datos. Por favor, inténtelo de nuevo.'
      default:
        break
    }
  }

  if (error instanceof Error) {
    return sanitizeTechnicalPhrases(error.message, fallbackMessage)
  }

  if (err.message && typeof err.message === 'string') {
    return sanitizeTechnicalPhrases(err.message, fallbackMessage)
  }

  return fallbackMessage
}

/**
 * Enmascara cadenas que contengan detalles internos de base de datos (tablas, constraints, sintaxis SQL).
 */
function sanitizeTechnicalPhrases(msg: string, fallbackMessage: string): string {
  const lower = msg.toLowerCase()
  if (
    lower.includes('violates foreign key') ||
    lower.includes('violates not-null') ||
    lower.includes('duplicate key') ||
    lower.includes('relation "') ||
    lower.includes('column "') ||
    lower.includes('syntax error at or near') ||
    lower.includes('permission denied for table')
  ) {
    return fallbackMessage
  }
  return msg
}
