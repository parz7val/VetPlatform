# Informe de Auditoría Global: Arquitectura Temporal y Eliminación de Desfases de Horario (Petfhans Platform)

Este documento recopila la evaluación exhaustiva de todas las áreas del sistema que procesan fechas, horas, agendas y políticas de cancelación, garantizando que **toda la verdad temporal dependa de la Base de Datos y de formatos neutros**.

---

## Principio Arquitectónico Central

Para eliminar cualquier posibilidad de descalce entre el navegador del cliente (tutores/veterinarios en distintas zonas del mundo) y el servidor de la base de datos:

1. **Persistencia Desacoplada**: Las fechas se almacenan como `DATE` (`YYYY-MM-DD`) y las horas como `TIME` (`HH:MM:SS`), manteniendo el horario local de la atención clínica sin desfasajes de UTC.
2. **Cálculos Neutros en Minutos**: Todas las comparaciones de bloques horarios, descansos (`rest_minutes`) y duraciones se convierten a minutos enteros desde las 00:00 (`timeToMinutes`).
3. **Verdad Atómica en PostgreSQL**: Las verificaciones de expiración y políticas de anticipación se ejecutan dentro del motor de base de datos PostgreSQL usando `NOW()`.
4. **Estandarización `getLocalDateString()`**: Reemplazo de invocaciones inseguras a `toISOString().split('T')[0]` por `getLocalDateString()` en [`src/lib/utils/time.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/lib/utils/time.ts) para evitar la mutación de fecha al operar en horarios nocturnos.

---

## Matriz de Auditoría por Área Afectada

### 1. Agendado y Selección de Horarios (Frontend / Client Wizard)
- **Archivos**: [`Step7Schedule.tsx`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/owner/appointments/book/steps/Step7Schedule.tsx), [`useBookingSlots.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/owner/appointments/book/hooks/useBookingSlots.ts)
- **Evaluación**: La selección viaja como cadena de texto explícita (`'2026-07-25'`, `'14:30'`). No se instancian objetos `Date` locales para serialización, previniendo mutaciones por huso horario en el navegador.
- **Estado**: ✅ OK - Libre de desfase.

### 2. Motor de Disponibilidad y Generación de Slots (Backend API)
- **Archivos**: [`/api/appointments/slots/route.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/api/appointments/slots/route.ts)
- **Evaluación**: Para determinar el día de la semana (`day_of_week`), el backend utiliza `new Date(date + 'T12:00:00').getDay()`. El offset de mediodía actúa como colchón de 12 horas evitando desvíos por husos de servidor (+12 / -12).
- **Estado**: ✅ OK - Libre de desfase.

### 3. Vista de Agenda del Veterinario y Dashboard
- **Archivos**: [`src/app/vet/(protected)/appointments/page.tsx`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/vet/(protected)/appointments/page.tsx), [`src/app/vet/(protected)/dashboard/page.tsx`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/vet/(protected)/dashboard/page.tsx)
- **Evaluación**: Se implementó `getLocalDateString()` para determinar la fecha del día actual sin descalces nocturnos hacia la fecha de mañana en UTC.
- **Estado**: ✅ OK - Corregido y blindado.

### 4. Registro de Vacunas y Directorio Público
- **Archivos**: [`src/app/api/owner/vaccines/route.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/api/owner/vaccines/route.ts), [`src/app/directorio/page.tsx`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/directorio/page.tsx), [`src/app/api/vet/appointments/recent-unlinked/route.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/api/vet/appointments/recent-unlinked/route.ts)
- **Evaluación**: Estandarizados con `getLocalDateString()`.
- **Estado**: ✅ OK - Corregido y blindado.

### 5. Verificación de Colisiones y Descansos (PostgreSQL ACID)
- **Archivos**: Trigger `check_appointment_overlap_trigger` (Migración 131) y RPC `create_appointment_with_services` (Migración 132).
- **Evaluación**: Evalúa solapamientos `OVERLAPS` de intervalos `(appointment_date + appointment_time)` exclusivamente entre registros del mismo día (`appointment_date`).
- **Estado**: ✅ OK - Libre de desfase.

### 6. Políticas de Cancelación y Reprogramación (RPC PostgreSQL)
- **Archivos**: RPC `check_appointment_time_diff` (Migración 134).
- **Evaluación**: Corregido en la Migración 134 para evaluar `(appointment_date + appointment_time) >= (NOW() + interval)`, eliminando referencias hardcodedas como `'Europe/Madrid'` o `AT TIME ZONE 'UTC'`.
- **Estado**: ✅ OK - Libre de desfase.

---

## Pruebas de Verificación y Estabilidad

- **Pruebas Automatizadas (Vitest)**: 38 archivos pasaron (**903 tests en 129 suites green**).
- **Verificación de Tipos TypeScript (`tsc`)**: 0 errores en compilación.
