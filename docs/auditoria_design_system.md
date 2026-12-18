# Auditoría del Design System y Consistencia Visual

**Fecha:** 2026-12-17  
**Alcance:** `src/app/globals.css`, `src/app/layout.tsx`, `components.json`, `src/components/ui/`, `src/components/shared/`, reglas en `.agents/` y consumo en `src/`  
**Estado:** Unificación de cimientos ejecutada (tokens, tipografía, selects y primitivos de notificación cerrados; pendiente únicamente migración progresiva de `<style>` inline y definición de `.dark` / `ClinicBranding`)

---

## 1. Arquitectura Actual

El proyecto combina dos sistemas de diseño superpuestos sobre Tailwind CSS v4 (`@import "tailwindcss" source(none);` en `src/app/globals.css`):

1. **Sistema propio `--vp-*` (VetPlatform):**
   - Paleta base (`--dark-cyan`, `--ocean-mist`, `--pearl-aqua`, `--maya-blue`) y tokens de marca (`--vp-brand: #3ba99c`, `--vp-brand-dark: #21897e`, `--vp-brand-soft`, `--vp-brand-tint`, `--vp-brand-ink`).
   - Alias heredados `--vp-coral*` que apuntan a `--vp-brand*`.
   - Superficies (`--vp-bg`, `--vp-white`, `--vp-surface`), texto (`--vp-ink`, `--vp-muted`, `--vp-hint`), bordes (`--vp-border`, `--vp-border-md`, `--vp-border-width`), semánticos (`--vp-success*`, `--vp-warning*`, `--vp-danger*`, `--vp-info*`), radios (`--vp-r-*`), sombras (`--vp-shadow-*`), escala tipográfica (`--vp-text-*`) y utilidades CSS globales (`.vp-btn*`, `.vp-input`, `.vp-badge*`, `.vp-card*`, `.vp-select-*`).
   - Puente parcial hacia Tailwind v4 mediante `@theme` y `@theme inline`.
