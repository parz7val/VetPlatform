# Documentación Técnica y Auditoría del Módulo STT (`src/lib/stt/`)

Documento técnico del módulo de **Reconocimiento de Voz en Tiempo Real (Speech-to-Text / STT)** de la plataforma Petfhans.

---

## 1. Arquitectura y Patrones de Diseño

El módulo está diseñado bajo el principio de **separación estricta de responsabilidades (SoC)** y **máquinas de estado puras e inmutables**:

```mermaid
graph TD
    UI[useSpeechRecognition.ts Hook] -->|Adquiere cerrojo| Lock[stt-lock.ts Web Locks API]
    Lock -->|Líder electo| Engine{Deepgram o WebSpeech}
    Engine -->|Audio RMS + VAD| Gate[silence-gate.ts State Machine]
    Engine -->|Diarización raw indices| Mapper[speaker-mapper.ts State Machine]
    Gate -->|Flujo activo| Buffer[transcript-buffer.ts Batcher]
    Mapper -->|Vet / Owner Role| Buffer
    Buffer -->|POST batch| API[/api/consultations/:id/transcript]
```

### Componentes Principales:

1. **`engine-types.ts` (Contrato Unificado)**:
   - Define la interfaz `EngineHandle` (`start`, `stop`, `pause`, `resume`, `invertSpeakers`) y los callbacks `EngineCallbacks`.
   - Permite intercambiar imperativamente entre **Deepgram WebSocket** y **Web Speech API** en runtime sin romper las reglas de hooks de React.

2. **`stt-lock.ts` (Coordinación Multipestaña vía Web Locks API)**:
   - **Patrón Leader Election**: Utiliza `navigator.locks` nativo del navegador con scope por `stt:${appointmentId}:${role}`.
   - **Prevención de colisiones**: Resuelve el problema donde un usuario abre múltiples pestañas (ej. Agenda + Ficha Clínica) evitando que múltiples sockets/micrófonos capturen audio simultáneamente.
   - **Self-Healing**: Si la pestaña colapsa o se cierra, el navegador libera automáticamente el cerrojo y promueve transparentemente a la siguiente pestaña en espera.

3. **`silence-gate.ts` (Optimización de Costos y VAD)**:
   - Máquina de estados inmutable (`IDLE` ↔ `SENDING`).
   - Requiere **ambas** condiciones para pasar a `IDLE`: (a) RMS sostenido bajo el umbral **Y** (b) Evento `speech_final`/`UtteranceEnd`.
   - **Garantía**: Evita el recorte de palabras a mitad de frase (*mid-utterance clipping*).

4. **`speaker-mapper.ts` (Diarización Presencial e Inferencia de Roles)**:
   - Mapea índices dinámicos de hablantes de Deepgram (`0`, `1`, `2`...) a roles de UI congelados (`'vet'` | `'owner'`).
   - **Heurística de dominancia**: Basada en duración acumulada de audio final y conteo de palabras.
   - **Lock de Establecimiento**: Congela la asignación del rol veterinario tras 20 segundos de audio acumulado entre al menos 2 hablantes distintos.
   - **Resiliencia ante hablantes extra**: Cualquier 3er hablante (ruido o 3ra persona) se colapsa automáticamente a `'owner'` sin romper la UI ni lanzar excepciones.
   - **Modo Invertir**: Permite al usuario intercambiar manualmente los roles en caliente sin reiniciar la conexión WebSocket.

5. **`transcript-buffer.ts` (Persistencia Ininterrumpida y Lotes)**:
   - Agrupa los bloques de transcripción en lotes (*batching*) para reducir la carga en la API REST `/api/consultations/[id]/transcript`.
   - Soporta reintentos exponenciales y conservación de estado en memoria en caso de caídas breves de red.

---

## 2. Seguridad, Rendimiento y Resiliencia

| Aspecto | Estado | Observación / Implementación |
|---|---|---|
| **Prevención de Fugas de Memoria** | Conforme | Sockets y AudioContext se destruyen explícitamente en el método `stop()`. |
| **Recuperación ante Fallos de Red** | Conforme | `deepgram-engine.ts` implementa reintentos exponenciales con jitter y fallback automático a Web Speech API en `onFatal`. |
| **Protección BOLA / IDOR** | Conforme | Las peticiones al endpoint de tokens y guardado de transcripción validan sesión con Supabase Auth. |
| **Higiene de Código** | Conforme | Se eliminaron previamente las carpetas redundantes `src/services/stt` e `src/services/informes`, reduciendo la duplicación. |

---

## 3. Cobertura de Pruebas Unitarias

El módulo cuenta con cobertura de pruebas unitarias sobre sus componentes centrales:

- `transcript-buffer.test.ts`: **45 tests** (lotes, flush, reintentos, persistencia).
- `speaker-mapper.test.ts`: **14 tests** (dominancia, ties, lock de 20s, inversión manual, 3er hablante).
- `silence-gate.test.ts`: **11 tests** (transiciones RMS, VAD, timeouts).
- `segment-splitter.test.ts`: **9 tests** (fragmentación por pausas).
- `deepgram-config.test.ts`: **5 tests** (parámetros de conexión WS).

**Total**: **84 pruebas unitarias pasadas al 100%**.
