# HOJA DE RUTA Y REGISTRO DE CUADRANTES — AUDITORÍA AGY-PILOT
## Módulo de Agendado de Citas (`petfhans-platform`)

**Fecha de corte:** 2026-09-25  
**Estado de la auditoría:** Pausada a petición del usuario tras completar **Q26**.  
**Herramienta:** `agy-pilot converge` (Scanner: `gemini-3.8-flash-high`, Verifier: `gemini-3.1-pro-high` en failover)  
**Alcance total:** 396 archivos interconectados en el grafo de impacto (17 tablas SQL compartidas, 5 fronteras externas).  
**Partición total:** 239 cuadrantes (~350 líneas máx por cuadrante).  

---

## 1. Resumen Ejecutivo de Ejecución

| Métrica | Valor |
|---|---|
| **Cuadrantes Auditados** | **26 cuadrantes** (Q01 a Q26) |
| **Cuadrantes Limpios / Convergidos** | Q01, Q05, Q06, Q09, Q11, Q12, Q13, Q14, Q19, Q23, Q24, Q25, Q26 |
| **Cuadrantes No Testeados (Pendientes)** | **213 cuadrantes** (Q27 a Q239) |
| **Bugs Preexistentes (Ciclo 1)** | 99 hallazgos documentados (`SEC-01` a `SEC-99`) en `AUDITORIA_AGENDADO_CITAS_CICLO1.md` |
| **Nuevos Hallazgos Confirmados (Ciclo 2)** | **54 hallazgos** (`SEC-105` a `SEC-158`) |
| **Hitos de Convergencia alcanzados** | Q23, Q24, Q25 y Q26 terminaron **LIMPIOS** (sin nuevos bugs tras aplicar la memoria previa). |

---

## 2. Nuevos Hallazgos Confirmados en esta Sesión (Ciclo 2, Q01–Q26)

