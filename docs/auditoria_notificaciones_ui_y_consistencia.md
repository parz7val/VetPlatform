# Auditoría de Notificaciones: Consistencia de UI, Design System y Arquitectura

**Fecha:** 2026-12-17  
**Alcance:** `src/lib/notifications/`, `src/services/notifications*.ts`, `src/hooks/useNotifications*.ts`, `src/components/shared/NotificationsBell.tsx`, `src/components/shared/NotificationsHistoryView.tsx`, `src/components/owner/DirectorioNotificationsBell.tsx`, `src/components/owner/AppointmentConfirmedToast.tsx`, `src/app/owner/notifications/`, `src/app/vet/(protected)/notifications/`, `src/components/vet/nav/`, `src/components/ui/toast.tsx`  
**Estado:** Unificación de UI, presentación, historial cross-rol y sistema global de toasts implementada (pendiente únicamente migrar el polling de `AppointmentConfirmedToast` a Realtime si se desea un solo canal de transporte)

---

## 1. Inventario de Componentes y Flujos Actuales

| Capa | Implementación | Consumidores |
| :--- | :--- | :--- |
| **Catálogo de tipos** | `NOTIFICATION_TYPES` (`20` tipos) y constantes de polling en `src/lib/notifications/constants.ts`. | `insert.ts`, `DirectorioNotificationsBell.tsx`, `NotificationsHistoryClient.tsx`, `AppointmentConfirmedToast.tsx`. |
| **Persistencia servidor** | `insertNotification` / `insertNotifications` en `src/lib/notifications/insert.ts`; servicio BFF `src/services/notifications.service.ts` y Server Actions `src/app/actions/notifications.ts`; endpoint REST `src/app/api/owner/notifications/route.ts`. | Outbox handlers, APIs de citas/informes, `useNotifications`, `useNotificationsHistory`. |
| **Tiempo real y estado** | `src/hooks/useNotifications.ts` (no leídas vía Server Actions + Supabase Realtime) y `src/hooks/useNotificationsHistory.ts` (historial vía `GET /api/owner/notifications` + Realtime). | `DirectorioNotificationsBell.tsx`, `useOwnerIncomingCall.ts`, `NotificationsHistoryClient.tsx`. |
| **Campana in-app (Owner)** | `src/components/owner/DirectorioNotificationsBell.tsx` (campana, badge, dropdown, `ConsentModal`, sonido Web Audio API por evento `pf:new_notification`). | `src/components/owner/OwnerTopHeader.tsx`. |
| **Historial (Owner)** | `src/app/owner/notifications/NotificationsHistoryClient.tsx`. | `/owner/notifications`. |
| **Toast persistente (Owner)** | `src/components/owner/AppointmentConfirmedToast.tsx` (polling cada `20_000 ms` a `/api/owner/appointments/recent-confirmed`). | `src/components/owner/OwnerBottomNav.tsx`. |
| **Toasts efímeros locales** | `TeamToastList.tsx`, `WizardContainer.tsx` (`errorToast`), `ProductBuyBox.tsx` (`addedToast`), `PrescriptionShareClient.tsx`, `PetDocsTab.tsx` (`ToastItem[]`). | Pantallas aisladas de vet/owner. |
| **Navegación Vet** | `VetDesktopSidebar.tsx`, `VetMobileHeader.tsx`, `VetMobileBottomNav.tsx`, `VetNavBadge.tsx`. | Solo badge numérico de `pendingAppointments` y `VetIncomingCallModal.tsx`. |

---

## 2. Hallazgos de Consistencia (Design System y Arquitectura)

### 2.1. Asimetría entre Roles (`pet_owner` vs `veterinarian` y `superadmin`)
- Aunque el backend (`src/lib/notifications/insert.ts`, `src/services/outbox/handlers.ts`, `src/app/api/vet/appointments/[id]/accept/route.ts`) sí persiste notificaciones in-app en la tabla `notifications` para veterinarios (`appointment_request`, `appointment_cancelled`, `immediate_alert`, etc.), **el portal veterinario carece de campana in-app y de vista de historial** en `VetDesktopSidebar.tsx` y `VetMobileHeader.tsx`.
- El veterinario únicamente recibe el contador de citas pendientes (`NavBadge` en `/vet/appointments`) y el modal de llamada entrante (`VetIncomingCallModal`). `AdminLayout` tampoco expone centro de notificaciones.

### 2.2. Duplicación de Mapeo Visual (`getNotifStyle`) y Desconexión de Tokens
- `DirectorioNotificationsBell.tsx` (líneas 26–67) y `NotificationsHistoryClient.tsx` (líneas 20–61) duplican exactamente el mismo `switch` de `19` casos sobre `NOTIFICATION_TYPES`:
  - `DirectorioNotificationsBell.tsx` devuelve clases Tailwind arbitrarias (`bg-green-50 text-green-600`, `bg-rose-50 text-rose-500`, `bg-teal-50 text-teal-600`).
  - `NotificationsHistoryClient.tsx` devuelve colores hex inline (`#f0fdf4`, `#16a34a`, `#fff1f2`, `#e11d48`).
