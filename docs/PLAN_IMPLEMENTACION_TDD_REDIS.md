# Plan de Implementación con TDD: Blindaje y Escalabilidad con Redis — Petfhans Platform

Este plan define la estrategia **Test-Driven Development (TDD)** para expandir el rol de **Redis** en Petfhans Platform, blindando las áreas expuestas a abusos (DDoS, fuerza bruta, spam, drenaje de tokens IA y saturación de base de datos).

---

## Metodología TDD Innegociable

Para cada módulo se seguirá estrictamente el ciclo:

$$\text{1. RED (Fase Roja)} \longrightarrow \text{2. GREEN (Fase Verde)} \longrightarrow \text{3. REFACTOR (Refactorización y Tipado)}$$

1. **🔴 RED:** Escribir primero el archivo de prueba unitaria/integración con Vitest (`*.test.ts`). Los tests deben fallar inicialmente demostrando la ausencia del rate limit o candado.
2. **🟢 GREEN:** Escribir el código mínimo y necesario en la ruta o servicio para que los tests pasen exitosamente con código HTTP `429 Too Many Requests` (o `503` en políticas *fail-closed*).
3. **🔵 REFACTOR:** Limpiar el código, asegurar tipado TypeScript estricto (0 `any`), eliminar duplicaciones y verificar que la suite completa de pruebas siga pasando sin regresiones.

---

