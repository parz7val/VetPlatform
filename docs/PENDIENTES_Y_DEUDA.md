# Estado Tecnico, Pendientes y Deuda Consolidada — Petfhans Platform

**Fecha:** 2026-12-17  
**Rama de trabajo:** `release/product-v1`  
**Alcance:** Documento unico de seguimiento tecnico y de producto (consolida y reemplaza las notas previas de brechas, saneamiento temporal, componentes huerfanos y auditorias de Design System y notificaciones).

---

## 1. Hitos Consolidados y Cerrados

1. **Arquitectura Backend-For-Frontend (BFF) y Base de Datos:**
   - **Fase 5 Strangler Fig completada:** `appointments` opera como vista virtual con `security_invoker = true` y triggers `INSTEAD OF INSERT/UPDATE/DELETE` sobre `bookings` y `consultations`; claves foraneas dependientes (`appointment_services`, `invoices`, `prescriptions`, `call_sessions`, `telehealth_sessions`) apuntan a `public.bookings(id)`.
   - **Aislamiento cliente:** `0` componentes `'use client'` con importaciones de runtime de Supabase (`LEGACY_BASELINE = new Set<string>([])` verificado en `src/test/agent-invariants.test.ts`).
   - **Resolucion de perfil Anti-BOLA:** Lookup de `profile.id` via `createAdminClient()` en servicios de backend para usuarios `pet_owner` sujetos a RLS en `profiles`.
   - **Ciclo de calidad en Git y CI:** `.husky/pre-commit` valida `agent-invariants.test.ts` y `tsc --noEmit`; pipeline activo en `.github/workflows/ci.yml`.
2. **Saneamiento Temporal, Comentarios y Facturacion:**
   - Eliminadas todas las llamadas `.toISOString().split('T')[0]` sobre fechas locales, concatenaciones `+ 'T12:00'`, llamadas directas a `.toLocaleDateString(...)` fuera de `src/lib/utils/date.ts` y marcadores `ponytail:`.
   - Modularizacion de pasarela y facturacion en `src/services/billing/*` y `src/services/stripe/*`, manteniendo `src/services/billing.ts` como facade.
3. **Design System, Primitivos UI, Selects y Notificaciones:**
   - **Tokens y tipografia:** Variables shadcn (`--primary`, `--primary-foreground`, `--border`, `--input`, `--ring`) unificadas con `--vp-*` en `src/app/globals.css`; tipografia (`Bricolage_Grotesque`, `DM_Sans`) cargada via `next/font/google` en `src/app/layout.tsx` sin `@import` bloqueante; animacion `@keyframes vp-slide-up` registrada.
   - **Primitivos globales:** Creados `src/components/ui/toast.tsx` (`ToastProvider` montado en `src/app/layout.tsx`, hook `useToast`) y `src/components/ui/confirm-dialog.tsx` (`ConfirmDialog` con `role="alertdialog"`).
   - **Notificaciones cross-rol y toasts:** Presentacion unificada de los `20` `NOTIFICATION_TYPES` en `src/lib/notifications/presentation.ts` (`getNotificationMeta`, `isUrgentNotificationType`, evento `vp:new_notification`); campana e historial compartidos en `src/components/shared/NotificationsBell.tsx` y `src/components/shared/NotificationsHistoryView.tsx`; endpoint compartido `/api/notifications`; integracion en portal veterinario (`VetLayout.tsx`, `VetDesktopSidebar.tsx`, `VetMobileHeader.tsx`, `/vet/notifications`); wrappers compatibles en Owner; toasts locales migrados a `useToast()` y `AppointmentConfirmedToast.tsx` alineado con tokens `--vp-*`.
   - **Formularios `<VpSelect>`:** Descompuesto `src/components/shared/VpSelect.tsx` (<290 lineas, retirado de `KNOWN_LEGACY_MONOLITHS`) en `src/components/shared/vp-select/` y migrados los `28` `<select>` nativos en `16` archivos fuente (`0` elementos `<select>` HTML restantes en `src/`).
   - **Colores y reglas:** Sustituidos `#fff0f0` heredados en UI y sincronizadas `.agents/rules/pf-select.md`, `.agents/rules/skill-router.md` y `.agents/skills/petfhans-architecture-bff/SKILL.md`.