2. **Capa shadcn / Base UI (`components.json` con `style: "base-nova"`):**
   - Variables `oklch(...)` en `:root` y `.dark` (`--background`, `--foreground`, `--primary`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--chart-1..5`, `--sidebar-*`).
   - Primitivos en `src/components/ui/` (`button.tsx`, `select.tsx`, `status-badge.tsx`, `empty-state.tsx`, `search-input.tsx`, `skeleton.tsx`, `toggle.tsx`, `bubble.tsx`, `message.tsx`, `message-scroller.tsx`).

---

## 2. Hallazgos Empíricos

| Área | Hallazgo | Evidencia en Código | Severidad |
| :--- | :--- | :--- | :--- |
| **Reglas vs. Código** | Las reglas del repositorio exigen `PfSelect` y `--pf-coral`, pero ya no existen en el código. | `0` referencias a `PfSelect` y `0` a `--pf-*` en `src/`. El componente real es `src/components/shared/VpSelect.tsx` (`75` imports). | Alta |
| **Identidad de marca** | `--vp-coral` apunta a teal (`#3ba99c`), pero persisten hexes coral heredados y valores hardcoded. | `src/app/globals.css:21-32`; `79` ocurrencias de `#3ba99c`, `10` de `#21897e` y `11` de `#ff6b6b`/`#e85d56`/`#ff5a5f`/`#fff0f0` en `src/`. | Alta |
| **Colisión `--primary`** | `--primary` de shadcn es negro neutro (`oklch(0.205 0 0)`), distinto de `--vp-brand` (`#3ba99c`). | `src/app/globals.css:95`; `src/components/ui/button.tsx:11` (`bg-primary`) frente a `.vp-btn-primary` (`var(--vp-coral)`). | Alta |
| **Selects fragmentados** | Coexisten `VpSelect`, `ui/select.tsx` y `<select>` HTML nativos. | `75` imports de `VpSelect` (monolito de 545 líneas en `KNOWN_LEGACY_MONOLITHS`), `1` import de `ui/select` y `28` `<select>` nativos en `15` archivos de `src/`. | Alta |
| **Adopción de `ui/`** | Uso muy bajo de `src/components/ui/` frente a clases CSS globales. | `.vp-btn`: `68` ocurrencias; `ui/button`: `3` imports; `ui/empty-state`: `3`; `ui/toggle`: `3`; `ui/status-badge`: `2`; `ui/search-input`: `1`; `ui/skeleton`: `1`. | Media |
| **Estilos inline** | Alta dispersión de CSS embebido fuera de Tailwind y `globals.css`. | `94` etiquetas `<style` en `src/` (ej. `vp-dash`, `vd-container`, `pat-feed-card`, `vp-appt-toast`). | Media |
| **Tipografía y `@theme`** | Carga bloqueante por CSS `@import` y referencia circular de `--font-sans`. | `src/app/globals.css:1` usa `@import url('https://fonts.googleapis.com/...')` en lugar de `next/font/google` en `src/app/layout.tsx`; `globals.css:153-154` define `--font-sans: var(--font-sans);` sin definir `--font-sans` en `:root`. | Media |
| **Dark mode incompleto** | Existen clases `dark:` y `.dark` en `ui/`, pero `--vp-*` no tiene modo oscuro. | `39` clases `dark:` en `src/` (`ui/` y `agents-ui/`); `.dark` en `globals.css:365-397` no redefine `--vp-bg`, `--vp-surface` ni `--vp-ink`. | Baja |
| **Branding por clínica** | `ClinicBranding` está documentado como override de `--vp-brand*`, pero es un stub vacío. | `src/app/globals.css:20` vs `src/components/shared/ClinicBranding.tsx:1-3` (`return <>{children}</>`). | Baja |

### Detalle de los 28 `<select>` nativos detectados
Se concentran en 15 archivos:
- `src/app/admin/health-tips/AdminHealthTipsClient.tsx` (6)
- `src/app/admin/user-plans/components/PlanEditorModal.tsx` (3)
- `src/components/vet/clinical-form/PhysicalExamSection.tsx` (3)
- `src/components/vet/clinical-form/MedicationsAndVaccinesSection.tsx` (2)
- `src/app/admin/store/new/page.tsx` (2)
- `src/components/admin/store/EditProductForm.tsx` (2)
- `src/app/vet/consultation/[id]/components/informe/DraftVaccinesEditor.tsx` (1)
- `src/app/vet/consultation/[id]/components/informe/DraftMedicationsEditor.tsx` (1)
- `src/app/vet/(protected)/profile/page.tsx` (1)
- `src/app/vet/(protected)/appointments/[id]/components/CompletedAppointmentPanel.tsx` (1)
- `src/app/vet/(protected)/appointments/schedule/components/ScheduleBlockForm.tsx` (1)
- `src/app/admin/radar/AdminPetRadarClient.tsx` (1)
- `src/app/admin/users/UserProfileDrawer.tsx` (1)
- `src/components/vet/agenda/NewAppointmentModal.tsx` (1)
- `src/components/vet/patients/PatientListPanel.tsx` (1)
- `src/components/owner/appointments/AppointmentsClientLayout.tsx` (1)

*(Nota: la suma es 28 `<select>` en 16 archivos de código fuente).*

---

## 3. Avance de Unificación Aplicado (2026-12-17)

1. **Fuente única de tokens y tipografía (`src/app/globals.css`, `src/app/layout.tsx`):**
   - `--primary` y `--ring` de shadcn quedaron mapeados a `var(--vp-brand)` y `--border`/`--input` a `var(--vp-border)`/`var(--vp-border-md)`.
   - `Bricolage_Grotesque` y `DM_Sans` se cargan con `next/font/google` en `src/app/layout.tsx` mediante `--font-vp-display` y `--font-vp-body`, eliminando el `@import url(...)` bloqueante y la referencia circular de `--font-sans`.
   - Añadido `@keyframes vp-slide-up` en `src/app/globals.css`.
2. **Primitivos faltantes (`src/components/ui/`):**
   - Añadidos `src/components/ui/toast.tsx` (`ToastProvider`, `useToast`) montado globalmente en `src/app/layout.tsx` y `src/components/ui/confirm-dialog.tsx` (`ConfirmDialog`).
3. **Consolidación de selects y reglas:**
   - Descompuesto `src/components/shared/VpSelect.tsx` (<280 líneas, retirado de `KNOWN_LEGACY_MONOLITHS`) en `src/components/shared/vp-select/types.ts` y `VpSelectDropdown.tsx`.
   - Migrados los `28` `<select>` nativos en los `16` archivos hacia `<VpSelect>` (`0` elementos `<select>` nativos restantes en `src/`).
   - Actualizadas `.agents/rules/pf-select.md`, `.agents/rules/skill-router.md` y `.agents/skills/petfhans-architecture-bff/SKILL.md` a `VpSelect` y `var(--vp-brand)`.
   - Reemplazados hexes heredados `#fff0f0` en componentes de UI (`DocCard.tsx`, `invite/page.tsx`, `PrimaryVetSelect.tsx`, `global-error.tsx`).

### Pendientes Residuales de Medio Plazo
- Migrar progresivamente los bloques `<style>` inline a utilidades Tailwind / módulos CSS compartidos y sustituir `#3ba99c` en componentes UI (manteniendo hexes literales únicamente en plantillas HTML de email / PDF / Canvas).
- Definir explícitamente si `ClinicBranding` y `.dark` se implementan sobre `--vp-*` o se retiran.
