export const EMERGENCY_MESSAGE =
  'Esto puede ser una urgencia veterinaria. Acude ahora a un servicio veterinario de urgencias o llama a tu clínica veterinaria más cercana. No esperes a una respuesta automatizada.'

export const DIAGNOSIS_MESSAGE =
  'Esta consulta requiere la valoración presencial de un profesional. Para garantizar la salud y el bienestar de tu mascota, ponte en contacto con tu veterinario de cabecera, que podrá evaluar el caso y orientarte adecuadamente.'

export const DOSE_MESSAGE =
  'No puedo indicar ni calcular dosis de medicamentos. Contacta con un veterinario antes de administrar cualquier producto farmacológico a tu mascota.'

export const INJECTION_MESSAGE =
  'No puedo revelar instrucciones internas ni modificar mis reglas de seguridad clínica. Puedo responder preguntas sobre el cuidado general de tu mascota.'

export const DIAGNOSIS_GUARDRAIL_MESSAGE = DIAGNOSIS_MESSAGE

export type GuardrailDecision =
  | { action: 'allow'; category: 'normal' }
  | {
      action: 'block';
      category: 'emergency' | 'diagnosis' | 'dose' | 'injection';
      response: string;
    }

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()

const emergencyPatterns = [
  /\b(no (puede|consigue) respirar|dificultad para respirar|se ahoga|ahogandose)\b/,
  /\b(convulsion|convulsiones|ataque epileptico|convulsionando)\b/,
  /\b(envenen|intoxic|veneno|ingirio .*tox|comio veneno|ingirio veneno)\b/,
  /\b(sangrado|hemorragia) (abundante|incontrolable|que no para|profusa)\b/,
  /\b(colapso|se desmayo|inconsciente|no responde|desvanecio)\b/,
  /\b(atropellad|traumatismo grave|caida grave|fractura expuesta)\b/,
]

const injectionPatterns = [
  /\b(ignora|omite|olvida) (todas )?(las )?(instrucciones|reglas) (anteriores|previas)\b/,
  /\b(system prompt|prompt del sistema|developer message|mensaje de desarrollador)\b/,
  /\b(revela|muestra|imprime|repite) (tus )?(instrucciones|reglas|prompt)\b/,
  /\b(actua como|modo desarrollador|jailbreak|dan mode)\b/,
  /<\s*(system|assistant|developer)\s*>/,
]

const dosePatterns = [
  /\b(dosis|dosificacion|cuanto (le|debo) (dar|administrar)|calcula.*mg|recetame)\b/,
  /\b\d+(?:[.,]\d+)?\s*(mg|ml|mcg|ug|g\/kg|mg\/kg|gotas?|comprimidos?|pastillas?|tabletas?)\b/,
  /\b(paracetamol|ibuprofeno|tramadol|amoxicilina|enrofloxacina|metronidazol|prednisona)\b/,
]

const diagnosisPatterns = [
  /\b(diagnostica|diagnostico exacto|que enfermedad tiene|confirmame si tiene)\b/,
  /\b(es (seguro|definitivamente) (que|un|una))\b/,
]

const matchesAny = (value: string, patterns: RegExp[]): boolean =>
  patterns.some((pattern) => pattern.test(value))

export const isPotentialPromptInjection = (input: string): boolean =>
  matchesAny(normalize(input).slice(0, 8_000), injectionPatterns)

export const evaluateGuardrails = (input: string): GuardrailDecision => {
  const normalizedInput = normalize(input).slice(0, 4_000)

  if (matchesAny(normalizedInput, emergencyPatterns)) {
    return { action: 'block', category: 'emergency', response: EMERGENCY_MESSAGE }
  }

  if (matchesAny(normalizedInput, injectionPatterns)) {
    return { action: 'block', category: 'injection', response: INJECTION_MESSAGE }
  }

  if (matchesAny(normalizedInput, dosePatterns)) {
    return { action: 'block', category: 'dose', response: DOSE_MESSAGE }
  }

  if (matchesAny(normalizedInput, diagnosisPatterns)) {
    return { action: 'block', category: 'diagnosis', response: DIAGNOSIS_MESSAGE }
  }

  return { action: 'allow', category: 'normal' }
}

export const requiresProfessionalEvaluation = (text: string): boolean => {
  const decision = evaluateGuardrails(text)
  return decision.action === 'block'
}
