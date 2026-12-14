# Diagnóstico de Componentes Huérfanos
**Fecha:** 2026-07-12
**Objetivo:** Identificar componentes en el directorio `src/` que no cuentan con referencias de importación (in-degree = 0) y clasificar si su eliminación es segura o si representaría una pérdida de trabajo para futuras implementaciones.
**Método:** Análisis de dependencias cruzado con comprobación textual rígida (`grep_search`).

> **ALERTA DE SEGURIDAD DEL CÓDIGO:** Tras una verificación profunda del código fuente de estos componentes, se ha determinado que **la inmensa mayoría NO son código muerto**, sino módulos de características avanzadas (WIP o vNext) totalmente desarrollados pero no montados en las vistas actuales. Su eliminación causaría daños graves al progreso del producto.

---

> **Estado de Ejecución:** La mayoría de los componentes obsoletos y experimentales identificados en este diagnóstico inicial (como `ClientStorefront.tsx`, `PetFiles.tsx`, `CareRequestForm.tsx`, `TutorChatWidget.tsx`, `BillingWidget.tsx`, `AiAssistantWidget.tsx`, `RecipesWidget.tsx`, `OwnerCalendarView.tsx`, `PetInfoTab.tsx`) ya han sido **depurados y eliminados del repositorio** para evitar dispersión arquitectónica y acoplamiento monolítico.

## 1. Módulos Avanzados (WIP / vNext) — En Desarrollo

Estos componentes contienen cientos de líneas de lógica funcional, flujos de subida de datos y maquetación compleja. Están temporalmente aislados (probablemente a la espera de la siguiente fase del *roadmap*). **Si se eliminan, se perderá un trabajo significativo e irrecuperable.**

*   **Ecommerce / Archivos (Shared)**
    *   `src/components/shared/ClientStorefront.tsx` (Tienda completa con filtrado por especie y categoría)
    *   `src/components/shared/PetFiles.tsx` (Gestor completo de subida de archivos médicos a `/api/files/upload`)
    *   `src/components/shared/VetPetsFilter.tsx`, `PetCoverBanner.tsx`, `VetTeamCard.tsx`
*   **Directorio y Solicitudes de Atención (Owner)**
    *   `src/components/directorio/OwnerVetNetwork.tsx` (Red de clínicas con estadísticas y chat)
    *   `src/components/directorio/CareRequestForm.tsx` (Formulario avanzado con lógica de especies soportadas)
*   **Módulo de Mensajería (Vet/Owner)**
    *   `src/components/vet/NewConversationButton.tsx` (y su modal `NewConversationModal`)
    *   `src/components/vet/pets/TutorChatWidget.tsx` (Maquetación interactiva del futuro chat de tutores)
*   **Panel Avanzado de Veterinarios**
    *   `src/components/vet/dashboard/BillingWidget.tsx` (Widget de facturación con gráficos *Sparkline* en SVG generados dinámicamente)
*   **Panel Avanzado de Propietarios**
    *   Widgets: `AiAssistantWidget.tsx`, `RecipesWidget.tsx`, `GreetingHeader.tsx`
    *   Vistas: `OwnerCalendarView.tsx`, `AppointmentsRightSidebar.tsx`, `PetInfoTab.tsx`

**Razón de aislamiento:** Son funcionalidades de las iteraciones futuras (v2) que aún no se han inyectado en el árbol de renderizado de la v1 actual.

---

## 2. Componentes Obsoletos — Candidatos para Deprecación

Estos componentes quedaron desconectados por refactorizaciones reales que consolidaron su lógica. **Pueden ser eliminados sin generar errores en el futuro.**

*   **`src/components/owner/LogoutButton.tsx`**
    *   **Motivo:** Fue reemplazado íntegramente por `src/components/shared/LogoutButton.tsx`. Las páginas ahora usan la versión global compartida.
*   **`src/components/owner/AppointmentConfirmedToast.tsx`**
    *   **Motivo:** Las notificaciones (toasts) ahora se manejan a nivel global (proveedores tipo `sonner` o `react-hot-toast`). Un componente dedicado y estático es obsoleto.
*   **`src/components/owner/appointment-flow/AppointmentFlowModal.tsx`**
    *   **Motivo:** El flujo de citas parece haber sido unificado o migrado a Server Components / Client Pages, haciendo que este modal legacy deje de tener referencias.

---
**Conclusión Definitiva:** 
Solo deben eliminarse los 3 componentes de la **Sección 2**. Los 16 componentes de la **Sección 1** representan el futuro técnico de la plataforma y su eliminación rompería la planificación del equipo de producto.
