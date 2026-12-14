# Arquitectura y Funcionamiento del Sistema de Informes Clínicos — Petfhans Platform

Este documento explica en detalle el funcionamiento, flujo de datos, arquitectura, modelo de seguridad, validaciones TDD y modalidades del sistema de **Informes de Consultas Veterinarias** en Petfhans Platform.

---

## 1. Visión General del Sistema

Todas las modalidades de atención veterinaria (Presencial, Telemedicina, Urgencias, Cirugías, Controles y Vacunación) convergen en la entidad central de la base de datos `medical_records`.

El ciclo de vida de un informe consta de tres estados/fases principales:
- **`Borrador` (`is_published: false`)**: Creado o autogenerado durante o después de la atención. Permite al veterinario revisar, editar y añadir constantes o recetas sin que el tutor lo visualice aún.
- **`Publicado` (`is_published: true`)**: Firmado y publicado por el profesional. Queda **bloqueado para edición directa a nivel de base de datos** y pasa a ser visible para el tutor de la mascota en su portal del cliente y descargable en formato de documento oficial A4.
- **`Adenda Clínica` (`record_addenda`)**: Observaciones o notas aclaratorias posteriores a la publicación del informe. Son **estrictamente inmutables** (append-only) y se anexan al final del documento A4 oficial.

---

## 2. Modalidades de Atención y Campos de Datos

| Modalidad / Tipo | Clave en BD (`visit_type`) | Datos Recibidos & Campos Específicos |
| :--- | :--- | :--- |
| **Consulta General / Presencial** | `consultation` | Motivo de consulta, Exploración física por 6 sistemas (Cardiovascular, Respiratorio, Digestivo, Locomotor, Piel, Ganglios), Diagnóstico principal y secundarios, Tratamiento, Medicamentos prescritos, Antecedentes. |
| **Telemedicina / Videollamada** | `followup` / `consultation` | Mismos datos que general + **Transcripción de voz en tiempo real**, **Sugerencias del Copiloto IA**, Historial de llamada y Estado de presencia del tutor. |
| **Atención Inmediata / Urgencia** | `inmediata` | Triaje de urgencia, Constantes vitales inmediatas (FC, FR, Temperatura, Tiempo de llenado capilar), Estabilización, Diagnóstico prioritario, Plan de actuación. |
| **Cirugía e Intervenciones** | `surgery` | Protocolo quirúrgico, Tipo de anestesia, Hallazgos intraoperatorios, Diagnóstico post-quirúrgico, Cuidados de alta y tratamiento antibiótico/analgésico. |
| **Seguimiento / Control** | `checkup` / `followup` | Evolución clínica respecto a la cita anterior, respuesta al tratamiento previo, ajustes de dosis, fecha de próxima revisión. |
| **Vacunación** | `vaccination` | Lote de vacuna, laboratorio, fecha de vencimiento, tipo de dosis (1ª, 2ª, Refuerzo), fecha de próxima dosis. |

> [!NOTE]
> La columna `visit_type` posee una restricción SQL a nivel de base de datos (`medical_records_visit_type_check`) que garantiza la alineación exacta con el contrato TypeScript.

---

## 3. Modelo de Seguridad y Row Level Security (RLS)

El sistema implementa Row Level Security estricto y triggers de inmutabilidad en todas las tablas clínicas:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                     MATRIZ DE SEGURIDAD Y RLS                           │
├──────────────────┬───────────────────────────────┬──────────────────────┤
│ Tabla            │ Veterinario Creador / Admin  │ Tutor de la Mascota  │
├──────────────────┼───────────────────────────────┼──────────────────────┤
│ medical_records  │ Lectura / Escritura           │ Solo Lectura         │
│                  │ (Inmutable si is_published)   │ (Si is_published)    │
├──────────────────┼───────────────────────────────┼──────────────────────┤
│ prescriptions    │ Lectura / Escritura Completa  │ Solo Lectura         │
│                  │                               │ (Sus mascotas)       │
├──────────────────┼───────────────────────────────┼──────────────────────┤
│ record_addenda   │ Crear / Lectura de sus adendas│ Solo Lectura         │
│                  │ (No UPDATE / No DELETE)       │ (Si is_published)    │
└──────────────────┴───────────────────────────────┴───────────────────────┘
```

### Inmutabilidad Clínica (Software Guard + Triggers SQL)
1. **Inmutabilidad en `medical_records`**: Protegido a nivel de software mediante la máquina de estados de `src/lib/informes/patch-guard.ts` y la condición de consulta PostgREST `.not('is_published', 'is', true)` en `/api/vet/informes/[id]`. Si un informe ya fue publicado, cualquier intento de mutación directa es rechazado por el controlador.
2. **Inmutabilidad en `record_addenda`**: Protegido a nivel de PostgreSQL por los triggers `record_addenda_no_update` y `record_addenda_no_delete`. Bloquean cualquier mutación o borrado posterior a la emisión.

---

## 4. Orquestación de Limpieza de Borradores (Heartbeat y pg_cron)

Para evitar la acumulación de borradores abandonados en estado `generating` tras desconexiones o fallos imprevistos de la IA:

1. **Heartbeat periódico**: Cada edición o auto-guardado en la sala de videollamada actualiza la columna `updated_at` en `consultation_drafts`.
2. **Función `cleanup_stuck_consultation_drafts()`**: Modifica a `status = 'failed'` únicamente aquellos borradores en `generating` cuyo último latido (`updated_at`) sea **superior a 10 minutos**.
3. **Ejecución autónoma sin desfase de tiempo**: Programada vía `pg_cron` cada **5 minutos** (`*/5 * * * *`) para garantizar que la latencia máxima de expiración nunca exceda el umbral clínico.

---

## 5. Validación Fisiológica y Preservación del Dato Bruto (TDD Engine)

El validador [`src/lib/consultation-draft/schema.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/lib/consultation-draft/schema.ts) procesa las constantes vitales dictadas o generadas mediante un motor auditado por **TDD**:

1. **Parser de Unidades y Formatos (`extractNumber`)**:
   - Soporta decimales con coma o punto (`38,5` ➔ `38.5`).
   - Aísla valores numéricos de cadenas con unidades dictadas por el veterinario o devueltas por la IA (ej: `"12.5 kg"` ➔ `12.5`, `"38.5 °C"` ➔ `38.5`, `"110 bpm"` ➔ `110`).
2. **Filtro de Rangos Fisiológicos Plausibles (`VITAL_RANGES`)**:
   - `weight`: 0.05 a 150 kg | `temperature`: 30 a 45 °C | `heart_rate`: 20 a 400 bpm | `respiratory_rate`: 4 a 200 rpm
3. **Preservación No Destructiva del Dato Bruto (`unvalidated_raw`)**:
   - Si un valor excede los rangos biológicos (ej: temperatura de `380 °C` por ruido de micrófono), el valor numérico limpio se vacía (`''`), pero **la cadena bruta original se preserva en `exam.unvalidated_raw`**.
   - Esto permite a la interfaz mostrar al profesional exactamente qué entendió la IA para facilitar su corrección sin perder contexto.

---

## 6. Consolidación Resiliente Server-Side

Para evitar la pérdida de información ante cortes de conectividad o fluctuaciones de red al finalizar llamadas WebRTC:
- Se dispone del endpoint de consolidación server-side `POST /api/consultations/[id]/confirm`.
- La consolidación recupera el último borrador durable guardado en `consultation_drafts` directamente en el servidor y crea el registro en `medical_records`, independientemente de la calidad de la conexión del cliente al colgar.

---

## 7. Diagrama 1: Flujo de Generación de Informes y Adendas

```mermaid
flowchart TD
    A[Inicio de Consulta] --> B{¿Qué Modalidad?}
    
    B -->|Presencial / General| C[Formulario Directo Vet]
    B -->|Telemedicina| D[Sala de Videollamada Jitsi]
    B -->|Urgencia / Inmediata| E[Módulo Triaje Rápido]
    B -->|Cirugía / Vacunación| F[Plantilla Especializada]
    
    D -->|Transcripción Voz + IA| G[Borrador Automático API]
    C --> G
    E --> G
    F --> G
    
    G --> H[(Tabla medical_records: Borrador)]
    
    H --> I{¿Acción del Vet?}
    I -->|Guardar| J[Permanece Borrador para Vet]
    I -->|Publicar / Firmar| K[Estado Publicado]
    
    K --> L[Visible en Portal del Tutor]
    K --> M[Generación Documento Oficial A4]
    
    K --> N{¿Se requiere aclaración?}
    N -->|+ Agregar Adenda| O[Formulario AddendumModal]
    O --> P[(Tabla record_addenda: Inmutable)]
    P --> Q[Se anexa al final del Documento A4]
```

---

## 8. Diagrama 2: Arquitectura Resiliente en Videollamada

```mermaid
sequenceDiagram
    autonumber
    actor Vet as Veterinario
    actor Tutor as Tutor de Mascota
    participant Sala as Workspace Videollamada
    participant IA as Copiloto IA (extractNumber + unvalidated_raw)
    participant API as API Draft / Confirm Server-Side
    participant DB as Supabase DB (Immutability Triggers)

    Tutor->>Sala: Conexión Jitsi WebRTC (Audio/Video)
    Vet->>Sala: Conexión Jitsi WebRTC (Audio/Video)
    
    par Transcripción en vivo & Heartbeat
        Sala->>IA: Audio hablado (Reconocimiento de Voz)
        IA-->>Sala: Texto transcrito + Extracción de constantes
        Sala->>API: Heartbeat (PATCH /draft - updated_at)
        API->>DB: Actualiza consultation_drafts
    and Edición de Borrador
        Vet->>Sala: Rellena Diagnóstico / Tratamiento / Receta
        Sala->>API: Auto-guardado asíncrono
    end

    Vet->>Sala: Clic en "Finalizar Consulta"
    Sala->>API: POST /api/consultations/[id]/confirm (Server-Side)
    API->>DB: Recupera draft durable + Inserta en medical_records
    DB-->>API: Cita consolidada (is_published: false)
    Sala->>Vet: Muestra Informe A4 listo para Revisar/Publicar
```
