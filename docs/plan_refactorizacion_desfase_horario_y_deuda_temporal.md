# Plan de Refactorizacion Temporal: Evidencia de Bugs, Malas Practicas y Matriz de Correccion

**Estado de Ejecucion:** CERRADO (17 de Diciembre de 2026) — Todas las fases (1 a 4) han sido implementadas y verificadas en codigo.

Este documento registra el diagnostico empirico historico, la evidencia previa de vulnerabilidades por desfase horario (*timezone skew*) y la hoja de ruta ejecutada para su refactorizacion en VetPlatform (Petfhans Platform).

> **Verificacion empirica actual:**
> - **Fase 1:** Resuelta (`active-call/route.ts`, `useVetIncomingCall.ts`, `useOwnerIncomingCall.ts` usan `getLocalDateString(..., 'Europe/Madrid')`). 0 ocurrencias de `.toISOString().split('T')[0]` en `src/`.
> - **Fase 2:** Resuelta (`owner-classify.ts` usa `isAppointmentPastOrFuture`; `owner-calendar.ts` usa `Date.UTC` y estado precalculado en servidor; `vet/(protected)/dashboard/page.tsx` usa `getLocalDateString` + `Date.UTC`).
> - **Fase 3:** Resuelta (`appointments/immediate/route.ts`, `creation.service.ts` y `appointments-reconciliation.ts` usan `getLocalDateString` / `getLocalTimeString`).
> - **Fase 4:** Resuelta (0 concatenaciones `+ 'T12:00'` en componentes/servicios, 0 llamadas directas a `.toLocaleDateString(...)` fuera de `src/lib/utils/date.ts`, y `src/components/vet/agenda/utils.ts` delega en `@/lib/utils/date` y `@/lib/utils/time`).
> - **Anti-Patron 6:** 0 ocurrencias de `v_appt_timestamp` en `supabase/migrations/`.

---

## 1. Fundamento Arquitectonico y Diagnostico de Causa Raiz

En Petfhans Platform conviven dos categorias cronologicas ontologicamente distintas:

1. **Instante Universal (UTC)**:
   - **Persistencia PostgreSQL**: Columnas `TIMESTAMPTZ` (`created_at`, `updated_at`, `call_sessions.started_at`, `audit_logs`).
   - **Semantica**: Marca un punto absoluto e inmutable en la linea temporal global.
   - **Manejo correcto**: Formato ISO 8601 con sufijo `Z` (`2026-09-20T19:30:00.000Z`).
2. **Slot Wall-Clock de Clinica**:
   - **Persistencia PostgreSQL**: Columnas `DATE` (`appointment_date`) y `TIME` (`appointment_time`), acompanadas de configuracion de turnos en `clinic_schedules`.
   - **Semantica**: Posicion fija de las manecillas del reloj en la sede de la clinica (zona horaria canonica: `Europe/Madrid`). No posee huso horario intrinseco.
   - **Manejo correcto**: Cadenas calendarias puras (`YYYY-MM-DD` y `HH:MM`). Deben compararse lexicograficamente o mediante proyeccion explicita a la zona horaria de la clinica.

### Causa Raiz de las Fallas Identificadas

La totalidad de los defectos temporales en la plataforma se originan cuando:
- Se convierte un **Slot Wall-Clock** a objeto `Date` de JavaScript asumiendo medianoche UTC o medianoche local del cliente.
- Se procesa la fecha actual utilizando `.toISOString().split('T')[0]` en entornos donde el huso horario local difiere de UTC.
- Se concatenan artificios de texto como `+ 'T12:00'` para mitigar sintomas visibles en lugar de tratar la causa estructural.

---

## 2. Evidencia de Bugs y Anti-Patrones en el Codigo

### Anti-Patron 1: Mutacion de Fecha por `.toISOString().split('T')[0]`

#### Evidencia en Codigo
Se identificaron 25 ocurrencias en el repositorio. Casos criticos en produccion:

```ts
// src/app/api/appointments/active-call/route.ts (Línea 72)
const todayStr = new Date().toISOString().split('T')[0]
const isPastDate = apptInfo?.appointment_date && apptInfo.appointment_date < todayStr

// src/hooks/useVetIncomingCall.ts (Línea 23)
const todayStr = new Date(now).toISOString().split('T')[0]
const isPastDate = Boolean(appointmentDate && appointmentDate < todayStr)

// src/hooks/useOwnerIncomingCall.ts (Línea 182)
const todayStr = new Date().toISOString().split('T')[0]
if (!meta?.appointment_date || meta.appointment_date >= todayStr) { ... }
```

