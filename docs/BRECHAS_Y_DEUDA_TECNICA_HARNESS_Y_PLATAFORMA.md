# Informe de Brechas Técnicas y Deuda de Arquitectura

**Fecha de Actualización:** 13 de Septiembre de 2026  
**Sistema:** Petfhans Platform  
**Referencias:** [`AGENTS.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/AGENTS.md), [`docs/adr_appointments_god_entity_refactoring.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/docs/adr_appointments_god_entity_refactoring.md)

---

## 1. Resumen de Estado

El proyecto implementa una arquitectura desacoplada basada en el patrón Backend-For-Frontend (BFF), una suite de pruebas automatizadas con 903 tests unitarios y de integración en Vitest, y validaciones obligatorias de tipos e invariantes antes de cada commit.

### Hitos Completados
1. **Reglas de Dominio y Contratos:**
   - Invariantes de arquitectura BFF en componentes React (límite de 250-300 líneas por componente, uso de `<PfSelect>`, `AbortController` en peticiones asíncronas).
   - Gobernanza de base de datos con tiers de impacto relacional y prevención de bucles infinitos en triggers (`pg_trigger_depth() > 1`).
   - Verificaciones estrictas de pertenencia de recursos (Anti-BOLA) en rutas de tutores y veterinarios.
   - Idempotencia determinista en pagos con Stripe mediante UUIDs RFC 4122.
2. **Ciclo de Vida de Git y CI:**
   - Implementación de [`src/test/agent-invariants.test.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/test/agent-invariants.test.ts).
   - Hook `.husky/pre-commit` que ejecuta invariantes y `tsc --noEmit` de forma obligatoria en commits locales.
   - Verificación automatizada en el flujo de integración continua (`ci.yml`).
3. **Fase 5 del Strangler Fig Completada:**
   - Sustitución física de la tabla `appointments` por una vista virtual `appointments` con triggers `INSTEAD OF` sobre `bookings` y `consultations`.
   - Repuntadas 10 foreign keys hacia `bookings(id)` preservando la compatibilidad con PostgREST.
4. **Eliminación Total de Supabase Directo en Componentes Cliente:**
   - El baseline de componentes `'use client'` que importaban Supabase directamente se redujo a 0. Todas las mutaciones y consultas pasan por Server Actions o Route Handlers.

---

## 2. Mapa de Brechas y Deuda Técnica

```
┌────────────────────────────────────────────────────────────────────────────┐
│                    MAPA DE BRECHAS Y ESTADO ACTUAL                         │
├────────────────────────────────────────────────────────────────────────────┤
│ 1. FASE 5 STRANGLER FIG  ──► [CERRADA] Cutover ejecutado y verificado 100%  │
│ 2. FRONTEND BFF RATCHET  ──► [CERRADA] 0 componentes cliente con Supabase  │
│ 3. GIT LIFECYCLE HOOKS   ──► [CERRADA] Pre-commit activo (Husky) & CI      │
│ 4. RESOLUCIÓN DE PERFIL  ──► [CERRADA] Lookup con admin para pet_owner RLS │
│ 5. STRIPE CONNECT        ──► [PENDIENTE] Liquidación y split fee en checkout│
└────────────────────────────────────────────────────────────────────────────┘
```

---

### Brechas Cerradas

#### Brecha 1: Fase 5 del Patrón Strangler Fig (Cutover de Citas) — [CERRADA]
- **Detalle:** Se repuntaron las 10 claves foráneas de tablas dependientes (`appointment_services`, `invoices`, `prescriptions`, `call_sessions`, `telehealth_sessions`) hacia `public.bookings(id)`.
- Se configuraron constraints duales en `bookings` para preservar la compatibilidad relacional de PostgREST.
- `appointments` opera como una vista con `security_invoker = true` e `INSTEAD OF INSERT/UPDATE/DELETE`.
- Las funciones RPC transaccionales operan directamente sobre la tabla base `bookings`.

#### Brecha 2: Eliminación de Consultas Supabase en Frontend Cliente — [CERRADA]
- **Detalle:** Todos los componentes de cliente (`'use client'`) interactúan exclusivamente a través de Server Actions (`src/app/actions/`) o endpoints tipados (`src/app/api/`).
- La suite [`src/test/agent-invariants.test.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/test/agent-invariants.test.ts) valida de forma automática que no existan excepciones permitidas (`LEGACY_BASELINE = []`).

#### Brecha 3: Verificación Automática en Pre-Commit — [CERRADA]
- **Detalle:** `.husky/pre-commit` bloquea commits locales si no superan:
  1. `pnpm vitest run src/test/agent-invariants.test.ts`
  2. `pnpm tsc --noEmit`

#### Brecha 4: Resolución de Perfil en Servicios para Tutores — [CERRADA]
- **Detalle:** Debido a que la tabla `profiles` restringe la lectura directa vía RLS para usuarios con rol `pet_owner`, los servicios de backend (`appointments.service.ts`, `consent.service.ts`, `patients.service.ts`) resuelven el `profile.id` mediante `createAdminClient()`. Esto previene falsos negativos de autorización (Anti-BOLA) en flujos de reserva y citas.

---

### Brechas Pendientes

#### Brecha 5: Integración de Marketplace en Stripe Connect Express — [PENDIENTE]
- **Estado Actual:** [`src/services/billing.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/billing.ts) utiliza el SDK oficial de Stripe e idempotencia determinista con UUIDs v4, pero los cobros se procesan directamente hacia la cuenta central de la plataforma.
- **Acciones Requeridas:**
  1. Integrar creación y vinculación de cuentas conectadas de veterinarios (`stripe.accounts.create({ type: 'express' })`) durante el onboarding.
  2. Añadir `payment_intent_data: { application_fee_amount, transfer_data: { destination: vetStripeAccountId } }` en las sesiones de checkout para transferir los fondos netos al profesional.
  3. Configurar listeners de webhooks de Connect (`account.updated`) en `/api/webhooks/payments`.

---

## 3. Estado de la Suite de Pruebas
- **Total de pruebas:** 903 tests pasando (100% de éxito).
- **Archivos de prueba:** 129 suites activas en Vitest.
- **Verificación estática:** 0 errores en `tsc --noEmit`.

