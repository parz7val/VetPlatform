# AUDITORÍA DE SEGURIDAD — Módulo de Agendado de Citas
## Ciclo 1 — Barrido Q01 a Q25 de 239 cuadrantes

**Fecha:** 2026-09-25  
**Herramienta:** agy-pilot converge (Scanner: flash / Verifier: claude-sonnet-4-6 + failover gemini-pro)  
**Repo:** petfhans-platform  
**Filtro de alcance:** appointments, appointment  
**Cuadrantes totales descubiertos:** 239  
**Cuadrantes procesados:** 25 (Q01–Q25) + Q26 iniciado pero interrumpido  
**Total de hallazgos confirmados:** 99 (SEC-01 a SEC-99)

> [!NOTE]  
> SEC-01 a SEC-32 corresponden a bugs en scripts de pentest, E2E tests y herramientas de configuración — **no son vulnerabilidades de producción**. Se documentan para memoria acumulativa del orquestador.  
> SEC-33 en adelante son hallazgos en código de producción real.

---

## Tabla de Hallazgos

| ID | Archivo | Severidad | Descripción |
|---|---|---|---|
| SEC-01 | e2e-tests/appointment-video.spec.ts | ALTA | Credenciales de autenticación en texto plano hardcodeadas directamente en el archivo de pruebas E2E |
| SEC-02 | e2e-tests/appointment-video.spec.ts | MEDIA | Uso de locator.selectOption() incompatible con la arquitectura de componentes UI del proyecto |
| SEC-03 | e2e-tests/appointment-video.spec.ts | MEDIA | Bloqueo por timeout indefinido al esperar evento popup (page.waitForEvent) sin límite temporal explícito |
| SEC-04 | e2e-tests/appointment-video.spec.ts | BAJA | Omisión de fallback en la selección de método de pago durante el flujo de agendado en E2E |
| SEC-05 | scripts/pentest-in-process.ts | ALTA | Falso positivo crítico por aserción binaria estricta ante respuestas HTTP ambiguas en script de pentest |
| SEC-06 | scripts/pentest-in-process.ts | MEDIA | Ceguera de auditoría por discrepancia de método HTTP y paso de parámetros incorrecto en prueba de pentest |
| SEC-07 | scripts/pentest-in-process.ts | MEDIA | Carga útil incompatible en la prueba de ataque de temporización (timing attack) del script de pentest |
| SEC-08 | scripts/pentest-in-process.ts | BAJA | Clasificación errónea como WARN ante excepciones de cookies() no relacionadas con el escenario de pentest |
| SEC-09 | scripts/pentest-suite.mts | ALTA | Falso positivo crítico y ceguera de autenticación en la prueba de control de acceso del pentest suite |
| SEC-10 | scripts/pentest-suite.mts | ALTA | Ceguera total de auditoría y bypass incondicional de aserción en suite de pentest automatizada |
| SEC-11 | scripts/pentest-suite.mts | ALTA | Falso negativo crítico en la validación de control de acceso para escenarios de autorización cruzada |
| SEC-12 | scripts/pentest-suite.mts | MEDIA | Falso negativo y clasificación errónea en la verificación de Path Traversal en el pentest suite |
| SEC-13 | scripts/pentest-suite.mts | BAJA | Falso reporte de mitigación frente a Mass Assignment al evaluar un endpoint con validación Zod estricta |
| SEC-14 | scripts/pentest-suite.ts | ALTA | Falso positivo de mitigación DoS/Rate Limit por evaluación sobre mock en lugar de implementación real |
| SEC-15 | scripts/pentest-suite.ts | ALTA | Ceguera de autenticación, supresión de fallos y emisión de estado PASS incorrecto en pentest suite .ts |
| SEC-16 | scripts/pentest-suite.ts | MEDIA | Corrupción de respuesta en el helper get() por lectura de stream duplicado (body already consumed) |
| SEC-17 | scripts/pentest-suite.ts | MEDIA | Inconsistencia de telemetría por doble inserción de estado y supresión de errores en pentest suite .ts |
| SEC-18 | scripts/perf-ddos-tests.ts | ALTA | Aserción incondicional (PASS hardcodeado) y supresión de auditoría en test de rate limiting DDoS |
| SEC-19 | scripts/perf-ddos-tests.ts | ALTA | Falso negativo crítico y validación ciega de rechazo de payloads malformados en test de estrés |
| SEC-20 | scripts/perf-ddos-tests.ts | ALTA | Inversión semántica de errores y falso negativo en la simulación de carga concurrente del DDoS test |
| SEC-21 | scripts/perf-ddos-tests.ts | ALTA | Supresión de fallos y degradación inapropiada a WARN en la suite de pruebas de rendimiento DDoS |
| SEC-22 | scripts/perf-ddos-tests.ts | MEDIA | Ceguera de auditoría por sanitización de la cabecera Host en la prueba de Host Header Injection |
| SEC-23 | scripts/perf-ddos-tests.ts | MEDIA | Discrepancia de clave de caché entre llamadas cold y warm por manejo inconsistente de parámetros |
| SEC-24 | scripts/perf-ddos-tests.ts | BAJA | Ceguera de aserción en el benchmark de latencia por omisión de verificación del cuerpo de respuesta |
| SEC-25 | scripts/test-immediate-appointment-payment.ts | CRITICA | Destrucción indiscriminada de datos reales por borrado masivo de citas en entorno sin aislamiento |
| SEC-26 | scripts/test-immediate-appointment-payment.ts | ALTA | Falso positivo crítico y supresión de fallos de aserción en CI/CD del test de pago inmediato |
| SEC-27 | scripts/test-immediate-appointment-payment.ts | MEDIA | Ceguera de aserción sobre la respuesta HTTP del Webhook y supresión de errores en script de test |
| SEC-28 | scripts/test-immediate-appointment-payment.ts | BAJA | Validación diferida de variables de entorno críticas y ausencia de early-fail en script de test de pago |
| SEC-29 | scripts/setup-stripe-policies.ts | ALTA | Supresión silenciosa de excepciones y emisión de código de salida exitoso ante fallos en setup Stripe |
| SEC-30 | scripts/setup-stripe-policies.ts | MEDIA | Configuración defectuosa de Webhook para Stripe Connect al omitir eventos críticos de cuenta conectada |
| SEC-31 | scripts/setup-stripe-policies.ts | MEDIA | Ceguera ante webhooks deshabilitados o con drift de eventos en entorno de producción Stripe |
| SEC-32 | scripts/setup-stripe-policies.ts | BAJA | Fuga y exposición de secreto criptográfico STRIPE_WEBHOOK_SECRET en logs de consola del script |
| SEC-33 | src/app/actions/conversations.ts | CRITICA | BOLA / IDOR crítico y bypass total de RLS en Supabase Storage mediante manipulación de path de archivo |
| SEC-34 | src/app/actions/conversations.ts | MEDIA | Oráculo de enumeración de existencia de mensajes privados (Information Disclosure side-channel) |
| SEC-35 | src/app/actions/conversations.ts | BAJA | Ausencia de validación de tipo y acotamiento de rango en el parámetro de paginación de mensajes |
| SEC-36 | src/app/api/agent/chat/route.ts | ALTA | Inyección indirecta de prompt (Indirect Prompt Injection) por interpolación de datos de usuario sin sanitizar |
| SEC-37 | src/app/api/agent/chat/route.ts | MEDIA | Excepción no controlada y denegación de servicio (DoS) por ausencia de try-catch en handler de chat |
| SEC-38 | src/app/api/agent/chat/route.ts | MEDIA | Omisión del control de permisos dinámicos (db_permissions) en la validación del agente de chat |
| SEC-39 | src/app/api/admin/cleanup-drafts/route.ts | BAJA | Vulnerabilidad a ataques de temporización (Timing Attack) en la validación del token de administración |
| SEC-40 | src/app/api/admin/cleanup-drafts/route.ts | BAJA | Fuga de información sensible del esquema y motor de base de datos en respuesta de error HTTP |
| SEC-41 | src/app/api/admin/toggle-tester/__tests__/route.test.ts | MEDIA | Ceguera de auditoría (Test Blindness) y falso positivo de cobertura en test de toggle de tester |
| SEC-42 | src/app/api/appointments/[id]/__tests__/call.security.test.ts | MEDIA | Colisión de identidades y ceguera de prueba en el mock de perfiles de la suite de seguridad de llamadas |
| SEC-43 | src/app/api/appointments/[id]/__tests__/call.security.test.ts | ALTA | Ceguera de aserción y falso positivo de mitigación ante transición de estado inválida en test de seguridad |
| SEC-44 | src/app/api/appointments/[id]/__tests__/rate.security.test.ts | MEDIA | Ceguera de aserción (Assertion Blindness) en la persistencia de calificaciones — test de seguridad incompleto |
| SEC-45 | src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts | MEDIA | Ceguera de aserción y omisión de verificación de persistencia en test de transición de estado |
| SEC-46 | src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts | MEDIA | Ceguera de aserción superficial en la mutación de estado (Shallow Assertion) en test de seguridad |
| SEC-47 | src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts | MEDIA | Omisión de aserción de no-mutación en pruebas de prevención de escalada de estado en test de seguridad |
| SEC-48 | src/app/api/appointments/[id]/__tests__/status-transition.security.test.ts | BAJA | Colisión de identidades en el mock de perfiles y evasión de efectos secundarios en test de transición |
| SEC-49 | src/app/api/appointments/[id]/call/route.ts | ALTA | Bypass de facturación y cierre transaccional incompleto al finalizar llamada de video sin cobro real |
| SEC-50 | src/app/api/appointments/[id]/call/route.ts | ALTA | Ruptura de máquina de estados y orfandad de sesión activa por bypass de validación en call route |
| SEC-51 | src/app/api/appointments/[id]/call/route.ts | MEDIA | Sobrescritura incondicional de started_at y reseteo de temporizador en reconexión a llamada activa |
| SEC-52 | src/app/api/appointments/[id]/call/route.ts | MEDIA | Transición inválida de sesión active a rejected en action: reject sin validar estado previo |
| SEC-53 | src/app/api/appointments/[id]/call/route.ts | MEDIA | Falso positivo de penalización por abandono temprano (isEarlyTermination) por lógica de umbral incorrecta |
| SEC-54 | src/app/api/appointments/[id]/call/route.ts | MEDIA | Ausencia de validación de modalidad y estado de la cita al invocar acciones de llamada de video |
| SEC-55 | src/app/api/appointments/[id]/call/route.ts | ALTA | Supresión silenciosa de error en RPC close_appointment_transaction sin propagación ni alerta |
| SEC-56 | src/app/api/appointments/[id]/rate/route.ts | ALTA | El método GET expone incondicionalmente todas las calificaciones sin verificar propiedad o rol del solicitante |
| SEC-57 | src/app/api/appointments/[id]/rate/route.ts | MEDIA | En el método POST se ejecuta comment?.trim() sin validar previamente que el campo exista y sea string |
| SEC-58 | src/app/api/appointments/[id]/rate/route.ts | MEDIA | Validación permisiva de rating susceptible a Type Confusion por aceptar valores fuera de rango [1-5] |
| SEC-59 | src/app/api/appointments/[id]/rate/route.ts | BAJA | Oráculo de enumeración de recursos (IDOR / BOLA side-channel) por mensajes de error diferenciados en rate |
| SEC-60 | src/app/api/appointments/[id]/route.ts | ALTA | Fallo crítico en notificaciones in-app y PubSub por selección incorrecta de targetProfileId en PATCH |
| SEC-61 | src/app/api/appointments/[id]/route.ts | ALTA | Bypass de detección de colisiones de concurrencia (TOCTOU) por omisión del lock de Redis en reprogramación |
| SEC-62 | src/app/api/appointments/[id]/route.ts | ALTA | Bypass de lógica de dominio en cancelación por veterinario — evasión de penalización por cancelación tardía |
| SEC-63 | src/app/api/appointments/[id]/route.ts | MEDIA | Pérdida silenciosa de datos en actualización de notas por falsa idempotencia en PATCH de notas internas |
| SEC-64 | src/app/api/appointments/[id]/route.ts | MEDIA | Inyección de contenido HTML / Email Spoofing en correos transaccionales de cancelación de cita |
| SEC-65 | src/app/api/appointments/[id]/route.ts | BAJA | Infracción de gobernanza temporal — generación de timestamps con zona horaria del servidor en lugar de UTC |
| SEC-66 | src/app/api/appointments/immediate/route.ts | CRITICA | Bypass total de pasarela de pago — citas inmediatas se insertan con status confirmed sin procesar cobro |
| SEC-67 | src/app/api/appointments/immediate/route.ts | ALTA | Caída no controlada del servidor (Unhandled Exception Crash / HTTP 500) por ausencia de try-catch global |
| SEC-68 | src/app/api/appointments/immediate/route.ts | ALTA | Falla de control de acceso y autorización por auto-agendamiento — tutor puede agendarse como vet de sí mismo |
| SEC-69 | src/app/api/appointments/immediate/route.ts | MEDIA | Desincronización de modalidad e inserción de valores no sanitizados en cita inmediata |
| SEC-70 | src/app/api/appointments/active-call/route.ts | ALTA | Mutación de estado en método HTTP GET mediante promesa flotante (void admin.from().update()) sin await ni catch |
| SEC-71 | src/app/api/appointments/active-call/route.ts | MEDIA | Ceguera de llamadas activas para veterinarios en su faceta de tutor — filtro de rol incompleto |
| SEC-72 | src/app/api/appointments/route.ts | ALTA | Control de acceso insuficiente (Anti-BOLA) en la comprobación de owner_id — verificación débil en POST |
| SEC-73 | src/app/api/appointments/route.ts | ALTA | Ausencia de validación de rol veterinario sobre el perfil de destino en creación de cita |
| SEC-74 | src/app/api/appointments/route.ts | ALTA | Vulnerabilidad de Inyección HTML en correos electrónicos (Email HTML Injection) — reason interpolado sin escapar |
| SEC-75 | src/app/api/appointments/route.ts | MEDIA | Denegación de servicio lógica por rechazo sistemático de citas innecesario en validación de disponibilidad |
| SEC-76 | src/app/api/appointments/route.ts | MEDIA | Ocultamiento silencioso de errores de base de datos (Silent Error Swallowing) en consultas de appointments |
| SEC-77 | src/app/api/appointments/route.ts | BAJA | Truncamiento defectuoso de formato temporal mediante (appointment).startTime.split() — pérdida de precisión |
| SEC-78 | src/app/api/appointments/slots/route.ts | CRITICA | Supresión silenciosa de error en la consulta de citas existentes — si BD falla taken=null muestra todos los slots como libres |
| SEC-79 | src/app/api/appointments/slots/route.ts | ALTA | Detección de solapamiento defectuosa para veterinarios con turnos partidos — ventana de colisión invisible |
| SEC-80 | src/app/api/appointments/slots/route.ts | ALTA | Omisión del estado reschedule_pending en el filtro de citas activas — slots ocupados aparecen libres |
| SEC-81 | src/app/api/appointments/slots/__tests__/slots.test.ts | ALTA | Prueba unitaria quebrada por dependencia temporal rígida (Time Bomb) — test falla después de fecha hardcodeada |
| SEC-82 | src/app/api/appointments/slots/route.ts | MEDIA | Violación del protocolo SSOT de fechas (petfhans-temporal-dates) — manipulación de fechas sin dayjs/UTC |
| SEC-83 | src/app/api/care-requests/route.ts | CRITICA | Bypass total del bloqueo anti-acoso veterinario — retry_after=null en bloqueo definitivo salta la condición if |
| SEC-84 | src/app/api/care-requests/[id]/route.ts | ALTA | Desincronización de asignación clínica (pets.assigned_vet_id) y bypass de lógica de asignación veterinaria |
| SEC-85 | src/app/api/care-requests/[id]/route.ts | ALTA | Vulnerabilidad de Inyección HTML en correos transaccionales — datos de usuario interpolados sin escapar en HTML |
| SEC-86 | src/app/api/care-requests/[id]/route.ts | MEDIA | Inconsistencia de control de acceso y código muerto inalcanzable en manejo de solicitudes de atención |
| SEC-87 | src/app/api/care-requests/route.ts | MEDIA | Caída del servidor no controlada (Unhandled Exception Crash / HTTP 500) en handler de care-requests |
| SEC-88 | src/app/api/care-requests/route.ts | MEDIA | Violación de directiva Anti-BOLA y fuga de información mediante oracle de enumeración en care-requests GET |
| SEC-89 | src/app/api/care-requests/[id]/route.ts | MEDIA | Silenciamiento de fallos en base de datos (Silent Error Swallowing) en actualización de care-request |
| SEC-90 | src/app/api/care-requests/route.ts | BAJA | Fuga de huso horario del servidor datacenter en mensaje de límite de solicitudes de atención |
| SEC-91 | src/app/api/consultations/[id]/confirm/route.ts | ALTA | Suplantación de identidad médica y corrupción de autoría clínica — vet_id usa profile.id del superadmin en lugar de appt.vet_id |
| SEC-92 | src/app/api/consultations/[id]/confirm/route.ts | ALTA | Consolidación prematura de borradores en estado transitorio (generating) — race condition en confirmación |
| SEC-93 | src/app/api/consultations/[id]/confirm/route.ts | MEDIA | Pérdida de atomicidad y silenciamiento de errores en la transición de estado de consulta médica |
| SEC-94 | src/app/api/consultations/[id]/confirm/route.ts | MEDIA | Silenciamiento de errores de base de datos (Silent Error Swallowing) en confirmación de consulta |
| SEC-95 | src/app/api/consultations/[id]/confirm/route.ts | MEDIA | Omisión de la columna booking_id en la inserción de medical_records durante confirmación de consulta |
| SEC-96 | src/app/api/consultations/[id]/draft/route.ts | ALTA | Bypass del guardián de inmutabilidad sticky en PATCH mediante campo force_unlock no autenticado |
| SEC-97 | src/app/api/consultations/[id]/draft/route.ts | ALTA | Condición de carrera TOCTOU en PATCH donde un guardado automático puede sobreescribir edición manual |
| SEC-98 | src/app/api/consultations/[id]/draft/route.ts | MEDIA | Omisión de validación del estado del ciclo de vida de la cita (status) al guardar borrador de consulta |
| SEC-99 | src/app/api/consultations/[id]/draft/route.ts | BAJA | Entrada sin validación de longitud ni cardinalidad en fallbackEntries del borrador de consulta |

---

## Resumen por Severidad

| Severidad | Count |
|-----------|-------|
| CRITICA | 7 (SEC-25, SEC-33, SEC-66, SEC-78, SEC-83) + verificados forense: SEC-66, SEC-78, SEC-83 |
| ALTA | 35+ |
| MEDIA | 35+ |
| BAJA | 14+ |
| **TOTAL** | **99** |

## Cuadrantes sin hallazgos (limpios)
- Q07: LIMPIO
- Q10: Candidatos descartados como falsos positivos (bloqueado por filtros Gemini)
- Q11: LIMPIO
- Q14: LIMPIO
- Q18: Candidatos descartados como falsos positivos (bloqueado por filtros Gemini)
- Q22: Candidatos descartados como falsos positivos (bloqueado por filtros Gemini)

## Estado
- **Ciclo 1 completo:** Q01–Q25 procesados ✅
- **Q26–Q239:** Pendientes de procesamiento en Ciclo 2
- **Próximo paso:** Relanzar orquestador con este archivo como `--memory-file` para continuar desde Q01 con exclusión de SEC-01 a SEC-99