| ID | Severidad | Archivo | Descripción |
|---|---|---|---|
| **SEC-105** | ALTA | `scripts/pentest-in-process.ts` | Falso negativo y bypass de aserción en la verificación de Path Traversal |
| **SEC-106** | ALTA | `scripts/pentest-in-process.ts` | Supresión de fallos de seguridad y degradación inapropiada a WARN |
| **SEC-107** | MEDIA | `scripts/pentest-in-process.ts` | Ceguera de auditoría y falso reporte de mitigación frente a Prompt Injection |
| **SEC-108** | MEDIA | `scripts/pentest-in-process.ts` | Supresión incondicional de fallos y degradación a WARN ante canales inseguros |
| **SEC-109** | ALTA | `scripts/pentest-suite.mts` | Supresión de fallos en CI/CD y falso positivo de salud por enmascaramiento de errores |
| **SEC-110** | MEDIA | `scripts/pentest-suite.mts` | Falso negativo y evaluación defectuosa de control de acceso BOLA/IDOR |
| **SEC-111** | MEDIA | `scripts/pentest-suite.mts` | Ceguera de auditoría y falso reporte de mitigación de Timing Attacks |
| **SEC-112** | ALTA | `scripts/pentest-suite.mts` | Falso negativo crítico en Test 13 por degradación a WARN ante ausencia de autenticación |
| **SEC-113** | ALTA | `scripts/pentest-suite.ts` | Ceguera de auditoría y falso negativo crítico en la verificación de rate limit |
| **SEC-114** | ALTA | `scripts/pentest-suite.ts` | Ceguera total de auditoría y falso negativo en la detección de inyecciones SQL |
| **SEC-115** | MEDIA | `scripts/pentest-suite.ts` | Ceguera de auditoría en la validación de token de video (Test 8) |
| **SEC-116** | BAJA | `scripts/pentest-suite.ts` | Falso reporte de mitigación frente a Mass Assignment (Test 9) |
| **SEC-117** | MEDIA | `scripts/pentest-suite.ts` | Carga útil incompatible y omisión de parámetros requeridos (`attempts`) |
| **SEC-118** | ALTA | `scripts/pentest-suite.ts` | Evasión del código de salida de error (`process.exit(1)`) y emisión de PASS engañoso |
| **SEC-119** | ALTA | `src/app/actions/__tests__/notifications.test.ts` | Defecto en mock de BD (`mockAdmin.update`) y ceguera de prueba de persistencia |
| **SEC-120** | MEDIA | `src/app/actions/appointments.ts` | Asimetría en la invalidación de caché y omisión sistemática de revalidación |
| **SEC-121** | MEDIA | `src/app/actions/appointments.ts` | Omisión de invalidación de caché cruzada para el rol veterinario |
| **SEC-122** | ALTA | `src/app/actions/patients.ts` | Vulnerabilidad de Path Traversal e Invalidación Arbitraria de Caché |
| **SEC-123** | ALTA | `src/app/actions/schedules.ts` | **Denegación de Servicio (DoS) por bucle infinito en cálculo de turnos** 🔴 |
| **SEC-124** | ALTA | `src/app/actions/patients.ts` | Autorización de Rol Rota y Confusión de Identidad entre tutor y veterinario |
| **SEC-125** | MEDIA | `src/app/actions/patients.ts` | Violación sistemática de restricción de integridad de base de datos |
| **SEC-126** | ALTA | `src/app/api/ai/transcription-token/route.ts` | Fallo crítico en la capa de caché de tokens de transcripción DeepGram |
| **SEC-127** | ALTA | `src/app/api/appointments/[id]/call/route.ts` | Secuestro y desestabilización de llamada activa (Concurrent Active Call Hijack) |
| **SEC-128** | ALTA | `src/app/api/appointments/[id]/call/route.ts` | Bypass de facturación y auto-completado unilateral de cita por el solicitante |
| **SEC-129** | ALTA | `src/app/api/appointments/[id]/call/route.ts` | Reinicio destructivo de la marca de tiempo de inicio (`started_at`) |
| **SEC-130** | MEDIA | `src/app/api/appointments/[id]/call/route.ts` | Bloqueo permanente y orfandad de la cita ante finalización legítima |
| **SEC-131** | MEDIA | `src/app/api/appointments/[id]/call/route.ts` | Supresión cruzada de notificaciones de llamada entrante entre citas simultáneas |
| **SEC-132** | MEDIA | `src/app/api/appointments/[id]/call/route.ts` | Ausencia de validación de modalidad y estado de la cita en acción de llamada |
| **SEC-133** | BAJA | `src/app/api/appointments/[id]/call/route.ts` | Degradación indebida de sesión activa a rechazada |
| **SEC-134** | ALTA | `src/app/api/appointments/[id]/rate/route.ts` | Denegación indebida de calificación y consulta para tutores con rol múltiple |
| **SEC-135** | MEDIA | `src/app/api/appointments/[id]/rate/route.ts` | Caída no controlada del servidor (Unhandled Exception Crash / HTTP 500) |
| **SEC-136** | MEDIA | `src/app/api/appointments/[id]/rate/route.ts` | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) |
| **SEC-137** | ALTA | `src/app/api/appointments/[id]/route.ts` | Denegación indebida de control y cancelación de cita para tutores |
| **SEC-138** | MEDIA | `src/app/api/appointments/[id]/route.ts` | Ocultamiento silencioso de errores de base de datos en cancelación |
| **SEC-139** | MEDIA | `src/app/api/appointments/[id]/route.ts` | Falso positivo de entrega y silenciamiento inadvertido de errores |
| **SEC-140** | MEDIA | `src/app/api/appointments/[id]/route.ts` | Omisión del despacho de notificación in-app para el tutor ante la cancelación |
| **SEC-141** | ALTA | `src/app/api/appointments/[id]/video-presence/route.ts` | Ceguera y supresión de notificaciones entre citas distintas |
| **SEC-142** | ALTA | `src/app/api/appointments/[id]/video-presence/route.ts` | Corrupción de integridad: mutación arbitraria de citas físicas a virtuales |
| **SEC-143** | MEDIA | `src/app/api/appointments/[id]/video-presence/route.ts` | Inconsistencia de control de acceso y bloqueo del rol observador |
| **SEC-144** | MEDIA | `src/app/api/appointments/[id]/video-presence/route.ts` | Violación de clave foránea PostgreSQL (error 23503) no manejada (Crash HTTP 500) |
| **SEC-145** | MEDIA | `src/app/api/appointments/route.ts` | Inyección forzada de null en columnas con restricción `NOT NULL` (`assigned_vet_id`) |
| **SEC-146** | MEDIA | `src/app/api/appointments/route.ts` | Pérdida de correos transaccionales por promesas flotantes (Floating Promises sin await) |
| **SEC-147** | CRITICA | `src/app/api/appointments/slots/route.ts` | Supresión silenciosa de errores en la consulta de citas existentes |
| **SEC-148** | ALTA | `src/app/api/appointments/slots/__tests__/slots.test.ts` | Acoplamiento temporal por fecha estática pasada (Time Bomb) |
| **SEC-149** | ALTA | `src/app/api/appointments/slots/route.ts` | Cálculo erróneo de solapamiento por herencia arbitraria de `sched` |
| **SEC-150** | ALTA | `src/app/api/appointments/slots/route.ts` | **Bucle infinito y bloqueo total del event loop de Node.js (DoS Crítico)** 🔴 |
| **SEC-151** | ALTA | `src/app/api/appointments/slots/route.ts` | Omisión del tiempo de descanso (`buffer_minutes`) en el fin del turno |
| **SEC-152** | MEDIA | `src/app/api/appointments/slots/route.ts` | Validación regex laxa de `date` en Zod que admite fechas inexistentes |
| **SEC-153** | BAJA | `src/app/api/appointments/slots/route.ts` | Mutación de estado en BD (`reconcileExpiredAppointments`) dentro de método GET |
| **SEC-154** | CRITICA | `src/app/api/auth/link-invite/route.ts` | **Brecha Anti-BOLA / IDOR crítico por concesión indebida de permisos en enlace** 🔴 |
| **SEC-155** | ALTA | `src/app/api/auth/link-invite/route.ts` | Silenciamiento de error en la persistencia de invalidación de invitación |
| **SEC-156** | ALTA | `src/app/api/auth/link-invite/route.ts` | Quema destructiva irreversible de invitaciones para roles profesionales |
| **SEC-157** | MEDIA | `src/app/api/auth/link-invite/route.ts` | Caída no controlada del manejador de ruta (Unhandled Exception Crash) |
| **SEC-158** | MEDIA | `src/app/api/auth/link-invite/route.ts` | Inconsistencia de estado y atomicidad rota por operaciones secuenciales |

