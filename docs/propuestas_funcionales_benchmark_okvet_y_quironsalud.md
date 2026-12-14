# Propuestas de Evolucion Funcional y Benchmark Competitivo: OKVet y Quironsalud

> **Tipo de documento:** Especificacion Estrategica y Arquitectura de Producto  
> **Fecha de elaboracion:** Septiembre 2026  
> **Autor:** Equipo de Ingenieria Petfhans  
> **Referencias del sistema:** `AGENTS.md`, `docs/auditoria_general_base_de_datos.md`, `src/services/`

---

## 1. Resumen Ejecutivo

El desarrollo y consolidacion de **Petfhans Platform** requiere contrastar sus capacidades tecnicas y de negocio frente a dos modelos complementarios:
1. **Benchmark de Dominio Veterinario Directo (OKVet):** Representa el estado del arte del software veterinario B2B tradicional en Iberoamerica, destacando en gestion de internacion/kardex, formatos clinicos y marketing saliente.
2. **Benchmark de Excelencia en Salud Digital Humana (Quironsalud):** Representa el estandar mas maduro de salud digital en Europa (*Mi Quironsalud / Portal del Paciente*), cuyo modelo de gestion de dependientes familiares es estructuralmente analogo a la relacion tutor-mascota.

Este documento consolida el diagnostico de brechas, las areas de mejora para los modulos existentes y las especificaciones tecnicas de cinco innovaciones hospitalarias de alto impacto para incorporar a la plataforma.

---

## 2. Benchmark 1: OKVet (Gestion Clinica Veterinaria B2B)

### 2.1 Modelo Operativo Comparado
- **OKVet:** Software ERP clinico local y en la nube enfocado exclusivamente en el mostrador de la clinica. El tutor es un registro pasivo sin interfaz de usuario interactiva ni credenciales de acceso.
- **Petfhans:** Ecosistema B2B2C donde el tutor dispone de un portal propio con pasaporte digital, agenda interactiva, telemedicina nativa y e-commerce con pasarela bancaria Stripe.

### 2.2 Matriz Comparativa de Capacidades con OKVet

| Eje Funcional | OKVet | Petfhans Platform | Estado y Balance |
| :--- | :--- | :--- | :--- |
| **Portal del Tutor** | Inexistente (solo recepcion pasiva de mensajes SMS/WhatsApp) | Portal web y aplicacion movil con historial, carnet y fotos | Superior en Petfhans |
| **Telemedicina** | Inexistente | Videoconsulta WebRTC / LiveKit con presence en tiempo real | Superior en Petfhans |
| **Comercio Electronico** | Punto de venta (POS) de mostrador fisico | Tienda online completa (`/owner/store`) y checkout en 2 fases | Superior en Petfhans |
| **Historia Clinica** | Consultas, desparasitaciones, vacunas, formulas y adjuntos | `ConsultationWorkspaceClient`, constantes, diagnosticos y recetas | Paridad tecnica |
| **Hospitalizacion y Kardex** | Modulo de Kardex para control horario de dosis y fluidos | Registro ambulatorio; sin tablero horario de internacion | Brecha en Petfhans |
| **Consentimientos** | Formatos predefinidos de cirugia, anestesia y eutanasia | `medical_consents` (privacidad y prescripcion); faltan actas quirurgicas | Brecha en Petfhans |
| **Canal de Notificaciones** | Integracion con WhatsApp y SMS masivo | Notificaciones in-app, emails transaccionales y Transactional Outbox | Brecha en mensajeria WhatsApp |
| **Peluqueria y Estetica** | Modulo de spa canino con flujo y turnos dedicados | Servicios generales en catalogo; sin flujo por etapas | Oportunidad Petfhans |

---

## 3. Benchmark 2: Quironsalud (Estandares Hospitalarios Digitales)

### 3.1 La Analogia Paciente Humano Dependiente vs Paciente Veterinario
El exito del Portal del Paciente de Quironsalud radica en permitir que un titular gestione de forma transparente la salud de sus dependientes (hijos o mayores). En Petfhans, el tutor asume exactamente ese rol frente a sus mascotas.

Adoptar las soluciones de Quironsalud permite elevar a Petfhans por encima de cualquier competidor del nicho veterinario tradicional, adaptando sus mejores practicas a las necesidades etologicas de los animales.

### 3.2 Las 5 Innovaciones Hospitalarias Adaptadas a Petfhans

