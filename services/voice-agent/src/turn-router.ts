/**
 * Clasificación determinista del turno del usuario.
 *
 * PROBLEMA QUE RESUELVE: la política de respuesta exige una cita [S1] en cada
 * párrafo y aborta a abstención si no la hay. Con esa regla aplicada a TODO,
 * el agente no puede ni saludar: "hola" no tiene fuente RAG, así que la
 * respuesta se sustituye por el mensaje de abstención. Eso es lo que hacía
 * que el asistente no pudiera tener rol.
 *
 * SOLUCIÓN: separar dos tipos de turno.
 *  - `factual`: consulta veterinaria. RAG obligatorio + cita obligatoria.
 *    Comportamiento histórico, intacto.
 *  - `conversational`: recepción pura (saludo, horarios, agendar, despedida).
 *    Sin RAG y sin cita, pero SIGUE pasando por los guardrails de entrada y
 *    de salida (urgencia, dosis, diagnóstico, inyección).
 *
 * DISEÑO FAIL-SAFE: la clasificación la hace código determinista sobre la
 * entrada del USUARIO, nunca el LLM sobre su propia salida — un modelo que
 * puede declarar su turno "conversacional" tiene la llave de su propia jaula.
 * Ante cualquier duda se devuelve `factual`, que es el modo estricto.
 */

/** Modo del turno: decide si se exige evidencia citada. */
export type TurnMode = 'conversational' | 'factual';

const normalize = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * VETO CLÍNICO. Si algo de esto aparece, el turno es `factual` aunque también
 * dispare un patrón conversacional. Cubre el caso peligroso: "hola, mi perro
 * lleva dos días vomitando" empieza como saludo pero es una consulta clínica.
 *
 * OJO CON LOS LÍMITES DE PALABRA: estas entradas son RAÍCES, no palabras
 * completas. Llevan `\b` sólo al principio. Cerrarlas con `\b` las rompería —
 * `\bvomit\b` no encuentra "vomitando" ni "vómito", que es justo el texto que
 * hay que vetar. Cuando una raíz sí necesita cierre (porque es prefijo de una
 * palabra inocente, como "lame" en "lamentable"), va en el bloque de palabras
 * completas de más abajo.
 */
const clinicalVetoPatterns: readonly RegExp[] = [
  // Síntomas y signos — raíces abiertas
  /\b(sintoma|dolor|duele|duelen|vomit|diarrea|diarreic|sangr|fiebre|estornud)/,
  /\b(cojea|cojer|renquea|rasca|rascan|herida|bulto|nodulo|hincha|inflam|ulcer|absceso)/,
  /\b(convuls|tiembla|temblor|decaid|apatic|letargic|desorientad|mareo|desmay)/,
  /\b(adelgaz|engord|estrenimient|deshidrat|intoxic|envenen)/,
  /\b(orina|orinar|heces|deposicion|respira|respiracion|jadea|ahog|asfixi)/,
  // Síntomas y signos — palabras completas (raíz peligrosa como prefijo)
  /\b(tos|tose|toser|pipi|caca|lame|lamer|lamiendo|triste|debil|flojo)\b/,
  /\b(no come|no bebe|deja de comer|sin apetito|perdida de peso|le cuesta)\b/,
  // Anatomía y sistemas
  /\b(pelaje|oido|encia|articulacion|higado|rinon|corazon|estomago|intestin|vejiga|prostata)/,
  /\b(piel|pelo|ojo|ojos|oreja|orejas|diente|dientes|pata|patas|cola|nariz|boca|lengua)\b/,
  // Terapéutica y prevención
  /\b(medicament|medicina|remedio|farmac|pastilla|jarabe|pomada|inyeccion|suero)/,
  /\b(antibiotic|antiinflamator|corticoid|analgesic|antihistamin|sedante)/,
  /\b(paracetamol|ibuprofeno|aspirina|amoxicilin|metronidazol|apoquel|omeprazol)/,
  /\b(vacun|desparasit|antiparasitar|pipeta|pulga|garrapata|parasit|lombri|gusano)/,
  /\b(tratamient|terapia|dieta|pienso|alimentacion|nutricion|suplemento|alergi|intoleran)/,
  // Estado clínico general
  /\b(enferm|malito|empeor|recaida|diagnostic|patologi|infeccion|bacteri|hongo|tumor|cancer)/,
  // Patologías por nombre: sin esto, "el moquillo se previene con la
  // polivalente" no dispara ninguna raíz de síntoma y pasa como recepción.
  /\b(moquillo|parvovir|leishman|leptospir|rabia|panleucopen|calicivir|peritonitis)/,
  /\b(otitis|dermatitis|conjuntivitis|gastroenteritis|pancreatitis|cistitis|gingivitis|artrosis)/,
  /\b(displasia|epilepsia|diabetes|hipotiroid|hipertiroid|insuficiencia|obesidad|anemia)/,
  /\b(filaria|toxoplasm|giardia|sarna|tina|piometra|torsion|obstruccion)/,
  /\b(embaraz|prenad|gestacion|parto|castrac|esteriliz|cirugia|operacion|postoperator|anestesi)/,
  /\b(virus|celo|mal estado|mejora|recae)\b/,
  // Formulaciones de consulta clínica
  /\b(es normal que|es grave|es peligroso|que hago si|que le pasa|le pasa algo)/,
  /\b((le |se le )?puedo dar|puedo darle|debo darle|que le doy|le doy|hay que darle)/,
];

