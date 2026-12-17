# Diagnóstico de Componentes Huérfanos
**Fecha de corte:** 2026-12-17  
**Objetivo:** Identificar componentes en el directorio `src/` sin referencias de importación (`in-degree = 0`) y clasificar si su eliminación es segura o si corresponden a módulos vNext pendientes de montaje.
**Método:** Análisis de dependencias cruzado con comprobación textual en `src/`.

---

> **Estado de Ejecución (2026-12-17):** De los 19 componentes listados en el diagnóstico inicial de 2026-07-12, **15 ya fueron eliminados** del repositorio (`ClientStorefront.tsx`, `PetFiles.tsx`, `VetPetsFilter.tsx`, `PetCoverBanner.tsx`, `VetTeamCard.tsx`, `CareRequestForm.tsx`, `TutorChatWidget.tsx`, `BillingWidget.tsx`, `AiAssistantWidget.tsx`, `RecipesWidget.tsx`, `GreetingHeader.tsx`, `OwnerCalendarView.tsx`, `PetInfoTab.tsx`, `LogoutButton.tsx` de owner y `AppointmentFlowModal.tsx`). Asimismo, se verificó empíricamente que `AppointmentConfirmedToast.tsx` **sí está activo** (importado en `src/components/owner/OwnerBottomNav.tsx`).

## 1. Módulos Sin Montar en el Árbol Actual (`in-degree = 0`)

Estos 3 componentes permanecen en `src/` sin importaciones directas activas en vistas actuales:

* **`src/components/directorio/OwnerVetNetwork.tsx`** — Red de clínicas del tutor (la obtención de datos vía `@/services/owner/vetNetwork` sí está activa en `src/app/directorio/settings/page.tsx`, `src/app/owner/messages/page.tsx` y `src/app/api/owner/vet-network/route.ts`).
* **`src/components/vet/NewConversationButton.tsx`** — Botón de nueva conversación (sin `NewConversationModal` presente en `src/components/vet/`).
* **`src/components/owner/appointments/AppointmentsRightSidebar.tsx`** — Panel lateral derecho de citas para tutores.

## 2. Componentes Obsoletos del Diagnóstico Inicial — Estado Verificado

* **`src/components/owner/LogoutButton.tsx`** — Eliminado. Reemplazado por `src/components/shared/LogoutButton.tsx`.
* **`src/components/owner/appointment-flow/AppointmentFlowModal.tsx`** — Eliminado.
* **`src/components/owner/AppointmentConfirmedToast.tsx`** — **No obsoleto (reclasificado como activo)**. Está importado y montado en `src/components/owner/OwnerBottomNav.tsx` y consume `formatDate` de `@/lib/utils/date`.