1. **Turnometro Virtual "Silent Waiting" (Sala de Espera Sin Estres):**
   - *Problema:* El hacinamiento de perros reactivos y gatos asustados en salas de espera veterinarias eleva el cortisol y descalibra las constantes vitales.
   - *Solucion:* Check-in digital desde el movil al llegar a la clinica ("He llegado"). El tutor espera tranquilamente fuera (coche o parque) y recibe un aviso vibratorio cuando el veterinario pulsa *"Llamar a consulta"*, pasando directamente al box asignado.
2. **Anamnesis Guiada Pre-Consulta (Smart Pre-Checkin):**
   - *Problema:* Perdida de 7 a 10 minutos de consulta en preguntas rutinarias sobre apetito, miccion, heces y animo.
   - *Solucion:* Cuestionario estructurado de 5 preguntas rapidas que el tutor completa 12 horas antes o al reservar. Los datos se precargan automaticamente en el `ConsultationWorkspaceClient`.
3. **Visor de Analiticas con Rangos Parametricos por Especie:**
   - *Problema:* Informes de laboratorio en PDFs estaticos incomprensibles para el tutor y dificiles de comparar temporalmente para el veterinario.
   - *Solucion:* Desglose grafico con semaforo de color (verde = rango fisiologico normal por especie/edad, rojo = alterado) y graficas evolutivas longitudinales de parametros clave (ej. creatinina, GPT/ALT).
4. **Receta Electronica Verificable con Codigo QR Criptografico:**
   - *Problema:* Riesgo de fraude o reutilizacion no autorizada de prescripciones de psicotropicos y antibioticos veterinarios.
   - *Solucion:* Firma digital HMAC SHA-256 asociada al numero colegial del veterinario con URL de verificacion publica (`/verify/prescription/[token]`) para farmacias, anadiendo boton de compra directa en la tienda de Petfhans.
5. **Justificantes Automatizados de Asistencia Clinica:**
   - *Problema:* Solicitud recurrente de certificados manuales para justificar ausencias laborales o de estudio por urgencias veterinarias.
   - *Solucion:* Emision instantanea en PDF con sello digital de la clinica en el momento del cierre de consulta (`closeAppointmentAction`).

---

## 4. Diagnostico de Brechas Funcionales (Lo que nos falta)

1. **Modulo de Hospitalizacion y Kardex de Enfermeria:**
   - Necesidad de controlar pacientes internados en jaulas/camas con grilla horaria para administracion de farmacos, sueros y registro de parametros vitales por parte del equipo auxiliar.
2. **Generador de Consentimientos Informados Quirurgicos con Firma Digital:**
   - Documentos legales pre-quirurgicos (riesgo anestesico, autorizacion de cirugia, internacion critica o eutanasia) con captura de firma en pantalla (canvas touch) y archivo documental inmutable.
3. **Canal Saliente de Mensajeria Automatizada por WhatsApp:**
   - Disparo de recordatorios de citas proximas y alertas de vencimiento de vacunas/desparasitaciones a traves de WhatsApp Business API, con mayor efectividad de apertura que el correo electronico.
4. **Flujo Especializado para Peluqueria y Estetica:**
   - Registro de turnos de spa/peluqueria con estados operativos secuenciales (*Ingreso*, *En bano*, *En corte/secado*, *Listo para aviso al tutor*).

---

## 5. Areas de Optimizacion (Lo que debemos mejorar)

1. **Cierre del Flujo Prescripcion-a-Carrito (Prescription-to-Cart):**
   - Interconectar la emision de recetas en `ConsultationWorkspaceClient` con el catalogo de `/owner/store` para permitir que el tutor adquiera el tratamiento prescrito con un solo clic.
2. **Telemedicina: Notas Concurrentes y Borrador Automatico:**
   - Integrar un panel lateral en la sala de videollamada para que el profesional registre la exploracion visual y genere el borrador clinico sin abandonar el flujo de video.
3. **Gestion de Capacidad Fisica de Boxes y Quirofanos:**
   - Incorporar la gestion de salas fisicas en `clinic_schedules` para evitar la sobreasignacion simultanea de quirofanos o boxes entre distintos facultativos de la misma clinica.

---

## 6. Especificaciones de Datos y Arquitectura (PostgreSQL DDL)

