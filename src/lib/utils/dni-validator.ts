/**
 * Validador algorítmico del DNI / NIE español
 *
 * El DNI consta de 8 dígitos y una letra de control.
 * El NIE comienza por X, Y o Z, seguido de 7 dígitos y una letra de control.
 * El cálculo de la letra se realiza dividiendo el número completo entre 23
 * y mapeando el resto a una tabla de letras predefinida.
 */

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';

export function formatDNI(raw: string): string {
  if (!raw) return '';
  return raw.toUpperCase().replace(/\s|-/g, '');
}

export function validateSpanishDNI(dniRaw: string): boolean {
  const dni = formatDNI(dniRaw);

  // Expresión regular básica: 8 números + 1 letra (DNI) o [XYZ] + 7 números + 1 letra (NIE)
  const regex = /^[XYZ]?\d{7,8}[A-Z]$/;
  if (!regex.test(dni)) {
    return false;
  }

  // Extraer letra (último carácter)
  const letter = dni.charAt(dni.length - 1);

  // Extraer y preparar el número
  let numberStr = dni.substring(0, dni.length - 1);
  
  // Si es NIE, reemplazar letra inicial por su valor numérico
  if (numberStr.startsWith('X')) numberStr = numberStr.replace('X', '0');
  else if (numberStr.startsWith('Y')) numberStr = numberStr.replace('Y', '1');
  else if (numberStr.startsWith('Z')) numberStr = numberStr.replace('Z', '2');

  const number = parseInt(numberStr, 10);
  
  if (isNaN(number)) {
    return false;
  }

  // Calcular el resto
  const remainder = number % 23;
  const expectedLetter = DNI_LETTERS.charAt(remainder);

  return letter === expectedLetter;
}