## Mapa de Módulos a Implementar con TDD

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                       PLAN DE IMPLEMENTACIÓN TDD REDIS                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  MÓDULO 1: Escudo de Recuperación y Reseteo de Contraseñas (Auth Shield)   │
│  • Rate limit estricto por IP y Email en forgot-password y reset-password.  │
├─────────────────────────────────────────────────────────────────────────────┤
│  MÓDULO 2: Blindaje de Pasarela de Pagos y Creación de Órdenes (Checkout)   │
│  • Prevención de Card Testing y spam de órdenes en /api/checkout.          │
├─────────────────────────────────────────────────────────────────────────────┤
│  MÓDULO 3: Escudo contra Saturación de Almacenamiento (Storage Defense)     │
│  • Límite de subida de archivos y adjuntos en /api/files/* y fotos.         │
├─────────────────────────────────────────────────────────────────────────────┤
│  MÓDULO 4: Escudo Anti-Spam en Mensajería en Tiempo Real (Chat Throttle)    │
│  • Control de flujo en /api/conversations/[id]/messages.                    │
├─────────────────────────────────────────────────────────────────────────────┤
│  MÓDULO 5: Cache Geoespacial y Throttling del Directorio Veterinario        │
│  • Cache en Redis para búsquedas PostGIS y rate limit en /directorio/vets.  │
├─────────────────────────────────────────────────────────────────────────────┤
│  MÓDULO 6: Candado Distribuido Anti-Double-Booking (Mutex de Citas)         │
│  • Candado atómico SET NX EX 30 para evitar reservas duplicadas en citas.   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Módulo 1: Escudo de Recuperación de Contraseñas (Auth Shield)

### 1.1. Especificación Técnica
- **Ruta 1:** `POST /api/auth/forgot-password` (3 solicitudes / 15 minutos por email + IP).
- **Ruta 2:** `POST /api/auth/reset-password` (5 intentos / 15 minutos por IP / token).
- **Política:** *Fail-Open* (si Redis cae, no bloquea el login legítimo, pero loguea advertencia).

### 1.2. Ciclo TDD
* **🔴 RED (Test a crear):** `src/app/api/auth/__tests__/password-recovery.rate-limit.test.ts`
  - Test 1: Permite hasta 3 peticiones en 15 minutos devolviendo `200 OK`.
  - Test 2: La 4ª petición en la misma ventana devuelve `429 Too Many Requests` (`{"error": "Demasiadas solicitudes de recuperación. Intenta más tarde."}`).
  - Test 3: Verifica que la clave en Redis esté aislada por email normalizado (`rate:auth:forgot_pw:<email>`).
* **🟢 GREEN (Implementación):**
  - Inyectar `checkRateLimit` en `src/app/api/auth/forgot-password/route.ts` y `src/app/api/auth/reset-password/route.ts`.
* **🔵 REFACTOR:**
  - Validar tipos y verificar que `npx vitest run src/app/api/auth/__tests__/password-recovery.rate-limit.test.ts` pase.

---

## Módulo 2: Blindaje de Pasarela de Pagos y Checkout

### 2.1. Especificación Técnica
- **Ruta:** `POST /api/checkout`
- **Límite:** 5 transacciones / minuto por usuario autenticado (`profile.id`) y 10 / minuto por IP.
- **Respuesta 429:** `{ error: "Límite de transacciones excedido. Espera un momento antes de reintentar.", retryAfter: 60 }`.

### 2.2. Ciclo TDD
* **🔴 RED (Test a crear):** `src/app/api/checkout/__tests__/checkout.rate-limit.test.ts`
  - Test 1: Peticiones 1 a 5 procesan el checkout correctamente (`200 OK`).
  - Test 2: La 6ª petición es interceptada antes de llamar a la RPC `create_store_order_transaction` y devuelve `429`.
  - Test 3: Si Redis no está disponible, *fail-open* permite la transacción sin romper la compra.
* **🟢 GREEN (Implementación):**
  - Modificar `src/app/api/checkout/route.ts` aplicando `checkRateLimit` con key `checkout:<profile.id>`.
* **🔵 REFACTOR:**
  - Comprobar que no haya llamadas huérfanas a la base de datos cuando el rate limit se activa.

---

## Módulo 3: Escudo contra Saturación de Almacenamiento (Storage Defense)

### 3.1. Especificación Técnica
- **Rutas:** `POST /api/files/upload`, `POST /api/files/chat-upload`, `POST /api/pets/upload-photo`, `POST /api/pets/upload-cover`.
- **Límites:**
  - Archivos generales: 10 uploads / minuto por usuario.
  - Adjuntos de chat: 15 uploads / 5 minutos por usuario.
  - Fotos de mascota: 6 cambios / minuto por mascota.

### 3.2. Ciclo TDD
* **🔴 RED (Test a crear):** `src/app/api/files/__tests__/upload.rate-limit.test.ts`
  - Test 1: Permite subidas hasta el umbral configurado.
  - Test 2: Bloquea subidas que excedan el límite antes de enviar el buffer a Supabase Storage (`429 Too Many Requests`).
* **🟢 GREEN (Implementación):**
  - Integrar `checkRateLimit` en los 4 controladores de subida de archivos.
* **🔵 REFACTOR:**
  - Asegurar que los errores 429 devuelvan JSON consistente con el estándar de la plataforma.

---

## Módulo 4: Escudo Anti-Spam en Mensajería (Chat Throttle)

### 4.1. Especificación Técnica
- **Ruta:** `POST /api/conversations/[id]/messages`
- **Límite:** 30 mensajes / minuto por usuario emisor (`profile.id`).
- **Beneficio:** Evita flooding en WebSockets/SSE y saturación del servicio de correos electrónicos.

### 4.2. Ciclo TDD
* **🔴 RED (Test a crear):** `src/app/api/conversations/__tests__/messages.rate-limit.test.ts`
  - Test 1: Permite ráfagas normales de conversación (hasta 30 msgs/min).
  - Test 2: El mensaje 31 es rechazado con `429` sin insertar en `conversation_messages` ni disparar `sendNewMessageToClinicEmail`.
* **🟢 GREEN (Implementación):**
  - Aplicar `checkRateLimit({ ip, email: \`chat_msg:\${profile.id}\`, maxRequests: 30, windowSeconds: 60 })` en `messages/route.ts`.
* **🔵 REFACTOR:**
  - Verificar que el error no rompa la sincronización del hook cliente de mensajería.

---

## Módulo 5: Cache Geoespacial y Throttling del Directorio

### 5.1. Especificación Técnica
- **Ruta:** `GET /api/directorio/vets`
- **Límite:** 60 consultas / minuto por IP (soporta debounce del mapa y búsqueda en tiempo real).
- **Cache en Redis:** Clave `geo:vets:<lat_rounded>:<lng_rounded>:<radius>:<search_hash>` con TTL de 60 segundos.

### 5.2. Ciclo TDD
* **🔴 RED (Test a crear):** `src/lib/cache/__tests__/vet-directory-cache.test.ts`
  - Test 1: Primera búsqueda ejecuta el RPC `search_vets_proximity` y guarda en Redis (`SETEX`).
  - Test 2: Segunda búsqueda idéntica dentro de los 60s devuelve directamente los datos desde Redis sin tocar Supabase.
  - Test 3: Exceder 60 req/min devuelve `429`.
* **🟢 GREEN (Implementación):**
  - Crear helper `src/lib/cache/vetDirectoryCache.ts` y cablear en `src/app/api/directorio/vets/route.ts`.
* **🔵 REFACTOR:**
  - Asegurar serialización JSON segura y redondeo de coordenadas a 2 decimales para maximizar el *cache hit ratio*.

---

## Módulo 6: Candado Distribuido Anti-Double-Booking (Mutex de Citas)

### 6.1. Especificación Técnica
- **Función:** `acquireAppointmentLock(vetId: string, date: string, time: string, ownerId: string): Promise<boolean>`
- **Comando Redis:** `SET lock:appointment:<vetId>:<date>:<time> <ownerId> NX EX 30`
- **Beneficio:** Evita que dos tutores seleccionen y paguen el mismo turno en el mismo milisegundo antes de que la base de datos registre la transacción.

### 6.2. Ciclo TDD
* **🔴 RED (Test a crear):** `src/lib/cache/__tests__/appointment-lock.test.ts`
  - Test 1: Primer tutor adquiere el lock exitosamente (`acquired: true`).
  - Test 2: Segundo tutor intentando el mismo turno simultáneamente recibe `acquired: false` (slot ocupado temporalmente).
  - Test 3: `releaseAppointmentLock` libera el candado si el checkout falla o se cancela.
* **🟢 GREEN (Implementación):**
  - Crear `src/lib/cache/appointmentLock.ts` y usar en el flujo de reserva de `appointments.service.ts`.
* **🔵 REFACTOR:**
  - Garantizar que la liberación del lock use verificación del `ownerId` para no liberar el candado de otro usuario.

---

## Matriz de Ejecución y Métricas de Aceptación

| Módulo | Tipo de Protección | Límite / TTL | Comportamiento en Fallo |
| :--- | :--- | :--- | :--- |
| **M1: Auth / Passwords** | Fixed Window Rate Limit | 3 req / 15 min | *Fail-Open* con Log |
| **M2: Checkout** | Sliding Window Rate Limit | 5 req / 1 min | *Fail-Open* con Log |
| **M3: Storage** | Fixed Window Rate Limit | 10 req / 1 min | *Fail-Open* con Log |
| **M4: Mensajería** | Sliding Window Rate Limit | 30 req / 1 min | *Fail-Open* con Log |
| **M5: Directorio** | Geo-Cache + Throttle | TTL 60s / 60 req/min | *Fail-Open* (fallback a DB) |
| **M6: Mutex Citas** | Distributed Lock (NX) | TTL 30s | *Fail-Closed* (evita colisión) |

---

## Plan de Despliegue de Tests

Para ejecutar la suite TDD conforme se implemente cada módulo:

```bash
# 1. Ejecutar solo los tests de rate limit y cache
npx vitest run src/lib/cache/__tests__/ src/app/api/auth/__tests__/

# 2. Ejecutar suite completa con verificación de regresión
npm test -- --run

# 3. Verificación de compilación estricta
npx tsc --noEmit
```