---

## 3. Hoja de Ruta de Cuadrantes No Testeados (Q27 a Q239)

Estos son los **213 cuadrantes pendientes** trazados por el *Scope Discovery Engine*, organizados por grupos funcionales:

### 3.1. Rutas de API y Endpoints Backend (Q27 – Q52)
- **Q27:** 1 archivo, 203 líneas
- **Q28:** 2 archivos, 222 líneas
- **Q29:** 1 archivo, 173 líneas
- **Q30:** 2 archivos, 306 líneas
- **Q31:** 1 archivo, 283 líneas
- **Q32:** 2 archivos, 301 líneas
- **Q33:** 2 archivos, 305 líneas
- **Q34:** 3 archivos, 340 líneas
- **Q35:** 3 archivos, 349 líneas
- **Q36:** 2 archivos, 217 líneas
- **Q37:** 2 archivos, 328 líneas
- **Q38:** 4 archivos, 330 líneas
- **Q39:** 3 archivos, 282 líneas
- **Q40:** 2 archivos, 278 líneas
- **Q41:** 1 archivo, 231 líneas
- **Q42:** 1 archivo, 151 líneas
- **Q43:** 2 archivos, 339 líneas
- **Q44:** 3 archivos, 278 líneas
- **Q45:** 2 archivos, 297 líneas
- **Q46:** 2 archivos, 158 líneas
- **Q47:** 2 archivos, 296 líneas
- **Q48:** 1 archivo, 131 líneas
- **Q49-Solo:** `route.ts` (366 líneas)
- **Q50:** 1 archivo, 271 líneas
- **Q51:** 2 archivos, 265 líneas
- **Q52:** 1 archivo, 286 líneas

