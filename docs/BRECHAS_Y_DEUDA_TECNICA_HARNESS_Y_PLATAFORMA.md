# Informe de Brechas Técnicas y Deuda de Arquitectura

**Fecha de Actualización:** 17 de Diciembre de 2026  
**Sistema:** VetPlatform (Petfhans Platform)  
**Referencias:** `docs/adr_appointments_god_entity_refactoring.md`, `docs/plan_refactorizacion_desfase_horario_y_deuda_temporal.md`

---

## 1. Resumen de Estado

El proyecto implementa una arquitectura desacoplada basada en el patrón Backend-For-Frontend (BFF), una suite de pruebas automatizadas en Vitest (178 archivos pasando y 6 omitidos por `describe.skip` de 184; 1198 tests pasando y 39 omitidos de 1237), y validaciones obligatorias de tipos e invariantes antes de cada commit.

### Hitos Completados
1. **Reglas de Dominio y Contratos:**
   - Invariantes de arquitectura BFF en componentes React (límite de 350 líneas en `tests/agent-invariants.test.ts`, uso de `<PfSelect>`, `AbortController` en peticiones asíncronas).
   - Gobernanza de base de datos con tiers de impacto relacional y prevención de bucles infinitos en triggers (`pg_trigger_depth() > 1` e `IS DISTINCT FROM`).
   - Verificaciones estrictas de pertenencia de recursos (Anti-BOLA) en rutas de tutores y veterinarios.
   - Idempotencia determinista en pagos con Stripe mediante UUIDs RFC 4122.
2. **Ciclo de Vida de Git y CI:**
   - Suites de invariantes en `src/test/agent-invariants.test.ts` y `tests/agent-invariants.test.ts`.
   - Hook `.husky/pre-commit` que ejecuta `pnpm vitest run src/test/agent-invariants.test.ts` y `pnpm tsc --noEmit` en cada commit local.
   - Verificación automatizada en el flujo de integración continua (`.github/workflows/ci.yml`).
3. **Fase 5 del Strangler Fig Completada:**
   - Sustitución física de la tabla `appointments` por una vista virtual `appointments` con triggers `INSTEAD OF` sobre `bookings` y `consultations`.
   - Repuntadas las claves foráneas hacia `bookings(id)` preservando la compatibilidad con PostgREST.
4. **Eliminación Total de Supabase Directo en Componentes Cliente:**
   - El baseline de componentes `'use client'` que importaban Supabase directamente se redujo a 0 (`LEGACY_BASELINE = new Set<string>([])`).
5. **Saneamiento Temporal y Deuda de Código (17 de Diciembre de 2026):**
   - Eliminadas todas las llamadas `.toISOString().split('T')[0]`, concatenaciones `+ 'T12:00'` en componentes/servicios y llamadas directas a `.toLocaleDateString(...)` fuera de `src/lib/utils/date.ts`.
   - Limpiados los 6 marcadores `ponytail:` en `src/components/vet/onboarding/`.
   - Modularización de facturación y pasarela en `src/services/billing/*` y `src/services/stripe/*`, manteniendo `src/services/billing.ts` como facade.

---

## 2. Mapa de Brechas y Deuda Técnica

```
┌────────────────────────────────────────────────────────────────────────────┐
│                    MAPA DE BRECHAS Y ESTADO ACTUAL                         │
├────────────────────────────────────────────────────────────────────────────┤
│ 1. FASE 5 STRANGLER FIG  ──► [CERRADA] Cutover ejecutado y verificado      │
│ 2. FRONTEND BFF RATCHET  ──► [CERRADA] 0 componentes cliente con Supabase  │
│ 3. GIT LIFECYCLE HOOKS   ──► [CERRADA] Pre-commit activo (Husky) & CI      │
│ 4. RESOLUCIÓN DE PERFIL  ──► [CERRADA] Lookup con admin para pet_owner RLS │
│ 5. STRIPE CONNECT        ──► [DIFERIDA POST-V1] Pago directo en v1         │
│ 6. DEUDA TEMPORAL Y UI   ──► [CERRADA] Wall-Clock + utils/date unificados  │
└────────────────────────────────────────────────────────────────────────────┘
```

