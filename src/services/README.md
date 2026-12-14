# 🏛️ Capa de Servicios (`src/services/`) — VetPlatform Platform Architecture

Esta carpeta alberga la **única fuente de verdad para la lógica de negocio y dominio** de VetPlatform Platform, siguiendo la arquitectura **Controller-Service**.

---

## 📐 Patrón Controller-Service

En VetPlatform Platform, la lógica de negocio está estrictamente separada de las capas de transporte e interfaz web:

```mermaid
graph TD
    Client[Next.js Client Components / Mobile App] --> Controllers
    
    subgraph Controllers [Capa de Controladores - Sin Lógica de Negocio]
        SA[Server Actions - src/app/actions/]
        API[API Routes - src/app/api/]
    end
    
    subgraph Services [Capa Única de Servicios - src/services/]
        S1[appointments.ts]
        S2[patients.ts]
        S3[billing.ts]
        S4[telemedicine.ts]
        S5[ai.ts & stt/]
        S6[notifications.ts]
        S7[informes/]
        S8[geo.ts, storage.ts, cache.ts, auth.ts]
    end
    
    Controllers --> Services
    Services --> DB[(Supabase DB & Redis)]
```

### Reglas Clave:
1. **Controladores (`src/app/actions/` y `src/app/api/`):** Solo se encargan de autenticación HTTP/sesión, parseo Zod de inputs y formateo de respuestas JSON/Response. **Nunca deben tener queries SQL directas ni reglas de negocio inline.**
2. **Servicios (`src/services/`):** Contienen todas las reglas del dominio, cálculos, transformaciones y consultas a base de datos.
3. **Preparación para Contenedores (Docker):** Todas las funciones de `src/services/` se escriben como módulos puros o aceptan clientes inyectados (`admin: SupabaseClient`), permitiendo su extracción directa a contenedores Docker independientes en el futuro.

---

## 📚 Catálogo Completo: 13 Dominios Macros y 25 Sub-servicios Técnicos

A nivel de arquitectura global, la aplicación se compone de **13 Dominios de Negocio (Macro)** que internamente ejecutan **25 Sub-servicios Técnicos Aislables (Micro)**:

```mermaid
graph TD
    App[VetPlatform Platform Global Architecture] --> D1[1. Citas y Agenda - 3 Sub-servicios]
    App --> D2[2. Pacientes y Fichas - 3 Sub-servicios]
    App --> D3[3. Informes y Seguridad - 2 Sub-servicios]
    App --> D4[4. Motor Voz a Texto STT - 4 Sub-servicios]
    App --> D5[5. Inteligencia Artificial - 3 Sub-servicios]
    App --> D6[6. Telemedicina y Realtime - 4 Sub-servicios]
    App --> D7[7. Facturación y Tienda - 3 Sub-servicios]
    App --> D8[8. Notificaciones y Mail - 3 Sub-servicios]
    App --> D9[9. Geolocalización - 1 Sub-servicio]
    App --> D10[10. Almacenamiento - 1 Sub-servicio]
    App --> D11[11. Caché e Idempotencia - 1 Sub-servicio]
    App --> D12[12. Auth e Identidad - 2 Sub-servicios]
    App --> D13[13. Infraestructura BD - 1 Sub-servicio]
```

### Desglose Detallado por Dominio:

| Dominio Macro | Ubicación en Repo | Sub-servicios Técnicos Aislables (Micro) |
|---|---|---|
| 📅 **1. Citas & Agenda** | `src/services/appointments.service.ts` | **1.1 Appointments Core:** Reserva, cancelación, reprogramación y cierre RPC.<br>**1.2 Slots Calculator:** Calculador de disponibilidad por solapamientos de horario.<br>**1.3 Expiration Reconciler:** Reconciliador automático de citas vencidas. |
| 🐾 **2. Pacientes & Fichas** | `src/services/patient-hub.ts` & `src/services/patients.ts` | **2.1 Patient Hub:** Expediente clínico unificado de la mascota.<br>**2.2 Prescriptions Manager:** Emisión y firma de recetas médicas digitales.<br>**2.3 Vaccine Tracker:** Seguimiento y calendario de vacunas. |
| 🛡️ **3. Informes & Guardias** | `src/services/informes/` | **3.1 Medical Report Engine:** Generación y edición de informes clínicos.<br>**3.2 Clinical Security Guards:** 8 guardias de autorización vet-tutor e idempotencia. |
| 🎙️ **4. Motor STT (Voz a Texto)** | `src/services/stt/` | **4.1 Deepgram Transcriber:** Audio a texto streaming en tiempo real.<br>**4.2 VAD Silence Gate:** Detección de voz activa y supresión de silencios.<br>**4.3 Speaker Diarization:** Mapeo y separación de voz (Veterinario vs Tutor).<br>**4.4 Transcript Buffer:** Segmentación de oraciones y almacenamiento volátil. |
| 🤖 **5. Inteligencia Artificial** | `src/services/ai.ts` | **5.1 LLM Assistant Agent:** Chat interactivo con Google Gemini / OpenAI.<br>**5.2 Draft Report Generator:** Generador automático del borrador clínico post-consulta.<br>**5.3 Pet Content Recommender:** Recomendador de recetas nutricionales y tips. |
| 📹 **6. Telemedicina & Equipo** | `src/services/team.ts` & `src/services/telemedicine.ts` | **6.1 WebRTC & Jitsi Signaling:** Señalización de salas y tokens JWT.<br>**6.2 Call Presence Engine:** Monitoreo en vivo de presencia en la llamada.<br>**6.3 Direct Messaging & Team:** Chat directo vet-tutor y conexiones B2B entre veterinarios.<br>**6.4 GPS Live Tracker:** Ubicación GPS en vivo para visitas a domicilio. |
| 💳 **7. Facturación & Tienda** | `src/services/billing.ts` | **7.1 Payment Processor:** Procesamiento de cobros y checkout Stripe adaptativo.<br>**7.2 Invoice Generator:** Generación de recibos y facturas con secuencial anti-carrera.<br>**7.3 Medical Catalog & Store:** Catálogo de tarifas médicas e inventario. |
| ✉️ **8. Notificaciones & Mail** | `src/services/notifications.ts` | **8.1 Transactional Email Dispatcher:** Envíos por Resend.<br>**8.2 OTP & Verification Manager:** Emisión/validación de códigos OTP.<br>**8.3 In-App Notification Dispatcher:** Alertas in-app en tiempo real. |
| 📍 **9. Geolocalización** | `src/services/geo.ts` | **9.1 Haversine Distance Engine:** Cálculo de distancias en Km para visitas a domicilio. |
| 📁 **10. Almacenamiento & Archivos** | `src/services/storage.ts` | **10.1 Media & Document Vault:** Carga y descarga de imágenes y adjuntos. |
| ⚡ **11. Caché e Idempotencia** | `src/services/cache.ts` | **11.1 Redis & Server Cache:** Estado volátil, tokens efímeros e idempotencia. |
| 🔑 **12. Auth & Onboarding** | `src/services/onboarding.ts` & `src/services/auth.ts` | **12.1 Identity & Role Manager:** Sesiones, tokens RLS y roles.<br>**12.2 Vet Onboarding & Verification:** Verificación de colegiatura profesional y flujo de revisión de documentos. |
| 🗄️ **13. Infraestructura BD** | `scripts/` & `supabase/` | **13.1 Database Seed & Migration Engine:** Carga de datos iniciales y migraciones SQL. |`scripts/` & `supabase/` | **13.1 Database Seed & Migration Engine:** Carga de datos iniciales y migraciones SQL. |

---

## 🧪 Pruebas Unitarias y CI/CD Integrado

Todos los servicios cuentan con cobertura de pruebas unitarias ejecutadas mediante Vitest:

```bash
# Ejecutar todas las pruebas unitarias de los servicios en local
npm run test:run

# Verificación de tipos TypeScript
npx tsc --noEmit
```

### Automatización en GitHub Actions:
Los archivos `.github/workflows/deploy.yml` y `.github/workflows/ci.yml` garantizan que **ningún despliegue a producción se ejecute si alguna prueba unitaria o verificación de TypeScript falla**.