### 3.2. Asistente de Agendado y Wizard UI (Q53 – Q83)
- **Q53-Solo:** `VetColleagueProfileView.tsx` (418 líneas)
- **Q54:** 1 archivo, 333 líneas
- **Q55:** 2 archivos, 192 líneas
- **Q56:** 1 archivo, 224 líneas
- **Q57:** 2 archivos, 303 líneas
- **Q58:** 1 archivo, 139 líneas
- **Q59:** 2 archivos, 349 líneas
- **Q60:** 1 archivo, 92 líneas
- **Q61-Solo:** `BookingWizard.tsx` (399 líneas) — **Componente central del flujo**
- **Q62:** 1 archivo, 313 líneas
- **Q63:** 1 archivo, 157 líneas
- **Q64:** 2 archivos, 283 líneas
- **Q65:** 2 archivos, 160 líneas
- **Q66-Solo:** `useBookingState.ts` (396 líneas) — **Estado global del Wizard**
- **Q67:** 3 archivos, 201 líneas
- **Q68:** 1 archivo, 346 líneas
- **Q69:** 4 archivos, 338 líneas
- **Q70:** 1 archivo, 177 líneas
- **Q71:** 1 archivo, 251 líneas
- **Q72:** 1 archivo, 259 líneas
- **Q73:** 3 archivos, 161 líneas
- **Q74:** 1 archivo, 193 líneas
- **Q75:** 1 archivo, 200 líneas
- **Q76:** 2 archivos, 285 líneas
- **Q77:** 2 archivos, 310 líneas
- **Q78:** 3 archivos, 336 líneas
- **Q79-Solo:** `AppointmentDetailActions.tsx` (655 líneas)
- **Q80:** 1 archivo, 300 líneas
- **Q81:** 2 archivos, 89 líneas
- **Q82:** 1 archivo, 293 líneas
- **Q83-Solo:** `ScheduleEditor.tsx` (722 líneas) — **Editor de horarios y disponibilidad del veterinario**

### 3.3. Telemedicina, Workspace Clínico y Widgets (Q84 – Q115)
- **Q84:** 3 archivos, 318 líneas
- **Q85-Solo:** `ConsultationWorkspaceClient.tsx` (1255 líneas) — **Sala de consulta médica**
- **Q86-Solo:** `PreparationLobby.tsx` (580 líneas) — **Lobby pre-llamada**
- **Q87:** 1 archivo, 105 líneas
- **Q88:** 1 archivo, 279 líneas
- **Q89-Solo:** `WidgetInforme.tsx` (672 líneas)
- **Q90:** 1 archivo, 273 líneas
- **Q91:** 2 archivos, 256 líneas
- **Q92:** 3 archivos, 177 líneas
- **Q93:** 1 archivo, 189 líneas
- **Q94-Solo:** `useInteractiveVetDirectory.ts` (369 líneas)
- **Q95:** 2 archivos, 288 líneas
- **Q96:** 1 archivo, 226 líneas
- **Q97:** 1 archivo, 227 líneas
- **Q98-Solo:** `AppointmentConfirmedToast.tsx` (368 líneas)
- **Q99:** 2 archivos, 318 líneas
- **Q100-Solo:** `OwnerPetView.tsx` (677 líneas)
- **Q101:** 3 archivos, 284 líneas
- **Q102:** 1 archivo, 281 líneas
- **Q103:** 1 archivo, 166 líneas
- **Q104-Solo:** `StepImmediateLocator.tsx` (446 líneas)
- **Q105:** 1 archivo, 41 líneas
- **Q106-Solo:** `AppointmentsClientLayout.tsx` (681 líneas)
- **Q107-Solo:** `AppointmentsRightSidebar.tsx` (360 líneas)
- **Q108-Solo:** `AppointmentDetail.tsx` (602 líneas)
- **Q109:** 2 archivos, 304 líneas
- **Q110:** 3 archivos, 226 líneas
- **Q111:** 6 archivos, 320 líneas
- **Q112:** 2 archivos, 128 líneas
- **Q113:** 1 archivo, 259 líneas
- **Q114:** 2 archivos, 324 líneas
- **Q115:** 1 archivo, 200 líneas

