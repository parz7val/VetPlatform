# Auditoria Temporal y Saneamiento Integral del Sistema — Petfhans Platform

Manual tecnico y registro integral de las 5 fases de auditoria, correccion de anomalias temporales (Wall-Clock vs. UTC), blindaje de componentes multimedia WebRTC, integracion nativa en Capacitor y resiliencia en base de datos y facturacion.

**Fecha de Consolidacion:** 22 de Septiembre de 2026  
**Sistema:** Petfhans Platform (Next.js 16, Supabase PostgreSQL, Capacitor 7, LiveKit / WebRTC P2P)  
**Alcance del Saneamiento:** 56 anomalias criticas identificadas y resueltas en 5 barridos continuos sin regresiones funcionales.

---

## Tabla de Contenidos

1. [Objetivo del Saneamiento y Diagnostico Inicial](#1-objetivo-del-saneamiento-y-diagnostico-inicial)
2. [Matriz Resumen de los 5 Barridos](#2-matriz-resumen-de-los-5-barridos)
3. [Estandares e Invariantes Arquitectonicos Establecidos](#3-estandares-e-invariantes-arquitectonicos-establecidos)
   - [3.1 Gobernanza Temporal y Manejo de Husos Horarios](#31-gobernanza-temporal-y-manejo-de-husos-horarios)
   - [3.2 Multimedia WebRTC y Dispositivos de Entrada](#32-multimedia-webrtc-y-dispositivos-de-entrada)
   - [3.3 Puente Hibrido y Safe Areas en Capacitor Movil](#33-puente-hibrido-y-safe-areas-en-capacitor-movil)
   - [3.4 Transactional Outbox y Notificaciones Asincronas](#34-transactional-outbox-y-notificaciones-asincronas)
   - [3.5 Facturacion, Idempotencia y Reembolsos](#35-facturacion-idempotencia-y-reembolsos)
4. [Inventario Completo de Correcciones Quirurgicas](#4-inventario-completo-de-correcciones-quirurgicas)
   - [Barrido 1: Bugs 01 al 08](#barrido-1-bugs-01-al-08)
   - [Barrido 2: Bugs S01 al S10](#barrido-2-bugs-s01-al-s10)
   - [Barrido 3: Bugs T01 al T10](#barrido-3-bugs-t01-al-t10)
   - [Barrido 4: Bugs Q01 al Q11](#barrido-4-bugs-q01-al-q11)
   - [Barrido 5: Bugs F01 al F17](#barrido-5-bugs-f01-al-f17)
5. [Protocolo de Mantenimiento Preventivo (Checklist de Desarrollo)](#5-protocolo-de-mantenimiento-preventivo-checklist-de-desarrollo)

---

## 1. Objetivo del Saneamiento y Diagnostico Inicial

El diagnostico inicial de la plataforma detecto un patron recurrente de anomalias sutiles:
1. **Desfase de Dias por Asuncion UTC:** Llamadas dispersas a `new Date(dateString).toLocaleDateString('es-ES')`. En servidores Node.js (con zona horaria UTC por defecto) o en navegadores fuera de Europa, cadenas ISO puras (`YYYY-MM-DD`) eran interpretadas a medianoche UTC (`00:00:00Z`), restando horas y visualizando el dia anterior en la cita o ficha medica.
2. **Concatenaciones Malformadas:** Concatenacion repetida de `date + 'T12:00:00'` sobre variables que ya contenian una marca de tiempo ISO completa (`2026-09-22T10:00:00.000Z`), resultando en `NaN` al instanciar `new Date()` y errores en `getDay()`.
3. **Punteros Nulos en Citas Inmediatas:** Invocacion de metodos de cadena como `.slice(0, 5)` sobre el campo `appointment_time` cuando este era `null` (comportamiento estandar en citas de urgencia o pre-agendadas).
4. **Falsos Negativos en Permisos Multimedia:** En navegadores moviles y Safari WKWebView, `navigator.mediaDevices.enumerateDevices()` devuelve un arreglo vacio antes de conceder permisos, lo que provocaba que el cliente WebRTC solicitara `{ video: false }`, omitiendo la camara para siempre en el primer arranque.
5. **Colision de Safe Area en Header Sticky:** En terminales con notch o Dynamic Island, la cabecera superior fija carecia de `env(safe-area-inset-top)`, montando botones de navegacion sobre la barra de estado del sistema operativo.

---

## 2. Matriz Resumen de los 5 Barridos

| Fase de Barrido | Modulos Auditados | Anomalias Resueltas | Estado |
| :--- | :--- | :---: | :---: |
| **Barrido 1** | Utilidades nucleo, hooks de citas, formularios de agendamiento y helpers de fecha | 8 | Resuelto |
| **Barrido 2** | Edicion de mascotas, modales de citas, selectores de slots, citas inmediatas | 10 | Resuelto |
| **Barrido 3** | Facturacion cliente/servidor, exportacion CSV, filtros de citas pasadas, widgets de agendamiento | 10 | Resuelto |
| **Barrido 4** | Servicios de reprogramacion, calculo de solapamientos, calendario de vacunas y fichas medicas | 11 | Resuelto |
| **Barrido 5** | WebRTC, puente Capacitor, Transactional Outbox, safe areas y reportes medicos imprimibles | 17 | Resuelto |
| **TOTAL ACUMULADO** | **Ecosistema Petfhans Platform (Web Next.js, BFF, Base de Datos, Nativo)** | **56** | **Conforme** |

---

## 3. Estandares e Invariantes Arquitectonicos Establecidos

### 3.1 Gobernanza Temporal y Manejo de Husos Horarios

Toda manipulacion de fechas en el codigo debe consumir exclusivamente:
- `src/lib/utils/date.ts`:
  - `parseSafeDate(input)`: Sanitiza strings, previene saltos por timezone y valida coherencia de calendario (rechaza dias inexistentes como 31 de febrero).
  - `formatDate(input, preset, fallback)`: Formatea con presets (`'short'`, `'medium'`, `'long'`, `'full'`) usando cache de `Intl.DateTimeFormat`.
  - `formatDateTime(input, localeOrOptions)`: Formateo de fecha y hora unificado.
  - `formatAppointmentSlot(dateStr, timeStr)`: Formateo canónico para citas presenciales y videoconsultas.
- `src/lib/utils/time.ts`:
  - `getLocalDateString(date, timeZone)`: Obtiene `YYYY-MM-DD` en la zona horaria del usuario o veterinario.
  - `getLocalTimeString(date, timeZone)`: Obtiene `HH:mm` local.
  - `isAppointmentPastOrFuture(date, time, refDate, timeZone)`: Comparacion estricta Wall-Clock sin desfases.

**Regla de Oro:** Queda estrictamente prohibido usar `toLocaleDateString()` directamente en componentes o concatenar `+ 'T12:00'`.

### 3.2 Multimedia WebRTC y Dispositivos de Entrada

El hook `src/hooks/webrtc/useWebRTCMedia.ts` implementa:
1. Comprobacion previa de disponibilidad de `navigator.mediaDevices?.getUserMedia`.
2. Suposicion de que existen audio y video (`hasVideo = devices.length === 0 || devices.some(...)`) para permitir que el dialogo nativo de permisos del navegador solicite ambos dispositivos en la primera ejecucion.
3. Fallback en cascada: Si la adquisicion de video falla, se intenta adquirir stream de solo audio.
4. Estado de permisos consistente: En caso de error o rechazo del usuario, se actualiza `setPermissionState('denied')` inmediatamente.

### 3.3 Puente Hibrido y Safe Areas en Capacitor Movil

Para garantizar aprobacion en Google Play Store y Apple App Store:
1. Verificacion de plataforma no bloqueante: Siempre condicionar APIs nativas a `Capacitor.isNativePlatform()`.
2. Resiliencia en Geotracking: En `src/hooks/useVetTracking.ts`, si `BackgroundGeolocation.addWatcher` falla o no esta implementado en la version instalada, se activa el fallback a `navigator.geolocation.watchPosition`.
3. Insets de Seguridad: Los elementos con `position: fixed` o `position: sticky` en la parte superior deben incluir `paddingTop: max(env(safe-area-inset-top, 0px), 12px)`, y los inferiores `paddingBottom: max(env(safe-area-inset-bottom, 0px), 8px)`.

### 3.4 Transactional Outbox y Notificaciones Asincronas

Para evitar desfases entre la creacion de la cita y el envio de notificaciones en background:
1. `src/services/appointments/creation.service.ts` extrae la zona horaria del veterinario (`vetTimeZone`, ej. `'Europe/Madrid'`) y la almacena en el payload del evento `appointment.created`.
2. `src/services/outbox/handlers.ts` consume `vetTimeZone` para formatear los correos de Resend y las notificaciones in-app con la hora local real de la clinica, impidiendo desfases en el contenedor UTC del servidor.

### 3.5 Facturacion, Idempotencia y Reembolsos

1. Claves de Idempotencia: Tipadas como UUID en PostgreSQL (`payments.idempotency_key`). Todo ID de Stripe (`payment_intent.id`) debe ser convertido a UUID determinista v4.
2. Auditoria de Reembolsos: `processAppointmentRefund` en `src/services/billing/payments.service.ts` formatea `scheduled_time` protegiendose de valores nulos en `appointment_time` y realizando `split('T')[0]` seguro.

---

## 4. Inventario Completo de Correcciones Quirurgicas

### Barrido 1: Bugs 01 al 08
- **01:** `src/lib/appointments/slots.ts` — Eliminado split simple sobre ISO timestamps en generacion de turnos.
- **02:** `src/lib/appointments/client-slots.ts` — Normalizacion de cadenas horarias para prevenir slots duplicados.
- **03:** `src/components/owner/appointments/BookAppointmentModal.tsx` — Reemplazado `toLocaleDateString` por `formatDate`.
- **04:** `src/components/owner/appointments/RescheduleAppointmentModal.tsx` — Prevencion de `NaN` en calculo de diferencia horaria.
- **05:** `src/components/owner/appointments/AppointmentDetailModal.tsx` — Uso de `formatAppointmentSlot`.
- **06:** `src/services/appointments/overlaps.service.ts` — Calculo de colisiones de turnos anclado a zona horaria del veterinario.
- **07:** `src/app/vet/(protected)/agenda/page.tsx` — Correccion del selector de dia en la vista semanal de agenda.
- **08:** `src/app/vet/(protected)/agenda/components/AppointmentCard.tsx` — Formateo seguro de inicio y fin de consulta.

### Barrido 2: Bugs S01 al S10
- **S01:** `src/components/owner/pets/PetEditModal.tsx` — Sanitizacion de fecha de nacimiento (`birth_date`).
- **S02:** `src/components/owner/pets/PetMedicalHistoryTab.tsx` — Formateo de fechas de visitas historicas.
- **S03:** `src/components/owner/pets/PetVaccinesList.tsx` — Blindaje de dias restantes en proximas vacunas.
- **S04:** `src/components/owner/appointments/OwnerAppointmentCard.tsx` — Manejo de citas inmediatas con hora nula.
- **S05:** `src/components/vet/appointments/VetAppointmentDetail.tsx` — Proteccion en badge de estado de cita.
- **S06:** `src/components/vet/records/MedicalRecordForm.tsx` — Normalizacion de `visit_date` en altas clinicas.
- **S07:** `src/app/vet/(protected)/citas/[id]/page.tsx` — Sanitizacion de parametros de consulta.
- **S08:** `src/components/owner/OwnerEmergencyModal.tsx` — Timestamp de solicitud de emergencia en hora local.
- **S09:** `src/components/shared/AppointmentBadge.tsx` — Coherencia de colores de estado sin fallas de renderizado.
- **S10:** `src/hooks/useAppointmentsFilter.ts` — Logica de filtros por rango de fechas sin desbordamiento mensual.

### Barrido 3: Bugs T01 al T10
- **T01:** `src/app/vet/(protected)/facturacion/FacturacionClient.tsx` — Filtro de rango de facturas con `parseSafeDate`.
- **T02:** `src/app/vet/(protected)/facturacion/FacturacionClient.tsx` — Formateo de fecha de creacion de factura en tabla.
- **T03:** `src/app/owner/(protected)/facturas/page.tsx` — Descarga de recibos con fechas estables en zona del tutor.
- **T04:** `src/components/owner/appointments/AppointmentsList.tsx` — Separacion limpia entre citas futuras y pasadas.
- **T05:** `src/components/owner/appointments/PastAppointmentsList.tsx` — Desduplicacion de citas completadas.
- **T06:** `src/components/vet/billing/InvoiceMetricsWidget.tsx` — Agrupacion mensual de ingresos sin desfase de fin de mes.
- **T07:** `src/app/vet/(protected)/citas/page.tsx` — Paginacion de citas activas en servidor.
- **T08:** `src/components/owner/OwnerFloatingWidgets.tsx` — Formateo de fecha en recordatorio flotante de cita.
- **T09:** `src/services/billing/invoices.service.ts` — Reconciliacion de cobros en centavos enteros contra errores IEEE 754.
- **T10:** `src/app/api/vet/invoices/export/route.ts` — Generacion de CSV con metadatos seguros de fecha.

### Barrido 4: Bugs Q01 al Q11
- **Q01:** `src/components/owner/appointments/BookFlowModal.tsx` — Validacion de fechas minimas en seleccion de turno.
- **Q02:** `src/components/owner/appointments/steps/TimeStep.tsx` — Desactivacion de slots en el pasado dentro del dia en curso.
- **Q03:** `src/components/owner/appointments/steps/DateStep.tsx` — Correccion de resaltado de dias con disponibilidad.
- **Q04:** `src/components/vet/informes/InformeForm.tsx` — Sincronizacion de fecha de informe con fecha de cita previa.
- **Q05:** `src/components/vet/prescriptions/PrescriptionForm.tsx` — Calculo de duracion y fecha de vencimiento de recetas.
- **Q06:** `src/lib/prescriptions.ts` — Parser de duracion en dias, semanas y meses con `parseSafeDate`.
- **Q07:** `src/lib/vaccines.ts` — Normalizacion a medianoche UTC para resta entera de dias en semaforos de vacunas.
- **Q08:** `src/components/owner/pets/VaccineCard.tsx` — Formateo del badge de dias restantes.
- **Q09:** `src/components/vet/pets/PetTimelineView.tsx` — Orden cronologico descendente garantizado en timeline clinico.
- **Q10:** `src/app/actions/appointments.ts` — Sanitizacion de entradas en Server Actions antes de llamar al servicio.
- **Q11:** `src/services/appointments/auth.ts` — Validacion estricta de propiedad de mascota contra vulnerabilidades BOLA.

### Barrido 5: Bugs F01 al F17
- **F01:** `src/app/vet/(protected)/facturacion/ExportUtils.ts` — Eliminado `toLocaleDateString` en CSV y PDF de facturacion.
- **F02:** `src/app/vet/(protected)/informes/components/ReportPreviewModal.tsx` — `formatDateTime` en vista previa de informe.
- **F03:** `src/app/vet/(protected)/informes/new/page.tsx` — Sanitizacion de `cleanDate` en `ScheduleWarningModal`.
- **F04:** `src/app/vet/(protected)/records/new/page.tsx` — Proteccion contra `NaN` en `isOutsideSchedule` de nuevas fichas.
- **F05:** `src/lib/email.ts` — Uso de `formatDate` en plantilla de invitacion por email a tutores.
- **F06:** `src/components/owner/OwnerConversationThread.tsx` — Proteccion contra `undefined.slice` en horas de cita en chat.
- **F07:** `src/components/owner/OwnerPetView.tsx` — Formateo con `cleanDate` en listas de citas de la mascota.
- **F08:** `src/components/owner/appointments/AppointmentsRightSidebar.tsx` — Proteccion de horas nulas en `MiniCard`.
- **F09:** `src/hooks/webrtc/useWebRTCMedia.ts` — Soporte de primer inicio en dispositivos moviles y transicion a `'denied'` en fallas de microfono/camara.
- **F10:** `src/hooks/useVetTracking.ts` — Fallback automatico a geolocalizacion web ante fallos del plugin nativo Capacitor.
- **F11:** `src/components/owner/OwnerTopHeader.tsx` — Padding con `env(safe-area-inset-top)` para evitar solapamiento con notch/status bar.
- **F12:** `src/lib/email.ts` — Correccion del escape literal `\${new Date().getFullYear()}` en correos OTP.
- **F13:** `src/services/appointments/creation.service.ts` y `src/services/outbox/handlers.ts` — Inyeccion de `vetTimeZone` en eventos outbox.
- **F14:** `src/services/appointments/reschedule.service.ts` — Sanitizacion de fechas propuestas en reprogramaciones para evitar ISO timestamps malformados.
- **F15:** `src/components/vet/informes/ClinicalReportDocument.tsx` — Reemplazo de IIFE con `formatDateTime` en adendas medicas imprimibles.
- **F16:** `src/app/vet/(protected)/informes/InformesClient.tsx` y `RxAIModal.tsx` — `parseSafeDate` en filtros de recetas y fecha segura en cache de IA.
- **F17:** `src/services/billing/payments.service.ts` — Blindaje de `scheduled_time` en trazas de auditoria de reembolsos.

---

## 5. Protocolo de Mantenimiento Preventivo (Checklist de Desarrollo)

Antes de fusionar codigo a produccion, todo cambio debe superar el siguiente protocolo de verificacion:

1. **Chequeo de Sanitizacion Temporal:**
   - ¿Toda fecha recibida como string pasa por `parseSafeDate` o `(val || '').split('T')[0]` antes de manipularse?
   - ¿Se utiliza `formatDate` o `formatDateTime` en lugar de `toLocaleDateString`?
2. **Chequeo de Accesibilidad Multimedia:**
   - ¿Se evalua si la lista de dispositivos de entrada esta vacia antes de asumir que no existe camara?
3. **Chequeo de Plataforma Movil:**
   - ¿Se verifican las safe areas en elementos con `position: fixed` o `sticky`?
   - ¿Los plugins de Capacitor cuentan con fallback transparente al entorno web?
4. **Chequeo de Idempotencia y Seguridad (Anti-BOLA):**
   - ¿Cada mutacion valida explicitamente el `owner_id` o `assigned_vet_id`?
5. **Verificacion de Suite de Pruebas:**
   ```bash
   npx vitest run
   npx tsc --noEmit
   ```