De conformidad con `AGENTS.md` y `petfhans-db-refactor-governance`, las nuevas entidades clinicas utilizan `ON DELETE RESTRICT` para garantizar la integridad referencial y evitar borrados en cascada no deseados.

### 6.1 Esquema para Turnometro y Asistencia Clinica

```sql
CREATE TYPE clinic_attendance_status AS ENUM (
    'scheduled',
    'arrived_outside',
    'arrived_inside',
    'in_consultation',
    'completed'
);

CREATE TABLE public.appointment_attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL UNIQUE REFERENCES public.appointments(id) ON DELETE RESTRICT,
    clinic_id UUID REFERENCES public.clinics(id) ON DELETE RESTRICT,
    status clinic_attendance_status NOT NULL DEFAULT 'scheduled',
    checked_in_at TIMESTAMPTZ,
    called_at TIMESTAMPTZ,
    consultation_started_at TIMESTAMPTZ,
    assigned_box TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_appointment_attendance_clinic_status 
    ON public.appointment_attendance(clinic_id, status);
```

### 6.2 Esquema para Anamnesis Pre-Consulta

```sql
CREATE TABLE public.appointment_precheckins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    appointment_id UUID NOT NULL UNIQUE REFERENCES public.appointments(id) ON DELETE RESTRICT,
    pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE RESTRICT,
    appetite_status TEXT NOT NULL,
    water_intake TEXT NOT NULL,
    stool_condition TEXT NOT NULL,
    primary_complaint TEXT NOT NULL,
    symptom_onset_days INTEGER,
    media_attachment_urls TEXT[] DEFAULT '{}',
    completed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 6.3 Esquema para Hospitalizacion y Kardex Horario

```sql
CREATE TYPE hospitalization_status AS ENUM (
    'admitted',
    'in_treatment',
    'discharged',
    'deceased'
);

CREATE TABLE public.hospitalizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE RESTRICT,
    vet_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    cage_number TEXT,
    reason TEXT NOT NULL,
    admission_date TIMESTAMPTZ NOT NULL DEFAULT now(),
    discharge_date TIMESTAMPTZ,
    status hospitalization_status NOT NULL DEFAULT 'admitted',
    discharge_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.hospitalization_kardex_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    hospitalization_id UUID NOT NULL REFERENCES public.hospitalizations(id) ON DELETE RESTRICT,
    scheduled_time TIMESTAMPTZ NOT NULL,
    administered_time TIMESTAMPTZ,
    medication_name TEXT NOT NULL,
    dosage TEXT NOT NULL,
    route TEXT NOT NULL,
    administered_by UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
    is_completed BOOLEAN NOT NULL DEFAULT false,
    observations TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

---

## 7. Hoja de Ruta de Implementacion Consolidada

```mermaid
flowchart TD
    subgraph Fase 1 ["Fase 1: Rigor Clinico y Flujo Pre-Consulta"]
        A1["Anamnesis Pre-Consulta Guiada"] --> A2["Consentimientos Informados con Firma Digital"]
        A2 --> A3["Justificantes Automaticos de Asistencia"]
    end

    subgraph Fase 2 ["Fase 2: Ecosistema y Confort del Paciente"]
        B1["Turnometro Virtual Silent Waiting"] --> B2["Cierre Prescription-to-Cart"]
        B2 --> B3["Recordatorios Automatizados via WhatsApp"]
    end

    subgraph Fase 3 ["Fase 3: Medicina Hospitalaria Avanzada"]
        C1["Modulo de Hospitalizacion e Internacion"] --> C2["Tablero de Kardex Horario de Enfermeria"]
        C2 --> C3["Visor Estructurado de Analiticas por Especie"]
    end

    Fase 1 --> Fase 2
    Fase 2 --> Fase 3
```

### Priorizacion Estrategica
1. **Fase 1 (Inmediata - Corto Plazo):**
   - Implementar la Anamnesis Pre-Consulta y los Consentimientos Informados con firma digital. Soluciona una demanda juridica y operativa urgente para el veterinario sin anadir complejidad de infraestructura.
2. **Fase 2 (Mediano Plazo):**
   - Turnometro Virtual *Silent Waiting* y conexion directa *Prescription-to-Cart*. Resuelve el mayor dolor de la sala de espera y monetiza la emision de recetas clinicas.
3. **Fase 3 (Largo Plazo):**
   - Modulo de Hospitalizacion y Kardex continuo para clinicas medianas y hospitales veterinarios.