#### Mecanismo del Defecto
El metodo nativo `.toISOString()` siempre proyecta el objeto `Date` a meridiano cero (UTC).
- En regiones con huso horario negativo (por ejemplo, clientes o tutores en America: UTC-4 / EDT o UTC-3 / ART), entre las 20:00 y las 23:59 locales, en UTC ya es el dia siguiente.
- Si hoy es `2026-09-20` a las 21:00 locales, `.toISOString().split('T')[0]` devuelve `'2026-09-21'`.
- La condicion `'2026-09-20' < '2026-09-21'` evalua a `true`, marcando una cita que se esta atendiendo en ese instante como `isPastDate = true`.

#### Consecuencia en Produccion
1. La ruta `/api/appointments/active-call` finaliza abruptamente la sesion WebRTC en curso (`call_sessions` pasa a `status: 'ended'`) porque asume que pertenece a un dia pasado.
2. Los hooks de llamada entrante en el navegador del veterinario (`useVetIncomingCall`) y del tutor (`useOwnerIncomingCall`) suprimen la alerta sonora y el modal de respuesta a partir de las 20:00 horas locales.

---

### Anti-Patron 2: Desfase de Inicio de Mes en Agrupaciones y Dashboards

#### Evidencia en Codigo
```ts
// src/app/vet/(protected)/dashboard/page.tsx (Líneas 60-65)
const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  .toISOString()
  .split('T')[0]
const endOfMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
  .toISOString()
  .split('T')[0]
```

#### Mecanismo del Defecto
El constructor `new Date(year, month, 1)` instancia el primer dia del mes a las `00:00:00` en la zona horaria local del runtime.
- En servidores o entornos con huso horario positivo (por ejemplo, España en horario de verano CEST / UTC+2), la medianoche del 1 de septiembre (`2026-09-01T00:00:00+02:00`) corresponde exactamente a las `22:00:00` del 31 de agosto en UTC (`2026-08-31T22:00:00Z`).
- Al ejecutar `.toISOString().split('T')[0]`, `startOfMonth` se convierte en `'2026-08-31'`.

#### Consecuencia en Produccion
El dashboard del veterinario consulta citas y facturas del mes mediante:
```ts
.or(`and(appointment_date.gte.${startOfMonth},appointment_date.lte.${endOfMonth})`)
```
Al recibir `'2026-08-31'`, las consultas del mes incorporan citas y facturacion del ultimo dia del mes previo, distorsionando las metricas financieras y los conteos de consultas mensuales.

---

### Anti-Patron 3: Evaluacion de Slots en la Zona Horaria Local del Runtime (SSR vs Cliente)

#### Evidencia en Codigo
```ts
// src/lib/appointments/owner-classify.ts (Líneas 58-64)
if (a.appointment_date && a.appointment_time) {
  const [year, month, day] = a.appointment_date.split('-').map(Number)
  const [hour, min] = a.appointment_time.split(':').map(Number)
  const slot = new Date(year, month - 1, day, hour, min)
  if (!Number.isNaN(slot.getTime()) && slot.getTime() < now.getTime()) {
    isPastSlot = true
  }
}
```

#### Mecanismo del Defecto
El constructor `new Date(year, month - 1, day, hour, min)` interpreta los enteros en la zona horaria de la maquina que lo ejecuta:
- Durante el Server-Side Rendering (SSR) en Next.js (servidor configurado en UTC), `slot` se interpreta como hora UTC. Una cita a las 18:00 de Madrid (16:00 UTC) se instancia como las 18:00 UTC (las 20:00 de Madrid).
- Durante la rehidratacion en el navegador del tutor (por ejemplo, un usuario en UTC-4), `slot` se instancia en UTC-4.
- `slot.getTime() < now.getTime()` genera resultados contradictorios entre el HTML generado por el servidor y el estado del DOM en el navegador.

