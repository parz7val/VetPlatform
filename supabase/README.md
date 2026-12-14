# Base de Datos y Supabase — Guía de Configuración

Este directorio contiene la estructura de la base de datos, migraciones de esquema SQL y archivos de configuración para Supabase.

## Requisito Crítico: Extensión PostGIS

Para habilitar las funciones de geolocalización (Ubicación en vivo de veterinarios y búsqueda por proximidad en el directorio), la base de datos de PostgreSQL **requiere tener activa la extensión PostGIS**. 

Si no está activa, la plataforma arrojará errores del tipo `type "geography" does not exist`.

### Cómo habilitar PostGIS en Supabase:

#### Opción A (Recomendado — Dashboard de Supabase)
1. Inicia sesión en tu panel de [Supabase](https://supabase.com).
2. Ve a **Database** (icono de cilindro en el menú lateral) -> **Extensions**.
3. Busca **postgis**.
4. Haz clic en el botón/interruptor para activarla.

#### Opción B (SQL Editor)
1. En tu panel de Supabase, ve a **SQL Editor**.
2. Abre una nueva pestaña de consulta y ejecuta el siguiente comando:
   ```sql
   CREATE EXTENSION IF NOT EXISTS postgis SCHEMA extensions;
   ```

### Resolución de Problemas: Si el error persiste

Si ya activaste la extensión pero el error `type "geography" does not exist` persiste, se debe a que el esquema `extensions` no está en la ruta de búsqueda (`search_path`) de los roles de conexión de tu aplicación.

Para solucionarlo, ejecuta la siguiente consulta en el **SQL Editor** de Supabase:
```sql
-- 1. Añadir el esquema 'extensions' a la ruta de búsqueda de la base de datos
ALTER DATABASE postgres SET search_path TO "$user", public, extensions;

-- 2. Asegurar la ruta de búsqueda para el rol de administrador
ALTER ROLE postgres SET search_path TO "$user", public, extensions;

-- 3. Asegurar la ruta de búsqueda para el rol de la API (Next.js)
ALTER ROLE authenticator SET search_path TO "$user", public, extensions;
```

---

## Estructura del Directorio

* `/migrations`: Contiene todos los archivos SQL secuenciales que componen el esquema del sistema (Tablas, Índices, RLS, triggers y funciones RPC).
* `seed.sql`: Script maestro de seed ejecutado automáticamente por Supabase CLI en reset/start.
* `SEED_GUIDE.md`: Documentación detallada de todas las cuentas de prueba (vets, tutores), contraseñas, mascotas y catálogo de tienda.
* `/seeds`: Scripts de seed modulares (`seed_10_vets.sql`, `seed_products.sql`, `seed_mock_data.sql`).
* `config.toml`: Configuración del entorno de desarrollo local de Supabase.
* `tests_raw`: Pruebas de integración de base de datos.

## Historial de `/migrations`

`/migrations` existió, fue **borrada deliberadamente** en el commit `b188d75` ("Delete supabase/migrations directory"), y quedó gitignored bajo `# --- Seeds y Migraciones (A petición) ---` durante un tiempo — dejar de versionar migraciones fue una decisión explícita del equipo, no un descuido.

**Esa decisión ya se revirtió**: `.gitignore` dice explícitamente "NO ignorar migrations/" y el directorio vuelve a estar versionado. Un lote de 7 cambios que existían solo como SQL local sin commitear (`record_addenda`, transcripción/borrador de consultas, el fix de IDOR en `pets.owner_id`, etc.) fue reconciliado contra el historial real de `main` y se sumó como las migraciones `142` a `148`.

- **Sigue sin existir una migración baseline completa**: el esquema preexistente más viejo (`medical_records`, `prescriptions`, `pets`, `profiles`, etc., anterior a la migración `059`) no está capturado en ningún `.sql` vigente en este repo — un `supabase db reset` desde una base vacía falla en la primera migración por este motivo. No es algo introducido por `142`-`148`; es un hueco preexistente, pendiente de que alguien genere esa baseline (p. ej. `supabase db diff` contra producción).

### `142_record_addenda_and_prescription_idempotency.sql`

Agrega `medical_records.published_at`, la tabla `record_addenda` (correcciones append-only a un informe ya publicado, con trigger que bloquea UPDATE/DELETE incluso para el cliente service-role) y `prescriptions.source_record_id` + índice único parcial (evita una receta duplicada por el mismo evento de publicación).

### `143_consultation_transcript_entries.sql`, `144_consultation_drafts.sql`, `145_relabel_transcript_speakers_rpc.sql`

Soporte de transcripción en vivo (streaming STT) y borrador de informe clínico generado por IA para el flujo de consultas: tabla de entradas de transcripción (PK generada por el cliente, upsert idempotente), tabla de borradores (uno por cita, scratchpad hasta confirmarse en un `medical_records` real), y una función RPC para invertir globalmente las etiquetas vet/tutor de una transcripción (diarización presencial).

### `146_medical_records_appointment_link.sql`

Agrega `medical_records.appointment_id` (referencia a `appointments`, `on delete set null`) más un índice único parcial `WHERE appointment_id IS NOT NULL` — vincula cada informe médico a la cita de la que se originó y garantiza a nivel de base de datos como máximo un informe por consulta.

### `147_pets_owner_id_write_guard.sql`

Cierra la pata de RLS del hallazgo de autorización sobre `pets` (Finding A): el formulario de alta manual de paciente (`src/app/vet/(protected)/pets/new/OriginalPetCreationForm.tsx`) inserta usando el cliente Supabase del NAVEGADOR, así que RLS es el único límite real para ese insert. La policy vigente `pets_authenticated_update` sobre `public.pets` (ver `20260101000175_129_final_rls_permissive_and_initplan_fix.sql`) no tiene cláusula `WITH CHECK`, así que Postgres reutiliza el `USING` como check de UPDATE — eso permite a cualquier vet ya asignado a una mascota actualizarla seteando `owner_id = CUALQUIER OTRO perfil`, generando el par `(owner=víctima, assigned_vet=self)` que abre en cascada las puertas de informes/citas/afiliación para las mascotas reales de esa víctima.

Esta migración agrega un trigger `BEFORE INSERT OR UPDATE` (`guard_pets_owner_id` / `trg_guard_pets_owner_id`) en `public.pets` — un trigger porque puede comparar `OLD` vs `NEW` (un `WITH CHECK` no puede: solo ve la fila `NEW`). Reglas: INSERT rechaza si `owner_id` no es null (las mascotas creadas por un vet nacen sin dueño, se vinculan después vía invitación); UPDATE rechaza solo si `owner_id` cambia. Bypass para `auth.role() = 'service_role'` y para `get_user_role() = 'superadmin'`.

### `148_transcription_token_grants.sql`

Freno de gasto ("spend ceiling") para `POST /api/ai/transcription-token` (minteo de tokens efímeros de Deepgram): la ruta ya validaba autorización y estado de la cita, pero no tenía techo sobre cuántos tokens de 1h podía mintear una misma cita. Crea `public.transcription_token_grants` con índice sobre `(appointment_id, minted_at)`. Es un control de COSTO, no de autorización — la ruta falla abierta (deja pasar el minteo) si la tabla no existe o la consulta de conteo falla, en vez de romper la transcripción.

## ⚠️ Pendiente / seguridad: guard faltante en `accept_invite_tx`

La función RPC `accept_invite_tx` (invocada desde `POST /api/auth/accept-invite`, camino de aceptación de invitación sin sesión previa) vive en la base de datos y **no está versionada en este repo**. Escribe `pets.owner_id` / `pets.assigned_vet_id` directo desde la fila de la invitación, sin validar si la mascota ya tiene otro dueño.

`POST /api/invitations/create` (ver `src/lib/informes/invite-authorization.ts` — `decideInvitePet`) ya bloquea que se pueda **crear** una invitación maliciosa apuntando a la mascota de otro tutor, y `POST /api/auth/link-invite` (el camino equivalente con sesión existente) ya filtra qué mascotas es seguro reasignar (`src/lib/informes/invite-accept-filter.ts` — `filterSafePetIdsForOwnershipSync`). `accept_invite_tx` sigue siendo la única pieza sin ese mismo guard, protegida hoy solo porque la creación de invitaciones maliciosas ya está bloqueada en origen.

**Pendiente**: parchear `accept_invite_tx` para que solo reasigne `owner_id`/`assigned_vet_id` cuando la mascota está sin dueño o ya pertenece al perfil que acepta (mismo criterio que `filterSafePetIdsForOwnershipSync`). Como `accept_invite_tx` no está versionada en ningún archivo de este repo, el fix requiere primero localizar su definición actual (Dashboard → Database → Functions, o `pg_get_functiondef`) antes de poder escribir la migración correctiva.