/**
 * Patrones de recepción pura. Sólo se consultan si no hubo veto clínico.
 */
const conversationalPatterns: readonly RegExp[] = [
  // Saludos y cortesía
  /^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|como estas|como va)\b/,
  /^(gracias|muchas gracias|vale|perfecto|genial|de acuerdo|entendido|ok|okey)\b/,
  /\b(adios|chau|hasta luego|nos vemos|eso es todo|nada mas|ya esta)\b/,
  // Identidad y capacidades de la asistente
  /\b(quien eres|como te llamas|tu nombre|que eres|que puedes hacer|en que me puedes ayudar|para que sirves)\b/,
  // Información del negocio
  /\b(horario|horarios|a que hora|cuando abren|cuando cierran|abren|cierran|abierto|cerrado)\b/,
  /\b(direccion|donde estan|donde estais|donde os encuentro|como llego|como se llega|ubicacion|telefono|whatsapp|correo|email)\b/,
  /\b(precio|precios|tarifa|cuanto cuesta|cuanto vale|coste|presupuesto|forma de pago)\b/,
  /\b(que servicios|que ofrecen|que hacen|servicios disponibles)\b/,
  // Agenda
  /\b(cita|citas|turno|agendar|agenda|reservar|reserva|pedir hora|disponibilidad|hueco|cancelar|reprogramar|cambiar la cita)\b/,
  // Sus mascotas (identificación, no estado de salud)
  /\b(mis mascotas|mis animales|que mascotas|cuantas mascotas|como se llama|mi perro se llama|mi gata se llama)\b/,
];

/**
 * Intención inequívoca de gestionar una cita.
 */
const schedulingIntentPatterns: readonly RegExp[] = [
  /\b(cita|citas|turno|agendar|agenda|agendame|reservar|reserva|pedir hora|apuntar|apuntame)\b/,
  /\b(hueco|disponibilidad|me la das|puedo llevar|traerlo|traerla|llevarlo|llevarla)\b/,
];

/**
 * Motivos de cita del catálogo del centro. Son términos clínicos, pero
 * nombrarlos para PEDIR o CONFIRMAR una cita no es pedir consejo médico.
 */
const appointmentReasonPattern =
  /\b(vacun\w*|desparasit\w*|revision\w*|consulta\w*|seguimient\w*|urgencia\w*|analitic\w*|castrac\w*|esteriliz\w*)/g;

const matchesAny = (value: string, patterns: readonly RegExp[]): boolean =>
  patterns.some((pattern) => pattern.test(value));

/**
 * Elimina los motivos de cita del texto.
 *
 * Sin esto, "quiero cita para vacunar a Toby" queda vetado como clínico y la
 * asistente responde con la abstención en vez de agendar — igual que la
 * confirmación "Toby tiene vacunación el martes". El veto sigue aplicándose a
 * TODO lo demás: "cita porque vomita" continúa siendo `factual`.
 */
const stripAppointmentReasons = (value: string): string =>
  value.replace(appointmentReasonPattern, ' ');

/**
 * Expone el veto para tests y para reglas de salida.
 *
 * `allowAppointmentReasons` lo usan los caminos de agenda, donde nombrar una
 * vacunación es logística y no consejo clínico.
 */
export const hasClinicalContent = (
  input: string,
  { allowAppointmentReasons = false }: { allowAppointmentReasons?: boolean } = {},
): boolean => {
  const normalized = normalize(input).slice(0, 4_000);
  const subject = allowAppointmentReasons ? stripAppointmentReasons(normalized) : normalized;
  return matchesAny(subject, clinicalVetoPatterns);
};

/**
 * Clasifica el turno del usuario.
 *
 * Devuelve `factual` por defecto: sólo un turno inequívocamente de recepción,
 * y sin ninguna señal clínica, se considera `conversational`.
 */
export const classifyTurn = (input: string): TurnMode => {
  const normalized = normalize(input).slice(0, 4_000);

  // Entrada vacía o ruido de STT: modo estricto.
  if (normalized.length === 0) return 'factual';

  // Gestionar una cita es recepción aunque el motivo sea clínico: pedir hora
  // para vacunar no es preguntar por la vacuna. El veto sigue vivo para todo
  // lo que no sea un motivo del catálogo — "cita porque vomita" es factual.
  if (matchesAny(normalized, schedulingIntentPatterns)) {
    return matchesAny(stripAppointmentReasons(normalized), clinicalVetoPatterns)
      ? 'factual'
      : 'conversational';
  }

  // Fuera de la agenda, el veto clínico gana sobre cualquier patrón
  // conversacional.
  if (matchesAny(normalized, clinicalVetoPatterns)) return 'factual';

  if (matchesAny(normalized, conversationalPatterns)) return 'conversational';

  return 'factual';
};
