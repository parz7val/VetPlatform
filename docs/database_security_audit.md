# Informe de Auditoría de Seguridad de Tres Capas: Sistema de Pagos y Agendado (Petfhans)

Este informe detalla los hallazgos, pruebas de penetración lógica y verificaciones aplicadas sobre los cuatro puntos críticos del sistema.

---

## Resumen de Evaluación por Punto Crítico

### 1. Protección de Precios (Server-Side Snapshot)
- **Capa 1 (Frontend)**: El cliente no puede imponer el precio final del servicio. Si un usuario modifica el valor numérico enviando un DTO manipulado al servidor, la API lo ignora.
- **Capa 2 (Servidor Node.js)**: `processCheckout` en `billing.ts` realiza una consulta directa a `appointment_services` y recalcula la suma en centavos (`realTotalCents`) desde la base de datos de manera aislada.
- **Capa 3 (PostgreSQL)**: La RPC `create_appointment_with_services` extrae los IDs de los servicios y recupera el precio vigente en la tabla `medical_services`, almacenando un `price_snapshot` inmutable en la tabla `appointment_services`.

### 2. Prevención de Cobro Doble (Idempotencia)
- **Capa 1 (Frontend)**: Cada transacción genera un UUID único de idempotencia (`idempotencyKey`).
- **Capa 2 (Servidor Node.js)**: `processCheckout` consulta la tabla `payments` filtrando por `idempotency_key = validated.idempotencyKey`. Si la transacción ya existe, retorna inmediatamente la respuesta previa sin volver a llamar a la pasarela bancaria.
- **Capa 3 (PostgreSQL - Migración 133)**: La RPC `close_appointment_transaction` ejecuta la comprobación `SELECT id FROM invoices WHERE appointment_id = p_appointment_id`. Si la factura ya fue pagada en el agendamiento, reutiliza la misma factura evitando la generación de borradores duplicados en estado `pending`.

### 3. Privacidad de Datos y Control de Acceso (Anti-IDOR / Anti-BOLA)
- **Capa 1 (Frontend)**: Interfaz aislada por rol y estado del usuario.
- **Capa 2 (Servidor Node.js)**: Validación de pertenencia obligatoria en Server Actions (`svcCreateAppointment`, `cancelAppointment`, `processCheckout`). Se verifica que `pets.owner_id === authenticated_user_id` y `appointments.owner_id === profile.id` o `vet_id === profile.id`.
- **Capa 3 (PostgreSQL RLS)**: Políticas de Row Level Security (RLS) habilitadas en las tablas `appointments`, `pets`, `invoices` y `payments`. Las funciones `SECURITY DEFINER` declaran explícitamente `SET search_path = ''` para prevenir ataques de secuestro de esquema.

### 4. Límite de Jornada Laboral de 12 Horas (Capa de Aplicación y Dominio)
- **Capa 1 (Frontend / Wizard)**: Módulo de dominio puro `schedule-logic.ts` en [`src/app/vet/(protected)/appointments/schedule/schedule-logic.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/app/vet/(protected)/appointments/schedule/schedule-logic.ts) que pre-evalúa la duración del día y muestra alertas en el modal de disponibilidad.
- **Capa 2 (Servidor Node.js / Dominio)**: `validateScheduleBlock` evalúa la suma de minutos (máximo 720 min / 12h) con exención para servicios de urgencia (`is_emergency = true`).
- **Capa 3 (Base de Datos)**: Gobernanza en base de datos pendiente (actualmente el blindaje opera en la capa de software antes del guardado en `clinic_schedules`).

---

## Matriz de Verificación y Estado de la Auditoría

| Punto Crítico | Capa Evaluada | Estado de Seguridad | Mecanismo de Defensa |
| :--- | :--- | :--- | :--- |
| **Protección de Precios** | 1, 2, 3 | ✅ ROBUSTO | Recálculo atómico server-side y `price_snapshot` inmutable |
| **Prevención Cobro Doble** | 1, 2, 3 | ✅ ROBUSTO | `idempotency_key` en `payments` + Idempotencia en RPC 133 |
| **Privacidad (Anti-IDOR)** | 1, 2, 3 | ✅ ROBUSTO | Fusión de verificación de pertenencia DTO + PostgreSQL RLS |
| **Límite Jornada 12h** | 1, 2 | Conforme | Validación en TypeScript (`schedule-logic.ts`) con exención `is_emergency` |