4. **Limpieza de Componentes Huerfanos:**
   - Eliminados `15` de los `19` componentes sin uso del inventario inicial; `src/components/owner/AppointmentConfirmedToast.tsx` confirmado activo (montado en `src/components/owner/OwnerBottomNav.tsx`).

---

## 2. Siguiente Bloque — Pendientes Priorizados

### Bloque 1: Cierre y Validacion de Release (`release/product-v1`)
1. Ejecutar compilacion de produccion (`pnpm build`) para verificar SSR, rutas nuevas (`/vet/notifications`, `/api/notifications`) y carga tipografica `next/font/google` tras la unificacion.
2. Validar manualmente o en navegador los flujos tocados: campana e historial en Vet (desktop y mobile), historial y toasts en Owner, `ConfirmDialog` y `<VpSelect>` en formularios de agenda/admin/vet.
3. Realizar push de los commits locales en `release/product-v1` hacia `origin/release/product-v1` cuando se apruebe el corte.

### Bloque 2: Continuacion de Design System y Notificaciones
1. Migrar progresivamente bloques `<style>` inline en componentes React hacia Tailwind / CSS modular y sustituir hexes `#3ba99c` residuales en componentes UI por `var(--vp-brand)` (manteniendo hexes literales unicamente en HTML de email en `src/lib/email.ts`, PDF o Canvas).
2. Definir si el tema oscuro (`.dark` en `src/app/globals.css`) y `src/components/shared/ClinicBranding.tsx` (actualmente stub) se implementan sobre `--vp-*` o se retiran.
3. **Opcional en notificaciones:** Evaluar sustituir el polling HTTP de `20_000 ms` en `src/components/owner/AppointmentConfirmedToast.tsx` por suscripcion Realtime directa al evento `appointment_confirmed`, y definir si `AdminLayout` requiere centro de notificaciones propio.

### Bloque 3: Deuda Estructural y Cobertura de Pruebas
1. **Descomposicion de monolitos (`KNOWN_LEGACY_MONOLITHS`):** Refactorizar progresivamente los `41` componentes heredados que aun superan 350 lineas en `tests/agent-invariants.test.ts` (principalmente agenda, messenger, prescripciones, video y pacientes).
2. **Modulos sin montar (`in-degree = 0`):** Decidir integracion o eliminacion definitiva de `src/components/directorio/OwnerVetNetwork.tsx`, `src/components/vet/NewConversationButton.tsx` y `src/components/owner/appointments/AppointmentsRightSidebar.tsx`.
3. **Pruebas omitidas y E2E:** Habilitar o actualizar las `6` suites con `describe.skip` en Vitest (`src/app/api/video/__tests__/webhook.route.test.ts`, `src/app/api/appointments/[id]/__tests__/call.security.test.ts`, `src/app/api/appointments/[id]/__tests__/call.get.test.ts`, `src/app/api/appointments/[id]/__tests__/video-presence.test.ts`, `src/app/api/webhooks/payments/__tests__/payments-webhook.test.ts`, `src/app/api/appointments/slots/__tests__/slots.test.ts`) y completar flujos Playwright pendientes de `docs/plan_de_testing_y_cobertura_pendiente.md`.

### Bloque 4: Diferido Post-v1
- **Stripe Connect Express (modo marketplace multi-cuenta):** `release/product-v1` procesa cobros hacia cuenta unica. Cuando se active marketplace, integrar onboarding de cuentas Express (`stripe.accounts.create`), `payment_intent_data` (`application_fee_amount` / `transfer_data`) en `src/services/billing/checkout.service.ts` y webhooks `account.updated` en `src/app/api/webhooks/payments/route.ts` y `src/services/stripe/webhook-handlers.service.ts`.

---

## 3. Linea Base de Verificacion (2026-12-17)

- **Invariantes arquitecturales:** `npx vitest run tests/agent-invariants.test.ts src/test/agent-invariants.test.ts` -> `2 passed` (`14 passed`).
- **Tipos TypeScript:** `npx tsc --noEmit` -> `0` errores.
- **Suite Vitest completa (`pnpm test:run`):** `178 passed | 6 skipped (184)` archivos; `1200 passed | 39 skipped (1239)` tests.
- **ESLint (`pnpm lint`):** `0` errores (`991` advertencias preexistentes `@typescript-eslint/no-explicit-any`).