### 3.4. Grillas de Horarios, Prescripciones y Modales (Q116 – Q162)
- **Q116:** 1 archivo, 171 líneas
- **Q117:** 2 archivos, 299 líneas
- **Q118:** 2 archivos, 223 líneas
- **Q119:** 1 archivo, 190 líneas
- **Q120:** 1 archivo, 325 líneas
- **Q121:** 2 archivos, 323 líneas
- **Q122:** 5 archivos, 344 líneas
- **Q123-Solo:** `PfSelect.tsx` (546 líneas)
- **Q124:** 2 archivos, 268 líneas
- **Q125:** 2 archivos, 261 líneas
- **Q126:** 3 archivos, 329 líneas
- **Q127:** 1 archivo, 294 líneas
- **Q128:** 2 archivos, 319 líneas
- **Q129-Solo:** `NewAppointmentModal.tsx` (395 líneas)
- **Q130-Solo:** `PatientDetailPanel.tsx` (637 líneas)
- **Q131-Solo:** `TimeGrid.tsx` (382 líneas)
- **Q132:** 1 archivo, 155 líneas
- **Q133-Solo:** `agenda.css` (463 líneas)
- **Q134:** 3 archivos, 249 líneas
- **Q135:** 2 archivos, 326 líneas
- **Q136:** 2 archivos, 191 líneas
- **Q137:** 1 archivo, 244 líneas
- **Q138-Solo:** `UpcomingAppointmentsWidget.tsx` (511 líneas)
- **Q139:** 1 archivo, 264 líneas
- **Q140:** 2 archivos, 253 líneas
- **Q141:** 1 archivo, 131 líneas
- **Q142:** 2 archivos, 346 líneas
- **Q143:** 1 archivo, 218 líneas
- **Q144:** 1 archivo, 235 líneas
- **Q145:** 1 archivo, 171 líneas
- **Q146:** 2 archivos, 324 líneas
- **Q147:** 1 archivo, 303 líneas
- **Q148:** 2 archivos, 141 líneas
- **Q149-Solo:** `PrescriptionWizardClient.tsx` (427 líneas)
- **Q150:** 2 archivos, 229 líneas
- **Q151:** 1 archivo, 191 líneas
- **Q152-Solo:** `TreatmentStep1.tsx` (595 líneas)
- **Q153:** 3 archivos, 207 líneas
- **Q154-Solo:** `TeamClientPage.tsx` (386 líneas)
- **Q155:** 2 archivos, 275 líneas
- **Q156:** 1 archivo, 307 líneas
- **Q157:** 1 archivo, 117 líneas
- **Q158:** 1 archivo, 310 líneas
- **Q159:** 2 archivos, 239 líneas
- **Q160:** 1 archivo, 172 líneas
- **Q161:** 1 archivo, 238 líneas
- **Q162:** 3 archivos, 350 líneas

### 3.5. Video en Vivo y Reconocimiento de Voz (Q163 – Q186)
- **Q163-Solo:** `FloatingVideoOverlay.tsx` (448 líneas)
- **Q164-Solo:** `JitsiRoom.tsx` (648 líneas)
- **Q165:** 1 archivo, 152 líneas
- **Q166-Solo:** `TutorVideoCallView.tsx` (416 líneas)
- **Q167-Solo:** `VideoRoom.tsx` (708 líneas)
- **Q168:** 1 archivo, 322 líneas
- **Q169:** 2 archivos, 309 líneas
- **Q170:** 2 archivos, 302 líneas
- **Q171:** 1 archivo, 243 líneas
- **Q172:** 1 archivo, 255 líneas
- **Q173:** 1 archivo, 149 líneas
- **Q174:** 2 archivos, 327 líneas
- **Q175:** 1 archivo, 332 líneas
- **Q176:** 1 archivo, 58 líneas
- **Q177-Solo:** `useOwnerIncomingCall.ts` (385 líneas)
- **Q178-Solo:** `useSpeechRecognition.ts` (447 líneas)
- **Q179:** 1 archivo, 209 líneas
- **Q180:** 3 archivos, 345 líneas
- **Q181:** 4 archivos, 270 líneas
- **Q182:** 2 archivos, 228 líneas
- **Q183:** 2 archivos, 174 líneas
- **Q184:** 2 archivos, 291 líneas
- **Q185:** 5 archivos, 348 líneas
- **Q186:** 1 archivo, 15 líneas