- Ninguno consume los tokens semánticos centrales de `src/app/globals.css` (`--vp-success`, `--vp-warning`, `--vp-danger`, `--vp-info`, `--vp-brand`) ni comparte un diccionario único de estilo/etiqueta.

### 2.3. Fragmentación de Toasts y Feedback Efímero (6 Implementaciones Distintas)
No existe un proveedor único de toasts en el Design System (`src/components/ui/` no tiene componente `Toast` ni `Toaster`):
1. `AppointmentConfirmedToast.tsx`: usa un bloque `<style>` inline, estilos inline con gradiente verde hardcoded (`#16a34a`, `#15803d`) y un fallback `--vp-coral, #3ba99c`.
2. `TeamToastList.tsx`: usa estilos inline (`#f0fdf4`, `#fef2f2`, `zIndex: 9999`) y referencia `animation: 'vp-slide-up 0.22s ease'` (keyframe no definido en `globals.css`).
3. `WizardContainer.tsx`: renderiza un banner/toast de error propio con clases Tailwind `bg-red-*` y botón `✕` en texto plano.
4. `ProductBuyBox.tsx`, `PrescriptionShareClient.tsx` y `PetDocsTab.tsx`: implementan estados y timers locales independientes para feedback de acciones.

### 2.4. Doble Canal de Transporte en Owner (Realtime + Polling Redundante)
- `useNotifications.ts` mantiene una suscripción Realtime a `postgres_changes` sobre `notifications` (`recipient_id=eq.${profileId}`).
- En paralelo, `AppointmentConfirmedToast.tsx` ejecuta polling HTTP cada `20_000 ms` contra `/api/owner/appointments/recent-confirmed`, duplicando tráfico y lógica de estado visto (`localStorage`) para un evento (`appointment_confirmed`) que ya entra por Realtime.

### 2.5. Brechas de Accesibilidad, UX Nativa e Identidad Heredada
- **Accesibilidad en campana:** El botón `<button>` en `DirectorioNotificationsBell.tsx:156` carece de `aria-label`, `aria-expanded={dropdownOpen}` y `aria-haspopup="true"`.
- **Diálogo nativo bloqueante:** `NotificationsHistoryClient.tsx:126` usa `window.confirm(...)` para vaciar el historial, lo cual rompe la consistencia visual del Design System y resulta inadecuado en WebViews móviles (Capacitor).
- **Prefijos heredados `pf:` / `pf_`:** `useNotifications.ts:131` y `DirectorioNotificationsBell.tsx:123` disparan y escuchan el evento `pf:new_notification` (nomenclatura previa a `vp-`).
- **Rutas asimétricas en datos:** `useNotifications` consume Server Actions (`src/app/actions/notifications.ts` -> `src/services/notifications.service.ts`), mientras `useNotificationsHistory` y `NotificationsHistoryClient` consumen `/api/owner/notifications`.

---

## 3. Avance de Unificación Aplicado (2026-12-17)

1. **Presentación única (`src/lib/notifications/presentation.ts`):**
   - `getNotificationMeta(type)` e `isUrgentNotificationType(type)` consolidan el mapeo de todos los `NOTIFICATION_TYPES` usando tokens `--vp-*` (`--vp-success*`, `--vp-danger*`, `--vp-warning*`, `--vp-info*`, `--vp-brand*`), eliminando la duplicación previa entre `DirectorioNotificationsBell.tsx` y `NotificationsHistoryClient.tsx`.
2. **Campana e historial compartidos entre Owner y Veterinario:**
   - Creados `src/components/shared/NotificationsBell.tsx` (con `aria-label`, `aria-expanded`, `aria-haspopup="menu"`, cierre por `Escape` y soporte `align="left" | "right"`) y `src/components/shared/NotificationsHistoryView.tsx` (con `ConfirmDialog`, `EmptyState` y `useToast`).
   - Integrada la campana en `VetDesktopSidebar.tsx` y `VetMobileHeader.tsx` vía `VetLayout.tsx`, junto con la ruta `/vet/notifications` (`src/app/vet/(protected)/notifications/page.tsx`) y el endpoint compartido `/api/notifications` (`src/app/api/notifications/route.ts`).
   - `DirectorioNotificationsBell.tsx` y `NotificationsHistoryClient.tsx` quedaron como wrappers compatibles hacia los componentes compartidos.
3. **Sistema global de Toasts (`src/components/ui/toast.tsx`):**
   - Migrados `TeamClientPage.tsx` (eliminado `TeamToastList.tsx`), `WizardContainer.tsx`, `PetDocsTab.tsx`, `PrescriptionShareClient.tsx` y `ProductBuyBox.tsx` hacia `useToast()` + `ConfirmDialog`.
   - `AppointmentConfirmedToast.tsx` actualizado para consumir tokens `--vp-success-fg`, `--vp-brand-dark` y `--vp-brand`.
   - Normalizado el evento de notificación en `useNotifications.ts` a `vp:new_notification`.

### Pendiente Opcional
- Evaluar reemplazar el polling HTTP de 20s en `AppointmentConfirmedToast.tsx` por escucha directa del evento Realtime `appointment_confirmed` si se requiere eliminar la petición periódica a `/api/owner/appointments/recent-confirmed`.