#### Consecuencia en Produccion
1. Provoca errores de hidratacion en React: *Text content does not match server-rendered HTML*.
2. Citas confirmadas para el dia de hoy se clasifican prematuramente como `'expired'` o `'past'`, impidiendo al tutor acceder al boton de ingreso a la sala de videollamada.

---

### Anti-Patron 4: Entidad Hibrida en Creacion de Citas Inmediatas

#### Evidencia en Codigo
```ts
// src/app/api/appointments/immediate/route.ts (Líneas 44-46)
const now  = new Date()
const date = now.toISOString().split('T')[0] // Fecha en UTC
const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00` // Hora local de Node
```

#### Mecanismo del Defecto
Se ensambla un registro utilizando simultaneamente dos relojes incompatibles:
- `date` extrae el ano-mes-dia de la representacion UTC.
- `time` extrae horas y minutos utilizando los metodos locales del servidor (`now.getHours()`).
- Si el servidor opera en UTC y la hora local de Espana son las 00:30 (donde en UTC son las 22:30 del dia anterior), se graba la cita con la fecha del dia anterior pero con la hora del servidor, creando registros anomalos.

---

### Anti-Patron 5: El Parche Sistematico `+ 'T12:00'` y `+ 'T12:00:00'`

#### Evidencia en Codigo
Detectado en 42 archivos de componentes y servicios (por ejemplo, `AppointmentDetailActions.tsx`, `DayDrawer.tsx`, `PetHistorialTab.tsx`, `AgendaHeader.tsx`, `overlaps.service.ts`):

```tsx
// src/app/vet/(protected)/appointments/[id]/AppointmentDetailActions.tsx (Línea 280)
new Date(appointmentDate + 'T12:00:00').toLocaleDateString('es-ES', { ... })

// src/components/owner/tabs/PetHistorialTab.tsx (Línea 30)
new Date(item.visit_date?.includes('T') ? item.visit_date : `${item.visit_date}T12:00:00`).toLocaleDateString(...)
```

#### Mecanismo del Defecto y Riesgo
Este patron se introdujo historicamente como mitigacion rapida para evitar que `new Date("YYYY-MM-DD")` retrocediera un dia en husos horarios al oeste de Greenwich.
- **Riesgo 1**: Si el backend o una vista entrega una fecha que ya contiene formato ISO extendido (`2026-09-20T14:30:00`), la concatenacion genera `2026-09-20T14:30:00T12:00:00`, lo cual produce `Invalid Date` y detiene el renderizado de la interfaz.
- **Riesgo 2**: Dispersa logica de formateo no estandarizada a lo largo de decenas de componentes, eludiendo la utilidad centralizada `formatDate()` de `@/lib/utils/date`.

---

### Anti-Patron 6: Coercion Implicita en Funciones RPC de PostgreSQL

#### Evidencia en Codigo
```sql
-- supabase/migrations_archive_pre_baseline/20260101000191_134_fix_timezone_time_diff_rpc.sql (Líneas 24-27)
v_appt_timestamp := (v_appt_date + v_appt_time);

IF v_appt_timestamp >= (NOW() + (p_min_hours || ' hours')::interval) THEN
    RETURN TRUE;
```

#### Mecanismo del Defecto
- La expresion `(v_appt_date + v_appt_time)` produce un tipo `TIMESTAMP WITHOUT TIME ZONE`.
- La funcion `NOW()` devuelve un tipo `TIMESTAMPTZ` (con zona horaria UTC en Supabase).
- Al comparar ambos operandos, PostgreSQL realiza una coercion de tipos implicita utilizando el huso de la sesion del servidor de base de datos (`UTC`), asumiendo que el horario agendado de la clinica en Espana corresponde a la hora UTC.

#### Consecuencia en Produccion
Las validaciones de ventanas minimas de cancelacion (por ejemplo, cancelaciones con mas de 2 horas de anticipacion) operan con un error sistematico de 1 o 2 horas dependiendo del periodo estacional de Espana (CET / CEST).

---

## 3. Plan de Refactorizacion Paso a Paso

Para ejecutar una refactorizacion segura sin regresiones funcionales ni downtime, el plan se estructura en 4 fases ordenadas por criticidad y desacoplamiento.

```mermaid
flowchart TD
    Fase1["Fase 1: Blindaje de Videollamadas y Tiempo Real<br/>(active-call, useVetIncomingCall, useOwnerIncomingCall)"]
    Fase2["Fase 2: Unificacion de Clasificacion de Citas y Dashboards<br/>(owner-classify, owner-calendar, dashboard vet)"]
    Fase3["Fase 3: Backend de Citas, Reconciliacion y Persistencia<br/>(creation.service, immediate/route, reconciliation)"]
    Fase4["Fase 4: Consolidacion de UI y Erradicacion de '+ T12:00'<br/>(Consumo sistematico de @/lib/utils/date)"]

    Fase1 --> Fase2
    Fase2 --> Fase3
    Fase3 --> Fase4