### 3.6. Infraestructura, Pasarelas y Dominio Backend (Q187 – Q239)
- **Q187-Solo:** `email.ts` (563 líneas) — **Gateway de correos transaccionales**
- **Q188:** 4 archivos, 233 líneas
- **Q189:** 2 archivos, 237 líneas
- **Q190:** 2 archivos, 339 líneas
- **Q191:** 3 archivos, 239 líneas
- **Q192:** 3 archivos, 304 líneas
- **Q193-Solo:** `redis.ts` (445 líneas) — **Gestión de Locks distribuidos y Rate Limits**
- **Q194:** 4 archivos, 199 líneas
- **Q195:** 3 archivos, 347 líneas
- **Q196:** 3 archivos, 162 líneas
- **Q197:** 1 archivo, 312 líneas
- **Q198:** 3 archivos, 275 líneas
- **Q199:** 1 archivo, 279 líneas
- **Q200:** 1 archivo, 187 líneas
- **Q201-Solo:** `vaccines.ts` (354 líneas)
- **Q202:** 3 archivos, 74 líneas
- **Q203:** 1 archivo, 302 líneas
- **Q204:** 2 archivos, 350 líneas
- **Q205:** 4 archivos, 259 líneas
- **Q206:** 2 archivos, 174 líneas
- **Q207:** 1 archivo, 221 líneas
- **Q208:** 2 archivos, 275 líneas
- **Q209:** 3 archivos, 340 líneas
- **Q210:** 2 archivos, 162 líneas
- **Q211-Solo:** `checkout.service.ts` (487 líneas) — **Integración de cobros de citas**
- **Q212:** 2 archivos, 307 líneas
- **Q213:** 2 archivos, 296 líneas
- **Q214:** 2 archivos, 137 líneas
- **Q215-Solo:** `nutrition.service.ts` (425 líneas)
- **Q216:** 1 archivo, 266 líneas
- **Q217:** 3 archivos, 339 líneas
- **Q218:** 2 archivos, 319 líneas
- **Q219:** 2 archivos, 301 líneas
- **Q220:** 2 archivos, 179 líneas
- **Q221-Solo:** `consent.service.ts` (373 líneas)
- **Q222:** 2 archivos, 139 líneas
- **Q223:** 1 archivo, 294 líneas
- **Q224:** 1 archivo, 78 líneas
- **Q225-Solo:** `plans.service.ts` (445 líneas)
- **Q226-Solo:** `store.service.ts` (544 líneas)
- **Q227:** 2 archivos, 316 líneas
- **Q228:** 1 archivo, 191 líneas
- **Q229:** 1 archivo, 183 líneas
- **Q230:** 1 archivo, 229 líneas
- **Q231:** 2 archivos, 235 líneas
- **Q232:** 2 archivos, 173 líneas
- **Q233:** 1 archivo, 289 líneas
- **Q234:** 1 archivo, 287 líneas
- **Q235:** 1 archivo, 140 líneas
- **Q236:** 1 archivo, 264 líneas
- **Q237:** 2 archivos, 297 líneas
- **Q238-Solo:** `index.ts` (589 líneas)
- **Q239:** 2 archivos, 62 líneas

---

## 4. Instrucción para Retomar la Próxima Sesión

Para reanudar la auditoría con toda la memoria consolidada (tanto Ciclo 1 como Ciclo 2) y evitar redundancias:

1. Unificar los hallazgos en el archivo maestro de exclusión o apuntar a ambos reportes.
2. Ejecutar el orquestador:
```bash
agy-pilot converge \
  --repo /home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform \
  --filter appointments,appointment \
  --memory-file docs/reports/CUADRANTES_PENDIENTES_Y_HOJA_DE_RUTA.md \
  --scanner flash \
  --verifier claude \
  --quadrant-lines 350 \
  --cycles 5 \
  --clean-streak 1
```
*(Nota: Si la cuota de Claude sigue en cooldown, el failover a Gemini Pro asumirá el rol de verifier automáticamente sin intervención manual).*
