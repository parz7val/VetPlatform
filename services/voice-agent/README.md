# Voice Agent — recepcionista de voz

Worker de LiveKit Agents que atiende por voz a los tutores. Desde la
incorporación del rol de recepcionista tiene identidad propia, conoce los datos
del centro, sabe qué mascotas tiene el tutor con el que habla y puede agendar
citas (hoy, simuladas).

## Arquitectura del turno

Cada intervención del tutor pasa por cuatro filtros, en este orden:

```
audio → STT → guardrails de entrada → clasificación de turno → LLM → política de salida → TTS
                      │                        │                            │
                  bloquea urgencia,      decide si el turno         verifica que la
                  dosis, diagnóstico     exige evidencia            respuesta cumple
                  e inyección            citada                     lo que exige el modo
```

### Clasificación de turno (`turn-router.ts`)

Existen dos modos:

| Modo | Cuándo | RAG | Cita obligatoria |
|---|---|---|---|
| `conversational` | Recepción: saludo, horarios, precios, agenda, despedida | No | No |
| `factual` | Cualquier consulta veterinaria | Sí | Sí, en cada párrafo |

La clasificación la hace **código determinista sobre la entrada del usuario**,
nunca el modelo sobre su propia salida: un LLM que puede declarar su turno
"conversacional" tendría la llave de su propia jaula.

Hay un **veto clínico** que gana siempre: si el turno contiene cualquier señal
médica, es `factual` aunque también parezca un saludo. Esto cubre el caso
peligroso `"hola, mi perro lleva dos días vomitando"`. Ante cualquier duda, el
resultado es `factual`, que es el modo estricto.

**Excepción de agenda.** `vacunación`, `desparasitación`, `castración` y demás
motivos del catálogo son términos clínicos, pero nombrarlos para pedir o
confirmar una cita es logística, no consulta. Sin esta excepción, `"quiero cita
para vacunar a Toby"` acababa en abstención y `"Toby tiene vacunación el
martes"` también. El veto sigue vivo para todo lo demás: `"cita porque
vomita"` continúa siendo `factual`.

> ⚠️ Los patrones del veto son **raíces**, con `\b` sólo al principio.
> Cerrarlos con `\b` los rompe: `\bvomit\b` no encuentra "vomitando" ni
> "vómito". Las raíces que son prefijo de una palabra inocente (`lame` en
> "lamentable") van en el bloque de palabras completas.

### Política de salida (`response-policy.ts`)

Los guardrails de salida (dosis, diagnóstico, fuga de prompt) se aplican en
**ambos** modos. El modo conversacional añade dos defensas propias:

- Si la respuesta se va a terreno clínico pese a que la pregunta era de
  recepción, se degrada a abstención. Cierra la vía "pregunto por el horario y
  aprovecho para dar consejo médico".
- Las citas `[Sn]` se eliminan: en este modo no hay fuentes que las respalden,
  así que sólo pueden ser inventadas.

El modo `factual` conserva el comportamiento histórico sin cambios, y es el
valor por defecto si no se declara modo.

## Contexto del tutor

El backend adjunta el contexto al despacho del agente
(`RoomAgentDispatch.metadata`, firmado dentro del JWT) y el worker lo lee en
`ctx.job.metadata`. Se envía lo mínimo:

```json
{
  "sessionId": "…",
  "locale": "es-ES",
  "ownerFirstName": "Miguel",
  "pets": [{ "name": "Toby", "species": "perro" }]
}
```

Nunca IDs, historial clínico, tratamientos, fechas ni datos de contacto.

> ⚠️ **Deuda conocida.** Antes de esto el sobre iba deliberadamente vacío de
> PII. Enviar nombre de pila y nombres de mascotas es un cambio consciente para
> que la asistente sepa de qué animal le hablan, y hay que revisarlo junto al
> consentimiento RGPD pendiente antes de producción (ver `supabase/README.md`).

Los nombres los escribe el usuario, así que son un vector de inyección: todo
campo libre pasa por `sanitizeName` (`job-metadata.ts`) — sin saltos de línea,
sin caracteres de control, sin delimitadores, longitud acotada.

## Agendado

`VOICE_SCHEDULING_MODE` decide si la asistente puede agendar:

- `off` (por defecto): la herramienta `agendarCita` **no se registra** y las
  instrucciones le prohíben explícitamente confirmar citas. Es el valor seguro:
  una cita simulada que el tutor cree real es peor que no poder agendar.
- `simulated`: activa `agendarCita` para demos.

Para una demo local, arranca el stack con la variable puesta:

```bash
VOICE_SCHEDULING_MODE=simulated docker compose --env-file .env.voice -f docker-compose.voice.yml up -d
```

En `simulated`, `scheduling.ts` no toca la base de datos, no consulta la
disponibilidad real y no persiste. Valida que la mascota pertenezca al tutor y
que el día sea laborable, y es determinista (la misma petición produce siempre
la misma franja, para que una demo se pueda repetir).

`simulateAppointment` tiene la firma que tendría una llamada al backend con
`VOICE_INTERNAL_SECRET` (igual que el RAG), de modo que sustituirla por el
agendado real no obliga a tocar el agente.

## Variables de entorno propias

Validadas por el `envSchema` de `config.ts`, como el resto:

| Variable | Por defecto | Qué hace |
|---|---|---|
| `VOICE_ASSISTANT_NAME` | `Vera` | Nombre propio de la asistente |
| `VOICE_BUSINESS_NAME` | `Petfhans` | Nombre comercial en el saludo y el contexto |
| `VOICE_SCHEDULING_MODE` | `off` | `off` sin agendado, `simulated` activa la cita de demo |

Llegan al agente como `BusinessIdentity` (`identityFromConfig`), nunca por
lectura directa de `process.env`. Horarios, servicios y motivos de cita son
constantes en `business-info.ts`.

## Ensayo en seco

Ejecuta la lógica determinista sobre un guion fijo, sin LiveKit, Deepgram,
OpenAI ni Cartesia — no necesita credenciales:

```bash
npx tsx src/demo-dry-run.ts
```

Imprime las instrucciones completas del agente y una conversación de ejemplo,
mostrando en cada turno el modo elegido y cuándo la política sustituye la
respuesta del modelo.

## Comandos

```bash
npm run typecheck   # tsc --noEmit
npm run test:run    # vitest run
npm run build       # compila a dist/
npm run dev         # worker en modo desarrollo (requiere credenciales)
```
