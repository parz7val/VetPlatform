# Documentación Técnica de Migración e Informe de Incidentes

> **ID de Migración:** `20260923010000_fix_postgis_geography_and_cleanup_drafts.sql`  
> **Fecha:** 23 de Septiembre de 2026  
> **Estado:** Listo para aplicar en Producción (`owoszanuthrijsptvmfr.supabase.co`)  
> **Impacto:** Alto (Estabilidad de Directorio, Geolocalización, Mantenimiento y Citas)

---

## 1. Contexto y Análisis de Causa Raíz (RCA)

La base de datos de producción registró dos incidentes recurrentes en los logs de PostgreSQL:

### Incidente A: `42704 type "geography" does not exist`
- **Ocurrencias:** 22 de Septiembre de 2026, 10:50:39, 10:50:47, 10:51:02, 10:52:40, 10:59:48.
- **Ruta de origen:** Peticiones a `/api/directorio/vets` (búsqueda de profesionales por proximidad) y `/api/vet/live-location` (envío de telemetría de ubicación).
- **Causa raíz:** 
  La función RPC `search_vets_proximity` utilizaba casteos no calificados `::geography` y dependía del `search_path` de la sesión. Al ejecutarse mediante roles restringidos o pooling de conexiones donde el esquema `extensions` no estaba incluido en el `search_path` de PostgreSQL, el analizador de tipos fallaba con código `42704`.

### Incidente B: `42703 column "id" does not exist`
- **Ocurrencias:** 21 de Septiembre de 2026, 23:30:00.
- **Ruta de origen:** Tarea de mantenimiento/cron invocando `/api/admin/cleanup-drafts` para limpiar borradores huérfanos de consultas.
- **Causa raíz:**
  La función nativa `cleanup_stuck_consultation_drafts()` no estaba creada en la base de datos de producción. El código de la API entraba en su bloque de contingencia (*fallback*) ejecutando:
  ```ts
  admin.from('consultation_drafts').update(...).select('id')
  ```
  La tabla `consultation_drafts` no posee una columna llamada `id` (su clave primaria canónica es `appointment_id`), desencadenando el error de columna inexistente `42703`.

---

## 2. Cambios Implementados en la Migración

El archivo [`20260923010000_fix_postgis_geography_and_cleanup_drafts.sql`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/supabase/migrations/20260923010000_fix_postgis_geography_and_cleanup_drafts.sql) aplica las siguientes soluciones de forma idempotente y segura:

### 2.1 PostGIS y Search Path Global
```sql
CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA extensions;

ALTER DATABASE postgres SET search_path TO "$user", public, extensions;
ALTER ROLE postgres SET search_path TO "$user", public, extensions;
ALTER ROLE authenticator SET search_path TO "$user", public, extensions;
ALTER ROLE anon SET search_path TO "$user", public, extensions;
ALTER ROLE authenticated SET search_path TO "$user", public, extensions;
```
- **Por qué:** Garantiza que cualquier cliente (Next.js con rol `authenticator` / `service_role` o llamadas anónimas) resuelva automáticamente las funciones espaciales (`ST_Distance`, `ST_MakePoint`, etc.) y el tipo `geography`.

### 2.2 Recreación Defensiva de `search_vets_proximity`
- Se forzó `SET search_path = public, extensions` en la cabecera de la función.
- Se calificaron los casteos de manera absoluta como `::extensions.geography` en lugar del casteo ambiguo `::geography`.
- Se mantiene la ofuscación visual a ~1.1 km (`floor(ST_Y(...) * 100.0) / 100.0`) y el ordenamiento de alto rendimiento por índice espacial GiST KNN (`<->`).

### 2.3 Creación de RPC Nativa `cleanup_stuck_consultation_drafts`
```sql
CREATE OR REPLACE FUNCTION public.cleanup_stuck_consultation_drafts()
RETURNS INTEGER AS $$
DECLARE
  affected_rows INTEGER;
BEGIN
  UPDATE public.consultation_drafts
  SET status = 'failed',
      updated_at = timezone('utc'::text, now())
  WHERE status = 'generating'
    AND updated_at < timezone('utc'::text, now()) - INTERVAL '10 minutes';
  
  GET DIAGNOSTICS affected_rows = ROW_COUNT;
  RETURN affected_rows;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public;
```
- **Por qué:** Ejecuta la limpieza de borradores estancados directamente en PostgreSQL a nivel atómico, evitando consultas de fallback propensas a errores de serialización o desajuste de columnas.

### 2.4 Columna `timezone` en `public.profiles`
```sql
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS timezone TEXT DEFAULT 'Europe/Madrid';
```
- **Por qué:** Sincroniza la base de datos de producción con el sistema unificado de citas y slots horarios (`/api/appointments/slots`), evitando futuros errores `42703 column profiles.timezone does not exist`.

---

## 3. Corrección Complementaria en el Código de la Aplicación

En el archivo [`src/app/api/admin/cleanup-drafts/route.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/api/admin/cleanup-drafts/route.ts), se corrigió la consulta de fallback:
- **Antes:** `.select('id')`
- **Después:** `.select('appointment_id')`

---

## 4. Plan de Ejecución y Verificación

1. **Aplicar Migración:**
   Copiar y ejecutar el contenido del archivo [`supabase/migrations/20260923010000_fix_postgis_geography_and_cleanup_drafts.sql`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/supabase/migrations/20260923010000_fix_postgis_geography_and_cleanup_drafts.sql) en el **SQL Editor de Supabase**.

2. **Verificación de Salud Posterior:**
   - Consultar `search_vets_proximity` con parámetros nulos o coordenadas de prueba para certificar que retorne código `200` y no `42704`.
   - Ejecutar `SELECT cleanup_stuck_consultation_drafts();` para confirmar que retorne un entero (número de registros saneados).
   - Consultar `SELECT id, timezone FROM public.profiles LIMIT 1;` para verificar la existencia de la columna.
