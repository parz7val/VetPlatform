# Registro Maestro y Rastreador Centralizado de Bugs y Vulnerabilidades

> **Repositorio Principal:** `petfhans-platform`  
> **Total de Hallazgos Documentados:** `227`  
> **Estatus:** 🔴 Críticas (14) | 🟠 Altas (95) | 🟡 Medias (97) | 🟢 Bajas (21)  
> **Última Actualización:** 2026-09-26

Este documento consolida la totalidad de vulnerabilidades, fallas lógicas, bugs de concurrencia y violaciones de invariantes detectadas en todas las auditorías del proyecto, unificando identificadores para su rastreo, asignación y remediación mediante `agy-pilot`.

---

## 1. Resumen Ejecutivo por Dominio

| Dominio / Subsistema | Crítica | Alta | Media | Baja | Total | Fuente Original |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Pagos y Facturación** | 5 | 8 | 7 | 1 | **21** | `docs/reports/INFORME_auditoria_seguridad_ecosistema_pagos.md` |
| **Notificaciones, Citas y Outbox** | 1 | 24 | 22 | 1 | **48** | `docs/AUDITORIA_NOTIFICACIONES_TUTORES_VETERINARIOS.md` |
| **Agendado de Citas (Ciclo 1)** | 5 | 37 | 42 | 15 | **99** | `docs/reports/AUDITORIA_AGENDADO_CITAS_CICLO1.md` |
| **Agendado de Citas (Ciclo 2)** | 2 | 25 | 24 | 3 | **54** | `docs/reports/CUADRANTES_PENDIENTES_Y_HOJA_DE_RUTA.md` |
| **Cumplimiento Tiendas Móviles** | 1 | 1 | 0 | 0 | **2** | `docs/auditoria_movil_google_play_ios_app_store.md` |
| **Errores Silenciosos Asíncronos** | 0 | 0 | 2 | 1 | **3** | `docs/archive/audit_report.md` |
| **TOTAL CONSOLIDADO** | **14** | **95** | **97** | **21** | **227** | *Auditorías Unificadas* |

---

## 2. Prioridad de Remediación Rápida (P0: Vulnerabilidades Críticas)

Estas 14 vulnerabilidades presentan riesgo inmediato de pérdida financiera, corrupción de datos, caída catastrófica o bypass de autorización:

### 1. [PAY-SEC-19] Bypass Total P0: Upgrade Gratuito a Planes de Pago
- **Dominio:** Pagos y Facturación
- **Archivo Afectado:** `src/app/api/owner/plans/route.ts`
- **Detalle:** Bypass Total P0: Upgrade Gratuito a Planes de Pago
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/owner/plans/route.ts --rounds 5
  ```

### 2. [PAY-SEC-21] Pérdida Total de Pedidos ante 3D Secure (Cargo sin Orden)
- **Dominio:** Pagos y Facturación
- **Archivo Afectado:** `src/components/owner/store/StoreCheckoutModal.tsx`
- **Detalle:** Pérdida Total de Pedidos ante 3D Secure (Cargo sin Orden)
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/components/owner/store/StoreCheckoutModal.tsx --rounds 5
  ```

### 3. [PAY-SEC-01] Price Tampering (Monto/Divisa) en confirmPlanPayment
- **Dominio:** Pagos y Facturación
- **Archivo Afectado:** `src/services/owner/plans.service.ts`
- **Detalle:** Price Tampering (Monto/Divisa) en confirmPlanPayment
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/services/owner/plans.service.ts --rounds 5
  ```

### 4. [PAY-SEC-02] Replay Attack Ilimitado en Renovación de Planes
- **Dominio:** Pagos y Facturación
- **Archivo Afectado:** `src/services/owner/plans.service.ts`
- **Detalle:** Replay Attack Ilimitado en Renovación de Planes
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/services/owner/plans.service.ts --rounds 5
  ```

### 5. [PAY-SEC-16] Emisión de Credenciales de Video en Citas Impagas
- **Dominio:** Pagos y Facturación
- **Archivo Afectado:** `src/app/api/video/token/route.ts`
- **Detalle:** Emisión de Credenciales de Video en Citas Impagas
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/video/token/route.ts --rounds 5
  ```

### 6. [NOTIF-SEC-43] Eliminación indiscriminada y pérdida destructiva permanente de historial en conversation_messages durante el rollback de confirmación. Cuando el veterinario acepta una cita con ...
- **Dominio:** Notificaciones, Citas y Outbox
- **Archivo Afectado:** `src/app/api/vet/appointments/[id]/accept/route.ts`
- **Detalle:** Eliminación indiscriminada y pérdida destructiva permanente de historial en conversation_messages durante el rollback de confirmación. Cuando el veterinario acepta una cita con ...
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/vet/appointments/[id]/accept/route.ts --rounds 5
  ```

### 7. [STORE-SEC-01] Ausencia de autoservicio para eliminación completa de cuenta en apps móviles (Requisito estricto Apple App Store Guideline 5.1.1(v) y Google Play).
- **Dominio:** Cumplimiento Tiendas Móviles
- **Archivo Afectado:** `src/app/owner/profile/page.tsx`
- **Detalle:** Ausencia de autoservicio para eliminación completa de cuenta en apps móviles (Requisito estricto Apple App Store Guideline 5.1.1(v) y Google Play).
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/owner/profile/page.tsx --rounds 5
  ```

### 8. [APPT-SEC-25] Destrucción indiscriminada de datos reales por borrado masivo de citas en entorno sin aislamiento
- **Dominio:** Agendado de Citas (Ciclo 1)
- **Archivo Afectado:** `scripts/test-immediate-appointment-payment.ts`
- **Detalle:** Destrucción indiscriminada de datos reales por borrado masivo de citas en entorno sin aislamiento
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file scripts/test-immediate-appointment-payment.ts --rounds 5
  ```

### 9. [APPT-SEC-33] BOLA / IDOR crítico y bypass total de RLS en Supabase Storage mediante manipulación de path de archivo
- **Dominio:** Agendado de Citas (Ciclo 1)
- **Archivo Afectado:** `src/app/actions/conversations.ts`
- **Detalle:** BOLA / IDOR crítico y bypass total de RLS en Supabase Storage mediante manipulación de path de archivo
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/actions/conversations.ts --rounds 5
  ```

### 10. [APPT-SEC-66] Bypass total de pasarela de pago — citas inmediatas se insertan con status confirmed sin procesar cobro
- **Dominio:** Agendado de Citas (Ciclo 1)
- **Archivo Afectado:** `src/app/api/appointments/immediate/route.ts`
- **Detalle:** Bypass total de pasarela de pago — citas inmediatas se insertan con status confirmed sin procesar cobro
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/appointments/immediate/route.ts --rounds 5
  ```

### 11. [APPT-SEC-78] Supresión silenciosa de error en la consulta de citas existentes — si BD falla taken=null muestra todos los slots como libres
- **Dominio:** Agendado de Citas (Ciclo 1)
- **Archivo Afectado:** `src/app/api/appointments/slots/route.ts`
- **Detalle:** Supresión silenciosa de error en la consulta de citas existentes — si BD falla taken=null muestra todos los slots como libres
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/appointments/slots/route.ts --rounds 5
  ```

### 12. [APPT-SEC-83] Bypass total del bloqueo anti-acoso veterinario — retry_after=null en bloqueo definitivo salta la condición if
- **Dominio:** Agendado de Citas (Ciclo 1)
- **Archivo Afectado:** `src/app/api/care-requests/route.ts`
- **Detalle:** Bypass total del bloqueo anti-acoso veterinario — retry_after=null en bloqueo definitivo salta la condición if
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/care-requests/route.ts --rounds 5
  ```

