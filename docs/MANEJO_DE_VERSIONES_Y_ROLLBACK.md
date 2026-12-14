# Guia de Manejo de Versiones y Protocolo de Rollback

**Sistema:** Petfhans Platform  
**Version Actual:** 0.5.0  
**Version Previa de Restauracion:** 0.4.0 (Commit: `4960afe`)  
**Estandar:** Semantic Versioning (SemVer 2.0.0)

---

## 1. Politica de Versionado Semantico (SemVer)

Petfhans Platform implementa el esquema `MAJOR.MINOR.PATCH`:

- **MAJOR (vX.0.0):** Cambios incompatibles en la API publica, rotura de esquema destructiva o migraciones que requieran migracion manual de clientes.
- **MINOR (v0.X.0):** Nuevas caracteristicas de dominio retrocompatibles (ej. desacoplamiento Strangler Fig, modulos BFF nuevos, optimizaciones de IA).
- **PATCH (v0.0.X):** Correcciones de bugs, parches de seguridad y ajustes que no alteran contratos de API ni esquemas relacionales.

---

## 2. Mapa de Puntos de Restauracion

| Version | Identificador Git (Tag / Commit) | Descripcion del Estado |
| :--- | :--- | :--- |
| **0.5.0** *(Actual)* | `v0.5.0` | Arquitectura Strangler Fig, refactor de checkout pasos 8 y 9, cache L2 de nutricion IA, RLS al 100%. |
| **0.4.0** *(Anterior estable)* | `4960afe` (o tag `v0.4.0`) | Flujo clasico de checkout, IA directa sin cache de nutricion, appointments como God Entity. |

---

## 3. Protocolo de Rollback de Codigo de Aplicacion

Si tras desplegar la version 0.5.0 se detecta un incidente critico que requiera volver a la version anterior, se debe ejecutar uno de los siguientes procedimientos segun el entorno:

### Escenario A: Despliegue en Vercel (Produccion Cloud)
1. Acceder al dashboard del proyecto en Vercel.
2. Navegar a la pestana **Deployments**.
3. Localizar el ultimo despliegue exitoso correspondiente al commit `4960afe` (o version 0.4.0).
4. Hacer clic en los tres puntos verticales (`...`) y seleccionar **Instant Rollback**.
5. Vercel redirigira el trafico de produccion al build anterior en menos de 5 segundos sin necesidad de recompilar.

### Escenario B: Despliegue con Docker / Compose
1. En el servidor host, verificar la etiqueta de imagen previa:
   ```bash
   docker images | grep petfhans
   ```
2. Modificar el archivo `.env` o `docker-compose.yml` para apuntar a la etiqueta previa (ejemplo: `IMAGE_TAG=0.4.0` o el digest del commit `4960afe`).
3. Reiniciar los contenedores:
   ```bash
   docker compose down
   docker compose up -d --remove-orphans
   ```

### Escenario C: Despliegue mediante Git / PM2 en Servidor Linux
1. En el directorio raiz del repositorio en el servidor:
   ```bash
   # Opción 1: Checkout directo al punto previo de restauración
   git checkout 4960afe
   
   # O reversión del commit actual si ya fue pusheado a la rama principal:
   git revert HEAD --no-edit
   ```
2. Reinstalar dependencias y reconstruir la aplicacion:
   ```bash
   pnpm install --frozen-lockfile
   pnpm build
   ```
3. Reiniciar el proceso en PM2:
   ```bash
   pm2 restart petfhans-platform
   ```

---

## 4. Garantia de Retrocompatibilidad en Base de Datos (PostgreSQL)

Una preocupacion habitual durante un rollback es: *Si vuelvo el codigo a la version anterior, ¿se rompera la base de datos?*

En Petfhans Platform, **la respuesta es NO. La base de datos actual es 100% retrocompatible con la version 0.4.0.**

### Razones tecnicas de la compatibilidad:
1. **Patron Strangler Fig (ADR 003):** La tabla original `appointments` **no ha sido eliminada ni alterada destructivamente**.
2. **Replicacion Bidireccional:** Los triggers `trg_sync_appointments_to_bookings`, `trg_sync_bookings_to_appointments` y `trg_sync_consultations_to_appointments` mantienen una sincronizacion continua:
   - Si el codigo anterior (0.4.0) se ejecuta, continuara leyendo e insertando en `public.appointments`.
   - Los triggers replicaran automaticamente esos registros hacia `bookings` y `consultations`.
   - Si la version 0.5.0 creo citas en `bookings` y `consultations`, los datos ya fueron replicados a `appointments` con el mismo ID (`booking.id === appointment.id`).
3. **Ausencia de DDL Destructivo:** No se aplicaron sentencias `DROP COLUMN` ni `DROP TABLE` en tablas Tier 0 ni Tier 1.

Por tanto, **no es necesario revertir las migraciones de base de datos** al realizar un rollback del codigo de la aplicacion.

---

## 5. Procedimiento de Reversion de Migraciones (Solo si fuese estrictamente necesario)

Si en un caso extraordinario se requiriese revertir la ultima migracion de base de datos aplicada en el entorno local:

1. Identificar la migracion objetivo con el listado:
   ```bash
   npx supabase migration list
   ```
2. Para aplicar una version anterior de la base de datos local:
   ```bash
   # Reiniciar la base de datos local al estado limpio de migraciones
   npx supabase db reset
   ```
   *(Nota: Queda estrictamente prohibido ejecutar `supabase db push` a la nube sin aprobacion humana explicita).*

---

## 6. Lista de Verificacion Post-Rollback (Smoke Test Checklist)

Tras ejecutar una reversion de version, verificar inmediatamente los 5 flujos criticos:

- [ ] **Autenticacion:** Inicio de sesion correcto para roles `pet_owner`, `veterinarian` y `superadmin`.
- [ ] **Agendamiento:** Apertura del asistente de reservas sin errores en consola.
- [ ] **Pasarela de Pago:** Carga de elementos de pago y boton de confirmacion.
- [ ] **Videoconsultas:** Verificacion de que `/api/video/token` emita credenciales validas para citas virtuales.
- [ ] **Expedientes e Informes:** Acceso y lectura de historiales clinicos sin errores 404 ni excepciones de columnas.