---

### Brechas Cerradas

#### Brecha 1: Fase 5 del Patrón Strangler Fig (Cutover de Citas) — CERRADA
- **Detalle:** Se repuntaron las claves foráneas de tablas dependientes (`appointment_services`, `invoices`, `prescriptions`, `call_sessions`, `telehealth_sessions`) hacia `public.bookings(id)`.
- Se configuraron constraints duales en `bookings` para preservar la compatibilidad relacional de PostgREST.
- `appointments` opera como una vista con `security_invoker = true` e `INSTEAD OF INSERT/UPDATE/DELETE`.
- Las funciones RPC transaccionales operan directamente sobre la tabla base `bookings`.

#### Brecha 2: Eliminación de Consultas Supabase en Frontend Cliente — CERRADA
- **Detalle:** Todos los componentes de cliente (`'use client'`) interactúan exclusivamente a través de Server Actions (`src/app/actions/`) o endpoints tipados (`src/app/api/`).
- La suite `src/test/agent-invariants.test.ts` valida de forma automática que no existan excepciones permitidas (`LEGACY_BASELINE = new Set<string>([])`).

#### Brecha 3: Verificación Automática en Pre-Commit — CERRADA
- **Detalle:** `.husky/pre-commit` bloquea commits locales si no superan:
  1. `pnpm vitest run src/test/agent-invariants.test.ts`
  2. `pnpm tsc --noEmit`

#### Brecha 4: Resolución de Perfil en Servicios para Tutores — CERRADA
- **Detalle:** Debido a que la tabla `profiles` restringe la lectura directa vía RLS para usuarios con rol `pet_owner`, los servicios de backend resuelven el `profile.id` mediante `createAdminClient()`, previniendo falsos negativos de autorización (Anti-BOLA) en flujos de reserva y citas.

#### Brecha 6: Unificación Temporal y Limpieza de Marcadores — CERRADA
- **Detalle:** Verificado en `src/`: 0 ocurrencias de `.toISOString().split('T')[0]`, 0 concatenaciones `+ 'T12:00'` en componentes/servicios, 0 llamadas directas a `.toLocaleDateString(...)` fuera de `src/lib/utils/date.ts`, y 0 marcadores `ponytail:` pendientes.

---

### Brechas Diferidas (Post-v1)

#### Brecha 5: Integración de Marketplace en Stripe Connect Express — DIFERIDA POST-V1
- **Estado Actual:** `src/services/billing.ts` actúa como facade sobre `src/services/billing/*`, y la pasarela se desacopló en `src/services/stripe/gateway.service.ts` y `src/services/stripe/webhook-handlers.service.ts` preparando la futura extensión a Connect Express. Para la versión `release/product-v1` (despliegue open-source con cuenta única), los cobros se procesan directamente hacia la cuenta Stripe configurada.
- **Acciones Requeridas cuando se habilite el modo marketplace:**
  1. Integrar creación y vinculación de cuentas conectadas de veterinarios (`stripe.accounts.create({ type: 'express' })`) durante el onboarding y persistir su identificador de cuenta conectada.
  2. Añadir `payment_intent_data: { application_fee_amount, transfer_data: { destination: vetStripeAccountId } }` en `src/services/billing/checkout.service.ts`.
  3. Configurar listeners de webhooks de Connect (`account.updated`) en `src/app/api/webhooks/payments/route.ts` y `src/services/stripe/webhook-handlers.service.ts`.

---

## 3. Estado de la Suite de Pruebas
- **Suite Vitest (`pnpm test:run`):** 178 archivos pasando y 6 omitidos por `describe.skip` (184 archivos en total); 1198 tests pasando y 39 omitidos (1237 tests en total).
- **Verificación estática (`npx tsc --noEmit`):** 0 errores.
- **Linter (`pnpm lint`):** 0 errores (solo advertencias preexistentes `@typescript-eslint/no-explicit-any`).