### 13. [APPT-SEC-147] Supresión silenciosa de errores en la consulta de citas existentes
- **Dominio:** Agendado de Citas (Ciclo 2)
- **Archivo Afectado:** `src/app/api/appointments/slots/route.ts`
- **Detalle:** Supresión silenciosa de errores en la consulta de citas existentes
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/appointments/slots/route.ts --rounds 5
  ```

### 14. [APPT-SEC-154] **Brecha Anti-BOLA / IDOR crítico por concesión indebida de permisos en enlace**
- **Dominio:** Agendado de Citas (Ciclo 2)
- **Archivo Afectado:** `src/app/api/auth/link-invite/route.ts`
- **Detalle:** **Brecha Anti-BOLA / IDOR crítico por concesión indebida de permisos en enlace** 🔴
- **Comando de Remediación con `agy-pilot`:**
  ```bash
  agy-pilot audit --file src/app/api/auth/link-invite/route.ts --rounds 5
  ```

---

## 3. Matriz Completa y Buscador de Bugs (227 Hallazgos)

| ID Maestro | Ref Original | Dominio | Severidad | Archivo Afectado | Descripción del Fallo |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **PAY-SEC-19** | `SEC-19` | Pagos y Facturación | `CRITICA` | `src/app/api/owner/plans/route.ts` | Bypass Total P0: Upgrade Gratuito a Planes de Pago |
| **PAY-SEC-21** | `SEC-21` | Pagos y Facturación | `CRITICA` | `src/components/owner/store/StoreCheckoutModal.tsx` | Pérdida Total de Pedidos ante 3D Secure (Cargo sin Orden) |
| **PAY-SEC-01** | `SEC-01` | Pagos y Facturación | `CRITICA` | `src/services/owner/plans.service.ts` | Price Tampering (Monto/Divisa) en confirmPlanPayment |
| **PAY-SEC-02** | `SEC-02` | Pagos y Facturación | `CRITICA` | `src/services/owner/plans.service.ts` | Replay Attack Ilimitado en Renovación de Planes |
| **PAY-SEC-16** | `SEC-16` | Pagos y Facturación | `CRITICA` | `src/app/api/video/token/route.ts` | Emisión de Credenciales de Video en Citas Impagas |
| **PAY-SEC-03** | `SEC-03` | Pagos y Facturación | `ALTA` | `src/app/api/webhooks/payments/route.ts` | Fuga Permanente de Inventario en Reembolsos |
| **PAY-SEC-04** | `SEC-04` | Pagos y Facturación | `ALTA` | `src/app/api/webhooks/payments/route.ts` | Desincronización de Agenda en Reembolsos Stripe |
| **PAY-SEC-05** | `SEC-05` | Pagos y Facturación | `ALTA` | `src/app/api/webhooks/payments/route.ts` | Aceptación Ciega de Monto en Webhook de Citas |
| **PAY-SEC-06** | `SEC-06` | Pagos y Facturación | `ALTA` | `src/app/api/webhooks/payments/route.ts` | Cero Trazabilidad Contable / Evasión de Invoices |
| **PAY-SEC-07** | `SEC-07` | Pagos y Facturación | `ALTA` | `src/app/api/webhooks/payments/route.ts` | IDOR en Asignación de Perfil en Webhook |
| **PAY-SEC-11** | `SEC-11` | Pagos y Facturación | `ALTA` | `src/app/actions/billing.ts` | Ausencia de Rate Limit en Server Actions de Citas |
| **PAY-SEC-15** | `SEC-15` | Pagos y Facturación | `ALTA` | `src/components/owner/store/StoreCheckoutModal.tsx` | TOCTOU Carrito-Modal (Item Swap / Cargo sin orden) |
| **PAY-SEC-17** | `SEC-17` | Pagos y Facturación | `ALTA` | `src/app/api/webhooks/payments/route.ts` | Omisión Total de Disputas Bancarias (charge.dispute) |
| **PAY-SEC-08** | `SEC-08` | Pagos y Facturación | `MEDIA` | `src/app/api/webhooks/payments/route.ts` | Asignación Ciega de Planes Inactivos |
| **PAY-SEC-09** | `SEC-09` | Pagos y Facturación | `MEDIA` | `src/app/api/webhooks/payments/route.ts` | Omisión Silenciosa de Registro por Falta de vet_id |
| **PAY-SEC-12** | `SEC-12` | Pagos y Facturación | `MEDIA` | `src/services/billing/checkout.service.ts` | Facturas Pending Huérfanas tras Fallo de Red Stripe |
| **PAY-SEC-13** | `SEC-13` | Pagos y Facturación | `MEDIA` | `src/app/api/webhooks/payments/route.ts` | Cero Trazabilidad y Desajuste en Reembolsos Parciales |
| **PAY-SEC-14** | `SEC-14` | Pagos y Facturación | `MEDIA` | `src/services/billing/checkout.service.ts` | Condición de Carrera en invoice_number Consecutivo |
| **PAY-SEC-18** | `SEC-18` | Pagos y Facturación | `MEDIA` | `src/app/api/webhooks/payments/route.ts` | Retención de Facturas y Citas en checkout.session.expired |
| **PAY-SEC-20** | `SEC-20` | Pagos y Facturación | `MEDIA` | `src/app/api/owner/plans/route.ts` | Ausencia de Rate Limit en API de Planes |
| **PAY-SEC-10** | `SEC-10` | Pagos y Facturación | `BAJA` | `src/services/owner/checkout.service.ts` | 409 Replay en Reintentos Idempotentes de Red |
| **NOTIF-SEC-01** | `SEC-01` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/api/vet/appointments/[id]/accept/route.ts` | Falla de atomicidad y TOCTOU en la confirmación de cita (falsa confirmación ante condición de carrera): La consulta .update(...).eq('id', id).eq('status', 'pending') no incluy... |
| **NOTIF-SEC-02** | `SEC-02` | Notificaciones, Citas y Outbox | `MEDIA` | `src/app/api/vet/appointments/[id]/accept/route.ts` | Inconsistencia de control de acceso y código inalcanzable para rol 'superadmin': En la línea 28 se restringe el acceso de forma exclusiva a veterinarios (!['veterinarian'].incl... |
| **NOTIF-SEC-03** | `SEC-03` | Notificaciones, Citas y Outbox | `ALTA` | `src/hooks/useNotificationsHistory.ts` | Condición de carrera (Race Condition) y pérdida silenciosa de notificaciones en tiempo real durante la carga inicial. En useEffect se suscribe el canal Realtime de Supabase y en... |
| **NOTIF-SEC-04** | `SEC-04` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/conversations/groupMessages.ts` | Fusión errónea de mensajes de sistema con mensajes de usuario en la misma ráfaga (Burst Pollution & Identity Misstyling). En Petfhans, los mensajes de sistema automáticos (como ... |
| **NOTIF-SEC-05** | `SEC-05` | Notificaciones, Citas y Outbox | `MEDIA` | `src/hooks/useNotificationsHistory.ts` | Incumplimiento del invariante arquitectónico BFF de Petfhans por omisión de AbortController en peticiones asíncronas dentro de hooks/efectos. fetchAllNotifications realiza un fe... |
| **NOTIF-SEC-06** | `SEC-06` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/conversations/groupMessages.ts` | Fallo lógico en el cálculo de ventana temporal (closeInTime) ante timestamps no estrictamente crecientes. La expresión 'new Date(msg.created_at).getTime() - new Date(lastMsg.cre... |
| **NOTIF-SEC-07** | `SEC-07` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/email.ts` | Vulnerabilidad de inyección HTML (Email HTML Injection / Body Spoofing) en múltiples plantillas de correo. Las funciones sendNewMessageToOwnerEmail (línea 348), sendNewMessageTo... |
| **NOTIF-SEC-08** | `SEC-08` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/email.ts` | Excepción no controlada (TypeError) por invocación insegura de .split() sobre 'ownerName' en sendNewMessageToOwnerEmail. A diferencia de sendOtpEmail (línea 131), sendSupportReq... |
| **NOTIF-SEC-09** | `SEC-09` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/email.ts` | Fallo de inicialización con caída sincrónica (Missing API Key Crash) y omisión de manejo de errores en resend(). La función auxiliar 'function resend() { return new Resend(proce... |
| **NOTIF-SEC-10** | `SEC-10` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/informes/publish-record.ts` | Falso positivo de éxito (False Positive 200 OK) con pérdida permanente e irrecuperable de prescripciones clínicas ante fallo en insertPrescriptionForPublish. Cuando la inserción... |
| **NOTIF-SEC-11** | `SEC-11` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/informes/publish-record.ts` | Vulnerabilidad de Asignación Masiva (Mass Assignment) y riesgo de manipulación de tenant/autoría (BOLA/IDOR) por propagación no sanitizada de 'contentPatch' sobre el cliente con... |
| **NOTIF-SEC-12** | `SEC-12` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/informes/publish-record.ts` | Parámetro de navegación inválido en action_url ('tab=records') para las notificaciones RECORD_PUBLISHED y PRESCRIPTION_READY. En el frontend del tutor (OwnerPetView y hook useOw... |
| **NOTIF-SEC-13** | `SEC-13` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/informes/publish-record.ts` | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) y enmascaramiento de errores 500 en falsos 404 (Not Found). Si la consulta inicial a medical_record... |
| **NOTIF-SEC-14** | `SEC-14` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/utils/date.ts` | Truncamiento defectuoso de formato de hora mediante .slice(0, 5) ante horas con segundos y un solo dígito (formato H:MM:SS, e.g. '9:00:00'), generando cadenas malformadas con do... |
| **NOTIF-SEC-15** | `SEC-15` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/utils/date.ts` | Falso positivo en la detección de husos horarios divergentes debido a la discrepancia de relleno numérico (padding) entre cleanTime (sin pad, e.g. '9:00') y userTime ('09:00', g... |
| **NOTIF-SEC-16** | `SEC-16` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/utils/date.ts` | Fuga de la zona horaria del servidor datacenter (UTC) e inducción de error de hidratación en React (SSR Hydration Mismatch) por resolución incondicional de Intl.DateTimeFormat()... |
| **NOTIF-SEC-17** | `SEC-17` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/video-call.ts` | Generación de URLs relativas rotas ante ausencia de variable de entorno o URLs malformadas con doble barra ante trailing slash (//), sumado a la falta de sanitización/codificaci... |
| **NOTIF-SEC-18** | `SEC-18` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/appointments/creation.service.ts` | Ausencia de validación de rol veterinario sobre el perfil de destino (BOLA / Broken Role Verification). En el paso 2, el servicio consulta el perfil mediante 'admin.from('profil... |
| **NOTIF-SEC-19** | `SEC-19` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/appointments/creation.service.ts` | Fuga de candado distribuido en Redis y denegación de servicio en agenda (Unreleased Distributed Lock DoS). Para citas de tipo 'programada', se adquiere el bloqueo con 'acquireAp... |
| **NOTIF-SEC-20** | `SEC-20` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/appointments/creation.service.ts` | Secuestro de cita confirmada por reutilización idempotente defectuosa (False Idempotent Reuse of Confirmed Appointments). La consulta de deduplicación busca citas recientes en e... |
| **NOTIF-SEC-21** | `SEC-21` | Notificaciones, Citas y Outbox | `MEDIA` | `src/services/appointments/creation.service.ts` | Desincronización temporal entre persistencia en base de datos y eventos de Transactional Outbox en citas inmediatas. En las líneas 63-64, solo se sobreescribe la fecha y hora po... |
| **NOTIF-SEC-22** | `SEC-22` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/appointments/cancellation.service.ts` | Condición de carrera (TOCTOU) y emisión de reembolsos ilegítimos por omisión de filtro de estado en la mutación de cancelación. En 'cancelAppointment', la validación de estado s... |
| **NOTIF-SEC-23** | `SEC-23` | Notificaciones, Citas y Outbox | `MEDIA` | `src/services/appointments/cancellation.service.ts` | Penalización reputacional huérfana y duplicada ante fallo de persistencia de cancelación. En 'cancelAppointment', si un veterinario cancela una cita confirmada, se invoca 'incre... |
| **NOTIF-SEC-24** | `SEC-24` | Notificaciones, Citas y Outbox | `MEDIA` | `src/services/appointments/cancellation.service.ts` | Denegación indebida de cancelación para tutores con rol 'veterinarian' o 'clinic_admin' (Flawed Role-Coupled Ownership Check). La condición de pertenencia 'const isOwner = profi... |
| **NOTIF-SEC-25** | `SEC-25` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/outbox/handlers.ts` | Falso positivo de entrega y pérdida silenciosa permanente de emails transaccionales al omitir la verificación de errores del SDK de Resend. El método resend.emails.send() no arr... |
| **NOTIF-SEC-26** | `SEC-26` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/outbox/handlers.ts` | Vulnerabilidad de inyección HTML y suplantación de identidad (Email HTML Injection / Body Spoofing) en correos transaccionales. En handleAppointmentCreated, los campos del paylo... |
| **NOTIF-SEC-27** | `SEC-27` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/outbox/outbox.service.ts` | Inanición y orfandad permanente de eventos por ausencia de mecanismo de expiración o recuperación de bloqueos en estado 'processing'. processOutboxEvents reclama atómicamente ev... |
| **NOTIF-SEC-28** | `SEC-28` | Notificaciones, Citas y Outbox | `MEDIA` | `src/services/outbox/outbox.service.ts` | Falso fallo de encolamiento en queueOutboxEvent al utilizar un cliente autenticado debido a asimetría de RLS y uso de RETURNING id. El contrato de queueOutboxEvent indica que de... |
| **NOTIF-SEC-29** | `SEC-29` | Notificaciones, Citas y Outbox | `MEDIA` | `src/services/outbox/handlers.ts` | Enrutamiento defectuoso de URL de acción (action_url) y falta de notificación bivalente en handleAppointmentCancelled. La dirección de navegación se calcula mediante 'p.cancelle... |
| **NOTIF-SEC-30** | `SEC-30` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/api/consultations/[id]/draft/stream/route.ts` | Fuga de credenciales secretas de Google Gemini hacia OpenAI e interrupción del servicio (DoS) por violación del contrato arquitectónico en la delegación a streamAIProvider. Cuan... |
| **NOTIF-SEC-31** | `SEC-31` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/api/owner/notifications/route.ts` | Caída del servidor no controlada (Unhandled Exception Crash / HTTP 500) ante cuerpos de petición vacíos, inválidos o nulos en PATCH debido a la ausencia de bloque try/catch y fa... |
| **NOTIF-SEC-32** | `SEC-32` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/api/owner/notifications/route.ts` | Falso positivo de éxito (False Positive 200 OK) y confirmación engañosa de actualización en notificaciones inexistentes o de otros usuarios (Anti-BOLA / IDOR Verification Failur... |
| **NOTIF-SEC-33** | `SEC-33` | Notificaciones, Citas y Outbox | `MEDIA` | `src/app/api/owner/notifications/route.ts` | Ausencia de validación de formato UUID en parámetros de entrada (id), provocando error de sintaxis en PostgreSQL (código 22P02) y fugando errores 500 Internal Server Error ant... |
| **NOTIF-SEC-34** | `SEC-34` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/api/vet/appointments/[id]/accept/route.ts` | Destrucción masiva de historial de mensajes (Data Destruction / Unintended Cascading Deletion) durante el rollback de confirmación en conversación preexistente. Si la actualizac... |
| **NOTIF-SEC-35** | `SEC-35` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/owner/appointments/page.tsx` | Fuga de datos entre inquilinos (Cross-Tenant Data Leakage / Brecha Anti-BOLA) por consulta no aislada en join con 'pets' usando createAdminClient(). La página utiliza el cliente... |
| **NOTIF-SEC-36** | `SEC-36` | Notificaciones, Citas y Outbox | `ALTA` | `src/app/owner/notifications/NotificationsHistoryClient.tsx` | Vulnerabilidad de redirección abierta (Open Redirect / CWE-601) mediante bypass de prefijo con barra invertida en notif.action_url. La validación 'notif.action_url.startsWith("/... |
| **NOTIF-SEC-37** | `SEC-37` | Notificaciones, Citas y Outbox | `MEDIA` | `src/app/owner/appointments/page.tsx` | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) e inducción de estado falso en la UI. La lectura de appointmentsRes.data ignora appointmentsRes.err... |
| **NOTIF-SEC-38** | `SEC-38` | Notificaciones, Citas y Outbox | `MEDIA` | `src/app/owner/notifications/NotificationsHistoryClient.tsx` | Incumplimiento del estándar temporal unificado (petfhans-temporal-dates) y riesgo de renderizado de 'Invalid Date' en la interfaz. El componente formatea notif.created_at median... |
| **NOTIF-SEC-39** | `SEC-39` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/knowledge/schema.ts` | Pérdida silenciosa de datos (Data Overwrite / Truncation) y elusión de validación en updateVersionSchema por herencia de .default('') al invocar .partial(). En versionContentSch... |
| **NOTIF-SEC-40** | `SEC-40` | Notificaciones, Citas y Outbox | `ALTA` | `src/lib/knowledge/schema.ts` | Vulnerabilidad de Cross-Site Scripting Almacenado (Stored XSS) por admisión de esquemas URI arbitrarios y ejecutables (javascript:) en sourceUrlField. La validación utiliza únic... |
| **NOTIF-SEC-41** | `SEC-41` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/notifications/insert.ts` | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) y pérdida inadvertida de notificaciones en lote en insertNotifications. La consulta admin.from('pro... |
| **NOTIF-SEC-42** | `SEC-42` | Notificaciones, Citas y Outbox | `MEDIA` | `src/lib/notifications/insert.ts` | Caída no controlada del llamador (Unhandled Exception Crash) por omisión de bloque try/catch en insertNotifications. Mientras que insertNotification implementa un bloque try/cat... |
| **NOTIF-SEC-43** | `SEC-43` | Notificaciones, Citas y Outbox | `CRITICA` | `src/app/api/vet/appointments/[id]/accept/route.ts` | Eliminación indiscriminada y pérdida destructiva permanente de historial en conversation_messages durante el rollback de confirmación. Cuando el veterinario acepta una cita con ... |
| **NOTIF-SEC-44** | `SEC-44` | Notificaciones, Citas y Outbox | `MEDIA` | `src/app/api/vet/appointments/[id]/accept/route.ts` | Sobrescritura destructiva de metadata y omisión silenciosa de errores en la reactivación de conversaciones preexistentes. Al localizar una conversación existente (existingConv),... |
| **NOTIF-SEC-45** | `SEC-45` | Notificaciones, Citas y Outbox | `BAJA` | `src/app/owner/notifications/NotificationsHistoryClient.tsx` | Incumplimiento del invariante SSOT de formato temporal y riesgo de renderizado defectuoso de fecha. En lugar de utilizar la utilidad centralizada formatDateTime(notif.created_at... |
| **NOTIF-SEC-46** | `SEC-46` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/appointments/creation.service.ts` | Omisión de la columna 'timezone' en la consulta del perfil del veterinario ('vetProfile'), forzando invariablemente el huso horario a 'Europe/Madrid' y descalibrando validacione... |
| **NOTIF-SEC-47** | `SEC-47` | Notificaciones, Citas y Outbox | `ALTA` | `src/services/appointments/creation.service.ts` | Bypass de horarios de atención ('start_time'/'end_time') y autorización cruzada indebida de servicios entre turnos distintos en 'clinic_schedules'. En la validación de servicios... |
| **NOTIF-SEC-48** | `SEC-48` | Notificaciones, Citas y Outbox | `MEDIA` | `src/services/appointments/cancellation.service.ts` | Omisión de notificación de cancelación al veterinario ante cancelaciones administrativas ejecutadas por rol 'superadmin'. En 'cancelAppointment', la determinación del destinatar... |
| **STORE-SEC-01** | `SEC-01` | Cumplimiento Tiendas Móviles | `CRITICA` | `src/app/owner/profile/page.tsx` | Ausencia de autoservicio para eliminación completa de cuenta en apps móviles (Requisito estricto Apple App Store Guideline 5.1.1(v) y Google Play). |
| **STORE-SEC-02** | `SEC-02` | Cumplimiento Tiendas Móviles | `ALTA` | `src/services/billing/checkout.service.ts` | Bypass potencial de comisiones de tiendas de aplicaciones si se utiliza Stripe Web en contenido consumido digitalmente en apps móviles. |
| **ASYNC-01** | `ERR-01` | Errores Silenciosos Asíncronos | `MEDIA` | `src/app/admin/AdminDashboardClient.tsx` | Stripe Configuration Fetch Failure con captura silenciosa de excepciones que oculta fallos de conectividad con pasarela. |
| **ASYNC-02** | `ERR-02` | Errores Silenciosos Asíncronos | `MEDIA` | `src/app/vet/(protected)/invitations/new/page.tsx` | Vet Pets Fetch Failure: promesa sin manejo de rechazo que puede dejar a la UI en estado de carga infinita. |
| **ASYNC-03** | `ERR-03` | Errores Silenciosos Asíncronos | `BAJA` | `src/components/video/WebRTCRoom.tsx` | Rating Submission Failure: silenciamiento de fallo de persistencia de valoración en citas concluidas. |
| **APPT-SEC-01** | `SEC-01` | Agendado de Citas (Ciclo 1) | `ALTA` | `e2e-tests/appointment-video.spec.ts` | Credenciales de autenticación en texto plano hardcodeadas directamente en el archivo de pruebas E2E |
| **APPT-SEC-02** | `SEC-02` | Agendado de Citas (Ciclo 1) | `MEDIA` | `e2e-tests/appointment-video.spec.ts` | Uso de locator.selectOption() incompatible con la arquitectura de componentes UI del proyecto |
| **APPT-SEC-03** | `SEC-03` | Agendado de Citas (Ciclo 1) | `MEDIA` | `e2e-tests/appointment-video.spec.ts` | Bloqueo por timeout indefinido al esperar evento popup (page.waitForEvent) sin límite temporal explícito |
| **APPT-SEC-04** | `SEC-04` | Agendado de Citas (Ciclo 1) | `BAJA` | `e2e-tests/appointment-video.spec.ts` | Omisión de fallback en la selección de método de pago durante el flujo de agendado en E2E |
| **APPT-SEC-05** | `SEC-05` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/pentest-in-process.ts` | Falso positivo crítico por aserción binaria estricta ante respuestas HTTP ambiguas en script de pentest |
| **APPT-SEC-06** | `SEC-06` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/pentest-in-process.ts` | Ceguera de auditoría por discrepancia de método HTTP y paso de parámetros incorrecto en prueba de pentest |
| **APPT-SEC-07** | `SEC-07` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/pentest-in-process.ts` | Carga útil incompatible en la prueba de ataque de temporización (timing attack) del script de pentest |
| **APPT-SEC-08** | `SEC-08` | Agendado de Citas (Ciclo 1) | `BAJA` | `scripts/pentest-in-process.ts` | Clasificación errónea como WARN ante excepciones de cookies() no relacionadas con el escenario de pentest |
| **APPT-SEC-09** | `SEC-09` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/pentest-suite.mts` | Falso positivo crítico y ceguera de autenticación en la prueba de control de acceso del pentest suite |
| **APPT-SEC-10** | `SEC-10` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/pentest-suite.mts` | Ceguera total de auditoría y bypass incondicional de aserción en suite de pentest automatizada |
| **APPT-SEC-11** | `SEC-11` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/pentest-suite.mts` | Falso negativo crítico en la validación de control de acceso para escenarios de autorización cruzada |
| **APPT-SEC-12** | `SEC-12` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/pentest-suite.mts` | Falso negativo y clasificación errónea en la verificación de Path Traversal en el pentest suite |
| **APPT-SEC-13** | `SEC-13` | Agendado de Citas (Ciclo 1) | `BAJA` | `scripts/pentest-suite.mts` | Falso reporte de mitigación frente a Mass Assignment al evaluar un endpoint con validación Zod estricta |
| **APPT-SEC-14** | `SEC-14` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/pentest-suite.ts` | Falso positivo de mitigación DoS/Rate Limit por evaluación sobre mock en lugar de implementación real |
| **APPT-SEC-15** | `SEC-15` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/pentest-suite.ts` | Ceguera de autenticación, supresión de fallos y emisión de estado PASS incorrecto en pentest suite .ts |
| **APPT-SEC-16** | `SEC-16` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/pentest-suite.ts` | Corrupción de respuesta en el helper get() por lectura de stream duplicado (body already consumed) |
| **APPT-SEC-17** | `SEC-17` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/pentest-suite.ts` | Inconsistencia de telemetría por doble inserción de estado y supresión de errores en pentest suite .ts |
| **APPT-SEC-18** | `SEC-18` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/perf-ddos-tests.ts` | Aserción incondicional (PASS hardcodeado) y supresión de auditoría en test de rate limiting DDoS |
| **APPT-SEC-19** | `SEC-19` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/perf-ddos-tests.ts` | Falso negativo crítico y validación ciega de rechazo de payloads malformados en test de estrés |
| **APPT-SEC-20** | `SEC-20` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/perf-ddos-tests.ts` | Inversión semántica de errores y falso negativo en la simulación de carga concurrente del DDoS test |
| **APPT-SEC-21** | `SEC-21` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/perf-ddos-tests.ts` | Supresión de fallos y degradación inapropiada a WARN en la suite de pruebas de rendimiento DDoS |
| **APPT-SEC-22** | `SEC-22` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/perf-ddos-tests.ts` | Ceguera de auditoría por sanitización de la cabecera Host en la prueba de Host Header Injection |
| **APPT-SEC-23** | `SEC-23` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/perf-ddos-tests.ts` | Discrepancia de clave de caché entre llamadas cold y warm por manejo inconsistente de parámetros |
| **APPT-SEC-24** | `SEC-24` | Agendado de Citas (Ciclo 1) | `BAJA` | `scripts/perf-ddos-tests.ts` | Ceguera de aserción en el benchmark de latencia por omisión de verificación del cuerpo de respuesta |
| **APPT-SEC-25** | `SEC-25` | Agendado de Citas (Ciclo 1) | `CRITICA` | `scripts/test-immediate-appointment-payment.ts` | Destrucción indiscriminada de datos reales por borrado masivo de citas en entorno sin aislamiento |
| **APPT-SEC-26** | `SEC-26` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/test-immediate-appointment-payment.ts` | Falso positivo crítico y supresión de fallos de aserción en CI/CD del test de pago inmediato |
| **APPT-SEC-27** | `SEC-27` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/test-immediate-appointment-payment.ts` | Ceguera de aserción sobre la respuesta HTTP del Webhook y supresión de errores en script de test |
| **APPT-SEC-28** | `SEC-28` | Agendado de Citas (Ciclo 1) | `BAJA` | `scripts/test-immediate-appointment-payment.ts` | Validación diferida de variables de entorno críticas y ausencia de early-fail en script de test de pago |
| **APPT-SEC-29** | `SEC-29` | Agendado de Citas (Ciclo 1) | `ALTA` | `scripts/setup-stripe-policies.ts` | Supresión silenciosa de excepciones y emisión de código de salida exitoso ante fallos en setup Stripe |
| **APPT-SEC-30** | `SEC-30` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/setup-stripe-policies.ts` | Configuración defectuosa de Webhook para Stripe Connect al omitir eventos críticos de cuenta conectada |
| **APPT-SEC-31** | `SEC-31` | Agendado de Citas (Ciclo 1) | `MEDIA` | `scripts/setup-stripe-policies.ts` | Ceguera ante webhooks deshabilitados o con drift de eventos en entorno de producción Stripe |
| **APPT-SEC-32** | `SEC-32` | Agendado de Citas (Ciclo 1) | `BAJA` | `scripts/setup-stripe-policies.ts` | Fuga y exposición de secreto criptográfico STRIPE_WEBHOOK_SECRET en logs de consola del script |
| **APPT-SEC-33** | `SEC-33` | Agendado de Citas (Ciclo 1) | `CRITICA` | `src/app/actions/conversations.ts` | BOLA / IDOR crítico y bypass total de RLS en Supabase Storage mediante manipulación de path de archivo |
| **APPT-SEC-34** | `SEC-34` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/actions/conversations.ts` | Oráculo de enumeración de existencia de mensajes privados (Information Disclosure side-channel) |
| **APPT-SEC-35** | `SEC-35` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/actions/conversations.ts` | Ausencia de validación de tipo y acotamiento de rango en el parámetro de paginación de mensajes |
| **APPT-SEC-36** | `SEC-36` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/agent/chat/route.ts` | Inyección indirecta de prompt (Indirect Prompt Injection) por interpolación de datos de usuario sin sanitizar |
| **APPT-SEC-37** | `SEC-37` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/agent/chat/route.ts` | Excepción no controlada y denegación de servicio (DoS) por ausencia de try-catch en handler de chat |
| **APPT-SEC-38** | `SEC-38` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/agent/chat/route.ts` | Omisión del control de permisos dinámicos (db_permissions) en la validación del agente de chat |
| **APPT-SEC-39** | `SEC-39` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/admin/cleanup-drafts/route.ts` | Vulnerabilidad a ataques de temporización (Timing Attack) en la validación del token de administración |
| **APPT-SEC-40** | `SEC-40` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/admin/cleanup-drafts/route.ts` | Fuga de información sensible del esquema y motor de base de datos en respuesta de error HTTP |
| **APPT-SEC-41** | `SEC-41` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/admin/toggle-tester/__tests__/route.test.ts` | Ceguera de auditoría (Test Blindness) y falso positivo de cobertura en test de toggle de tester |
| **APPT-SEC-42** | `SEC-42` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/__tests__/call.security.test.ts` | Colisión de identidades y ceguera de prueba en el mock de perfiles de la suite de seguridad de llamadas |
| **APPT-SEC-43** | `SEC-43` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/__tests__/call.security.test.ts` | Ceguera de aserción y falso positivo de mitigación ante transición de estado inválida en test de seguridad |
| **APPT-SEC-44** | `SEC-44` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/__tests__/rate.security.test.ts` | Ceguera de aserción (Assertion Blindness) en la persistencia de calificaciones — test de seguridad incompleto |
| **APPT-SEC-45** | `SEC-45` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts` | Ceguera de aserción y omisión de verificación de persistencia en test de transición de estado |
| **APPT-SEC-46** | `SEC-46` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts` | Ceguera de aserción superficial en la mutación de estado (Shallow Assertion) en test de seguridad |
| **APPT-SEC-47** | `SEC-47` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts` | Omisión de aserción de no-mutación en pruebas de prevención de escalada de estado en test de seguridad |
| **APPT-SEC-48** | `SEC-48` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts` | Colisión de identidades en el mock de perfiles y evasión de efectos secundarios en test de transición |
| **APPT-SEC-49** | `SEC-49` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/call/route.ts` | Bypass de facturación y cierre transaccional incompleto al finalizar llamada de video sin cobro real |
| **APPT-SEC-50** | `SEC-50` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/call/route.ts` | Ruptura de máquina de estados y orfandad de sesión activa por bypass de validación en call route |
| **APPT-SEC-51** | `SEC-51` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Sobrescritura incondicional de started_at y reseteo de temporizador en reconexión a llamada activa |
| **APPT-SEC-52** | `SEC-52` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Transición inválida de sesión active a rejected en action: reject sin validar estado previo |
| **APPT-SEC-53** | `SEC-53` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Falso positivo de penalización por abandono temprano (isEarlyTermination) por lógica de umbral incorrecta |
| **APPT-SEC-54** | `SEC-54` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Ausencia de validación de modalidad y estado de la cita al invocar acciones de llamada de video |
| **APPT-SEC-55** | `SEC-55` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/call/route.ts` | Supresión silenciosa de error en RPC close_appointment_transaction sin propagación ni alerta |
| **APPT-SEC-56** | `SEC-56` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/rate/route.ts` | El método GET expone incondicionalmente todas las calificaciones sin verificar propiedad o rol del solicitante |
| **APPT-SEC-57** | `SEC-57` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/rate/route.ts` | En el método POST se ejecuta comment?.trim() sin validar previamente que el campo exista y sea string |
| **APPT-SEC-58** | `SEC-58` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/rate/route.ts` | Validación permisiva de rating susceptible a Type Confusion por aceptar valores fuera de rango [1-5] |
| **APPT-SEC-59** | `SEC-59` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/appointments/[id]/rate/route.ts` | Oráculo de enumeración de recursos (IDOR / BOLA side-channel) por mensajes de error diferenciados en rate |
| **APPT-SEC-60** | `SEC-60` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/route.ts` | Fallo crítico en notificaciones in-app y PubSub por selección incorrecta de targetProfileId en PATCH |
| **APPT-SEC-61** | `SEC-61` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/route.ts` | Bypass de detección de colisiones de concurrencia (TOCTOU) por omisión del lock de Redis en reprogramación |
| **APPT-SEC-62** | `SEC-62` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/[id]/route.ts` | Bypass de lógica de dominio en cancelación por veterinario — evasión de penalización por cancelación tardía |
| **APPT-SEC-63** | `SEC-63` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/route.ts` | Pérdida silenciosa de datos en actualización de notas por falsa idempotencia en PATCH de notas internas |
| **APPT-SEC-64** | `SEC-64` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/[id]/route.ts` | Inyección de contenido HTML / Email Spoofing en correos transaccionales de cancelación de cita |
| **APPT-SEC-65** | `SEC-65` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/appointments/[id]/route.ts` | Infracción de gobernanza temporal — generación de timestamps con zona horaria del servidor en lugar de UTC |
| **APPT-SEC-66** | `SEC-66` | Agendado de Citas (Ciclo 1) | `CRITICA` | `src/app/api/appointments/immediate/route.ts` | Bypass total de pasarela de pago — citas inmediatas se insertan con status confirmed sin procesar cobro |
| **APPT-SEC-67** | `SEC-67` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/immediate/route.ts` | Caída no controlada del servidor (Unhandled Exception Crash / HTTP 500) por ausencia de try-catch global |
| **APPT-SEC-68** | `SEC-68` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/immediate/route.ts` | Falla de control de acceso y autorización por auto-agendamiento — tutor puede agendarse como vet de sí mismo |
| **APPT-SEC-69** | `SEC-69` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/immediate/route.ts` | Desincronización de modalidad e inserción de valores no sanitizados en cita inmediata |
| **APPT-SEC-70** | `SEC-70` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/active-call/route.ts` | Mutación de estado en método HTTP GET mediante promesa flotante (void admin.from().update()) sin await ni catch |
| **APPT-SEC-71** | `SEC-71` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/active-call/route.ts` | Ceguera de llamadas activas para veterinarios en su faceta de tutor — filtro de rol incompleto |
| **APPT-SEC-72** | `SEC-72` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/route.ts` | Control de acceso insuficiente (Anti-BOLA) en la comprobación de owner_id — verificación débil en POST |
| **APPT-SEC-73** | `SEC-73` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/route.ts` | Ausencia de validación de rol veterinario sobre el perfil de destino en creación de cita |
| **APPT-SEC-74** | `SEC-74` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/route.ts` | Vulnerabilidad de Inyección HTML en correos electrónicos (Email HTML Injection) — reason interpolado sin escapar |
| **APPT-SEC-75** | `SEC-75` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/route.ts` | Denegación de servicio lógica por rechazo sistemático de citas innecesario en validación de disponibilidad |
| **APPT-SEC-76** | `SEC-76` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/route.ts` | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) en consultas de appointments |
| **APPT-SEC-77** | `SEC-77` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/appointments/route.ts` | Truncamiento defectuoso de formato temporal mediante (appointment).startTime.split() — pérdida de precisión |
| **APPT-SEC-78** | `SEC-78` | Agendado de Citas (Ciclo 1) | `CRITICA` | `src/app/api/appointments/slots/route.ts` | Supresión silenciosa de error en la consulta de citas existentes — si BD falla taken=null muestra todos los slots como libres |
| **APPT-SEC-79** | `SEC-79` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/slots/route.ts` | Detección de solapamiento defectuosa para veterinarios con turnos partidos — ventana de colisión invisible |
| **APPT-SEC-80** | `SEC-80` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/slots/route.ts` | Omisión del estado reschedule_pending en el filtro de citas activas — slots ocupados aparecen libres |
| **APPT-SEC-81** | `SEC-81` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/appointments/slots/__tests__/slots.test.ts` | Prueba unitaria quebrada por dependencia temporal rígida (Time Bomb) — test falla después de fecha hardcodeada |
| **APPT-SEC-82** | `SEC-82` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/appointments/slots/route.ts` | Violación del protocolo SSOT de fechas (petfhans-temporal-dates) — manipulación de fechas sin dayjs/UTC |
| **APPT-SEC-83** | `SEC-83` | Agendado de Citas (Ciclo 1) | `CRITICA` | `src/app/api/care-requests/route.ts` | Bypass total del bloqueo anti-acoso veterinario — retry_after=null en bloqueo definitivo salta la condición if |
| **APPT-SEC-84** | `SEC-84` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/care-requests/[id]/route.ts` | Desincronización de asignación clínica (pets.assigned_vet_id) y bypass de lógica de asignación veterinaria |
| **APPT-SEC-85** | `SEC-85` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/care-requests/[id]/route.ts` | Vulnerabilidad de Inyección HTML en correos transaccionales — datos de usuario interpolados sin escapar en HTML |
| **APPT-SEC-86** | `SEC-86` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/care-requests/[id]/route.ts` | Inconsistencia de control de acceso y código muerto inalcanzable en manejo de solicitudes de atención |
| **APPT-SEC-87** | `SEC-87` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/care-requests/route.ts` | Caída del servidor no controlada (Unhandled Exception Crash / HTTP 500) en handler de care-requests |
| **APPT-SEC-88** | `SEC-88` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/care-requests/route.ts` | Violación de directiva Anti-BOLA y fuga de información mediante oracle de enumeración en care-requests GET |
| **APPT-SEC-89** | `SEC-89` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/care-requests/[id]/route.ts` | Silenciamiento de fallos en base de datos (Silent Error Swallowing) en actualización de care-request |
| **APPT-SEC-90** | `SEC-90` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/care-requests/route.ts` | Fuga de huso horario del servidor datacenter en mensaje de límite de solicitudes de atención |
| **APPT-SEC-91** | `SEC-91` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/consultations/[id]/confirm/route.ts` | Suplantación de identidad médica y corrupción de autoría clínica — vet_id usa profile.id del superadmin en lugar de appt.vet_id |
| **APPT-SEC-92** | `SEC-92` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/consultations/[id]/confirm/route.ts` | Consolidación prematura de borradores en estado transitorio (generating) — race condition en confirmación |
| **APPT-SEC-93** | `SEC-93` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/consultations/[id]/confirm/route.ts` | Pérdida de atomicidad y silenciamiento de errores en la transición de estado de consulta médica |
| **APPT-SEC-94** | `SEC-94` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/consultations/[id]/confirm/route.ts` | Silenciamiento de errores de base de datos (Silent Error Swallowing) en confirmación de consulta |
| **APPT-SEC-95** | `SEC-95` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/consultations/[id]/confirm/route.ts` | Omisión de la columna booking_id en la inserción de medical_records durante confirmación de consulta |
| **APPT-SEC-96** | `SEC-96` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/consultations/[id]/draft/route.ts` | Bypass del guardián de inmutabilidad sticky en PATCH mediante campo force_unlock no autenticado |
| **APPT-SEC-97** | `SEC-97` | Agendado de Citas (Ciclo 1) | `ALTA` | `src/app/api/consultations/[id]/draft/route.ts` | Condición de carrera TOCTOU en PATCH donde un guardado automático puede sobreescribir edición manual |
| **APPT-SEC-98** | `SEC-98` | Agendado de Citas (Ciclo 1) | `MEDIA` | `src/app/api/consultations/[id]/draft/route.ts` | Omisión de validación del estado del ciclo de vida de la cita (status) al guardar borrador de consulta |
| **APPT-SEC-99** | `SEC-99` | Agendado de Citas (Ciclo 1) | `BAJA` | `src/app/api/consultations/[id]/draft/route.ts` | Entrada sin validación de longitud ni cardinalidad en fallbackEntries del borrador de consulta |
| **APPT-SEC-105** | `SEC-105` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-in-process.ts` | Falso negativo y bypass de aserción en la verificación de Path Traversal |
| **APPT-SEC-106** | `SEC-106` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-in-process.ts` | Supresión de fallos de seguridad y degradación inapropiada a WARN |
| **APPT-SEC-107** | `SEC-107` | Agendado de Citas (Ciclo 2) | `MEDIA` | `scripts/pentest-in-process.ts` | Ceguera de auditoría y falso reporte de mitigación frente a Prompt Injection |
| **APPT-SEC-108** | `SEC-108` | Agendado de Citas (Ciclo 2) | `MEDIA` | `scripts/pentest-in-process.ts` | Supresión incondicional de fallos y degradación a WARN ante canales inseguros |
| **APPT-SEC-109** | `SEC-109` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-suite.mts` | Supresión de fallos en CI/CD y falso positivo de salud por enmascaramiento de errores |
| **APPT-SEC-110** | `SEC-110` | Agendado de Citas (Ciclo 2) | `MEDIA` | `scripts/pentest-suite.mts` | Falso negativo y evaluación defectuosa de control de acceso BOLA/IDOR |
| **APPT-SEC-111** | `SEC-111` | Agendado de Citas (Ciclo 2) | `MEDIA` | `scripts/pentest-suite.mts` | Ceguera de auditoría y falso reporte de mitigación de Timing Attacks |
| **APPT-SEC-112** | `SEC-112` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-suite.mts` | Falso negativo crítico en Test 13 por degradación a WARN ante ausencia de autenticación |
| **APPT-SEC-113** | `SEC-113` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-suite.ts` | Ceguera de auditoría y falso negativo crítico en la verificación de rate limit |
| **APPT-SEC-114** | `SEC-114` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-suite.ts` | Ceguera total de auditoría y falso negativo en la detección de inyecciones SQL |
| **APPT-SEC-115** | `SEC-115` | Agendado de Citas (Ciclo 2) | `MEDIA` | `scripts/pentest-suite.ts` | Ceguera de auditoría en la validación de token de video (Test 8) |
| **APPT-SEC-116** | `SEC-116` | Agendado de Citas (Ciclo 2) | `BAJA` | `scripts/pentest-suite.ts` | Falso reporte de mitigación frente a Mass Assignment (Test 9) |
| **APPT-SEC-117** | `SEC-117` | Agendado de Citas (Ciclo 2) | `MEDIA` | `scripts/pentest-suite.ts` | Carga útil incompatible y omisión de parámetros requeridos (attempts) |
| **APPT-SEC-118** | `SEC-118` | Agendado de Citas (Ciclo 2) | `ALTA` | `scripts/pentest-suite.ts` | Evasión del código de salida de error (process.exit(1)) y emisión de PASS engañoso |
| **APPT-SEC-119** | `SEC-119` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/actions/__tests__/notifications.test.ts` | Defecto en mock de BD (mockAdmin.update) y ceguera de prueba de persistencia |
| **APPT-SEC-120** | `SEC-120` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/actions/appointments.ts` | Asimetría en la invalidación de caché y omisión sistemática de revalidación |
| **APPT-SEC-121** | `SEC-121` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/actions/appointments.ts` | Omisión de invalidación de caché cruzada para el rol veterinario |
| **APPT-SEC-122** | `SEC-122` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/actions/patients.ts` | Vulnerabilidad de Path Traversal e Invalidación Arbitraria de Caché |
| **APPT-SEC-123** | `SEC-123` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/actions/schedules.ts` | **Denegación de Servicio (DoS) por bucle infinito en cálculo de turnos** 🔴 |
| **APPT-SEC-124** | `SEC-124` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/actions/patients.ts` | Autorización de Rol Rota y Confusión de Identidad entre tutor y veterinario |
| **APPT-SEC-125** | `SEC-125` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/actions/patients.ts` | Violación sistemática de restricción de integridad de base de datos |
| **APPT-SEC-126** | `SEC-126` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/ai/transcription-token/route.ts` | Fallo crítico en la capa de caché de tokens de transcripción DeepGram |
| **APPT-SEC-127** | `SEC-127` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/call/route.ts` | Secuestro y desestabilización de llamada activa (Concurrent Active Call Hijack) |
| **APPT-SEC-128** | `SEC-128` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/call/route.ts` | Bypass de facturación y auto-completado unilateral de cita por el solicitante |
| **APPT-SEC-129** | `SEC-129` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/call/route.ts` | Reinicio destructivo de la marca de tiempo de inicio (started_at) |
| **APPT-SEC-130** | `SEC-130` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Bloqueo permanente y orfandad de la cita ante finalización legítima |
| **APPT-SEC-131** | `SEC-131` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Supresión cruzada de notificaciones de llamada entrante entre citas simultáneas |
| **APPT-SEC-132** | `SEC-132` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/call/route.ts` | Ausencia de validación de modalidad y estado de la cita en acción de llamada |
| **APPT-SEC-133** | `SEC-133` | Agendado de Citas (Ciclo 2) | `BAJA` | `src/app/api/appointments/[id]/call/route.ts` | Degradación indebida de sesión activa a rechazada |
| **APPT-SEC-134** | `SEC-134` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/rate/route.ts` | Denegación indebida de calificación y consulta para tutores con rol múltiple |
| **APPT-SEC-135** | `SEC-135` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/rate/route.ts` | Caída no controlada del servidor (Unhandled Exception Crash / HTTP 500) |
| **APPT-SEC-136** | `SEC-136` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/rate/route.ts` | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) |
| **APPT-SEC-137** | `SEC-137` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/route.ts` | Denegación indebida de control y cancelación de cita para tutores |
| **APPT-SEC-138** | `SEC-138` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/route.ts` | Ocultamiento silencioso de errores de base de datos en cancelación |
| **APPT-SEC-139** | `SEC-139` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/route.ts` | Falso positivo de entrega y silenciamiento inadvertido de errores |
| **APPT-SEC-140** | `SEC-140` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/route.ts` | Omisión del despacho de notificación in-app para el tutor ante la cancelación |
| **APPT-SEC-141** | `SEC-141` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/video-presence/route.ts` | Ceguera y supresión de notificaciones entre citas distintas |
| **APPT-SEC-142** | `SEC-142` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/[id]/video-presence/route.ts` | Corrupción de integridad: mutación arbitraria de citas físicas a virtuales |
| **APPT-SEC-143** | `SEC-143` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/video-presence/route.ts` | Inconsistencia de control de acceso y bloqueo del rol observador |
| **APPT-SEC-144** | `SEC-144` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/[id]/video-presence/route.ts` | Violación de clave foránea PostgreSQL (error 23503) no manejada (Crash HTTP 500) |
| **APPT-SEC-145** | `SEC-145` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/route.ts` | Inyección forzada de null en columnas con restricción NOT NULL (assigned_vet_id) |
| **APPT-SEC-146** | `SEC-146` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/route.ts` | Pérdida de correos transaccionales por promesas flotantes (Floating Promises sin await) |
| **APPT-SEC-147** | `SEC-147` | Agendado de Citas (Ciclo 2) | `CRITICA` | `src/app/api/appointments/slots/route.ts` | Supresión silenciosa de errores en la consulta de citas existentes |
| **APPT-SEC-148** | `SEC-148` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/slots/__tests__/slots.test.ts` | Acoplamiento temporal por fecha estática pasada (Time Bomb) |
| **APPT-SEC-149** | `SEC-149` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/slots/route.ts` | Cálculo erróneo de solapamiento por herencia arbitraria de sched |
| **APPT-SEC-150** | `SEC-150` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/slots/route.ts` | **Bucle infinito y bloqueo total del event loop de Node.js (DoS Crítico)** 🔴 |
| **APPT-SEC-151** | `SEC-151` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/appointments/slots/route.ts` | Omisión del tiempo de descanso (buffer_minutes) en el fin del turno |
| **APPT-SEC-152** | `SEC-152` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/appointments/slots/route.ts` | Validación regex laxa de date en Zod que admite fechas inexistentes |
| **APPT-SEC-153** | `SEC-153` | Agendado de Citas (Ciclo 2) | `BAJA` | `src/app/api/appointments/slots/route.ts` | Mutación de estado en BD (reconcileExpiredAppointments) dentro de método GET |
| **APPT-SEC-154** | `SEC-154` | Agendado de Citas (Ciclo 2) | `CRITICA` | `src/app/api/auth/link-invite/route.ts` | **Brecha Anti-BOLA / IDOR crítico por concesión indebida de permisos en enlace** 🔴 |
| **APPT-SEC-155** | `SEC-155` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/auth/link-invite/route.ts` | Silenciamiento de error en la persistencia de invalidación de invitación |
| **APPT-SEC-156** | `SEC-156` | Agendado de Citas (Ciclo 2) | `ALTA` | `src/app/api/auth/link-invite/route.ts` | Quema destructiva irreversible de invitaciones para roles profesionales |
| **APPT-SEC-157** | `SEC-157` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/auth/link-invite/route.ts` | Caída no controlada del manejador de ruta (Unhandled Exception Crash) |
| **APPT-SEC-158** | `SEC-158` | Agendado de Citas (Ciclo 2) | `MEDIA` | `src/app/api/auth/link-invite/route.ts` | Inconsistencia de estado y atomicidad rota por operaciones secuenciales |

---

## 4. Guía Operativa para Reparar los Bugs con `agy-pilot`

Para reparar de forma controlada cada grupo de bugs sin generar regresiones:

### A. Reparar por Dominio Completo (Bucle de Convergencia)
```bash
# Para el Ecosistema de Pagos (PAY-SEC-01 a PAY-SEC-21):
agy-pilot converge --repo . --filter "checkout,payment,stripe,plan" --memory-file docs/reports/INFORME_auditoria_seguridad_ecosistema_pagos.md

# Para Notificaciones, Citas y Outbox (NOTIF-SEC-01 a NOTIF-SEC-48):
agy-pilot converge --repo . --filter "notification,outbox,appointments" --memory-file docs/AUDITORIA_NOTIFICACIONES_TUTORES_VETERINARIOS.md

# Para Agendado de Citas y Consultas (APPT-SEC-01 a APPT-SEC-158):
agy-pilot converge --repo . --filter "appointments,appointment,slots" --memory-file docs/reports/AUDITORIA_AGENDADO_CITAS_CICLO1.md

# Para el Registro Maestro Completo (todos los 227 bugs):
agy-pilot converge --repo . --memory-file docs/reports/REGISTRO_MAESTRO_DE_BUGS_Y_VULNERABILIDADES.md
```

### B. Reparar un Archivo Crítico Puntual (Bucle de Agotamiento)
```bash
# Reparar por ejemplo la aceptación de citas (NOTIF-SEC-43):
agy-pilot audit --file src/app/api/vet/appointments/[id]/accept/route.ts --rounds 5

# Reparar el bypass de slots de citas (APPT-SEC-78 / APPT-SEC-147):
agy-pilot audit --file src/app/api/appointments/slots/route.ts --rounds 5

# Reparar bypass de pasarela en citas inmediatas (APPT-SEC-66):
agy-pilot audit --file src/app/api/appointments/immediate/route.ts --rounds 5
```

### C. Barrido Continuo con Corrección Automática
```bash
agy-pilot sweep --repo . --filter "services" --scanner flash --verifier claude
```