```

---

### Fase 1: Blindaje de Videollamadas y Tiempo Real

Objetivo: Impedir la finalizacion involuntaria de llamadas en curso y asegurar la llegada de notificaciones de llamadas entrantes en horarios nocturnos.

#### Paso 1.1: Corregir deteccion de sesiones obsoletas en el Endpoint BFF
- **Archivo**: `src/app/api/appointments/active-call/route.ts`
- **Antes**:
  ```ts
  const todayStr = new Date().toISOString().split('T')[0]
  const isPastDate = apptInfo?.appointment_date && apptInfo.appointment_date < todayStr
  ```
- **Despues**:
  ```ts
  import { getLocalDateString } from '@/lib/utils/time'
  
  const todayStr = getLocalDateString(new Date(), 'Europe/Madrid')
  const isPastDate = Boolean(apptInfo?.appointment_date && apptInfo.appointment_date < todayStr)
  ```

#### Paso 1.2: Corregir calculo de caducidad en Hook del Veterinario
- **Archivo**: `src/hooks/useVetIncomingCall.ts`
- **Antes**:
  ```ts
  const todayStr = new Date(now).toISOString().split('T')[0]
  const isPastDate = Boolean(appointmentDate && appointmentDate < todayStr)
  ```
- **Despues**:
  ```ts
  import { getLocalDateString } from '@/lib/utils/time'
  
  const todayStr = getLocalDateString(new Date(now), 'Europe/Madrid')
  const isPastDate = Boolean(appointmentDate && appointmentDate < todayStr)
  ```

#### Paso 1.3: Corregir filtro de fecha en Hook del Tutor
- **Archivo**: `src/hooks/useOwnerIncomingCall.ts`
- **Antes**:
  ```ts
  const todayStr = new Date().toISOString().split('T')[0]
  if (!meta?.appointment_date || meta.appointment_date >= todayStr) {
  ```
- **Despues**:
  ```ts
  import { getLocalDateString } from '@/lib/utils/time'
  
  const todayStr = getLocalDateString(new Date(), 'Europe/Madrid')
  if (!meta?.appointment_date || meta.appointment_date >= todayStr) {
  ```

---

### Fase 2: Unificacion de Clasificacion de Citas y Dashboards

Objetivo: Eliminar fallos de hidratacion en SSR y asegurar metricas mensuales fidedignas en el panel profesional.

#### Paso 2.1: Migrar `classifyForOwner` a Comparacion Wall-Clock Pura
- **Archivo**: `src/lib/appointments/owner-classify.ts`
- **Antes**:
  ```ts
  const [year, month, day] = a.appointment_date.split('-').map(Number)
  const [hour, min] = a.appointment_time.split(':').map(Number)
  const slot = new Date(year, month - 1, day, hour, min)
  if (!Number.isNaN(slot.getTime()) && slot.getTime() < now.getTime()) {
    isPastSlot = true
  }
  ```
- **Despues**:
  ```ts
  import { isAppointmentPastOrFuture } from '@/lib/utils/time'
  
  const isPastSlot = isAppointmentPastOrFuture(
    a.appointment_date,
    a.appointment_time,
    now,
    'Europe/Madrid'
  ) === 'past'
  ```

#### Paso 2.2: Corregir evaluacion de editabilidad en el Calendario
- **Archivo**: `src/lib/appointments/owner-calendar.ts`
- **Antes**:
  ```ts
  const apptDateTime = new Date(`${a.appointment_date}T${a.appointment_time}`)
  const now = Date.now()
  if (apptDateTime.getTime() >= now) { ... }
  ```
- **Despues**:
  ```ts
  import { isAppointmentPastOrFuture, timeToMinutes } from '@/lib/utils/time'
  // Evaluacion respecto a la hora oficial de la clinica en Espana
  ```

#### Paso 2.3: Reemplazar calculo de rango mensual en Dashboard Veterinario
- **Archivo**: `src/app/vet/(protected)/dashboard/page.tsx`
- **Antes**:
  ```ts
  const startOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
    .toISOString()
    .split('T')[0]
  const endOfMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)
    .toISOString()
    .split('T')[0]
  ```
- **Despues**:
  ```ts
  import { getLocalDateString } from '@/lib/utils/time'
  
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1
  const monthStr = String(currentMonth).padStart(2, '0')
  const lastDayNum = new Date(currentYear, currentMonth, 0).getDate()
  
  const startOfMonth = `${currentYear}-${monthStr}-01`
  const endOfMonth = `${currentYear}-${monthStr}-${String(lastDayNum).padStart(2, '0')}`
  const todayIso = getLocalDateString(now, 'Europe/Madrid')
  ```

---

### Fase 3: Backend de Citas, Reconciliacion y Persistencia

Objetivo: Garantizar consistencia atomica en la creacion de citas y en los barridos de caducidad.

#### Paso 3.1: Sanitizar generacion de Citas Inmediatas
- **Archivo**: `src/app/api/appointments/immediate/route.ts`
- **Archivo**: `src/services/appointments/creation.service.ts`
- **Antes**:
  ```ts
  const now  = new Date()
  const date = now.toISOString().split('T')[0]
  const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:00`
  ```
- **Despues**:
  ```ts
  import { getLocalDateString, getLocalTimeString } from '@/lib/utils/time'
  
  const now = new Date()
  const date = getLocalDateString(now, 'Europe/Madrid')
  const time = `${getLocalTimeString(now, 'Europe/Madrid')}:00`
  ```

#### Paso 3.2: Corregir calculo del dia actual en la Reconciliacion
- **Archivo**: `src/lib/utils/appointments-reconciliation.ts`
- **Antes**:
  ```ts
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  const todayStr = `${year}-${month}-${day}`
  ```
- **Despues**:
  ```ts
  import { getLocalDateString } from '@/lib/utils/time'
  
  const now = new Date()
  const todayStr = getLocalDateString(now, 'Europe/Madrid')
  ```

---

### Fase 4: Consolidacion de UI y Erradicacion de `+ 'T12:00'`

Objetivo: Centralizar todo el renderizado de fechas de la interfaz bajo `src/lib/utils/date.ts`.

#### Paso 4.1: Migrar componentes a `formatDate()`
- Sustituir instancias de:
  ```tsx
  new Date(row.date + 'T12:00:00').toLocaleDateString('es-ES', { ... })
  ```
  Por:
  ```tsx
  import { formatDate } from '@/lib/utils/date'
  
  <span>{formatDate(row.date, 'medium', '—')}</span>
  ```

#### Paso 4.2: Deprecar utilidades redundantes en la Agenda
- **Archivo**: `src/components/vet/agenda/utils.ts`
- Reemplazar implementaciones locales de `formatDateEs`, `todayIso` y `shiftDate` por llamadas directas a las utilidades canónicas de `@/lib/utils/date` y `@/lib/utils/time`.

---

## 4. Matriz de Verificacion y Blindaje TDD

Para certificar la eliminacion definitiva de desfases horarios, cada fase debe validarse contra las suites de pruebas automatizadas:

```bash
# 1. Pruebas hermeticas de utilidades de fecha y zona horaria
npx vitest run src/lib/utils/__tests__/date.test.ts src/lib/utils/__tests__/time.test.ts

# 2. Pruebas de integracion de llamadas entrantes y salas WebRTC
npx vitest run src/hooks/__tests__/useOwnerIncomingCall.test.ts src/hooks/__tests__/useVetIncomingCall.test.ts

# 3. Pruebas de reglas e invariantes arquitecturales
npx vitest run src/test/agent-invariants.test.ts tests/agent-invariants.test.ts

# 4. Verificacion de tipos estaticos
npx tsc --noEmit
```

### Invariante de No Regresion

Ningun componente o servicio nuevo podra utilizar `.toISOString().split('T')[0]` sobre fechas locales o instanciar `new Date()` sin zona horaria explicita para logica de negocio o clasificacion temporal.
