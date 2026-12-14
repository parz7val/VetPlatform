# Ciclo de Vida de Mascota Huérfana y Consentimiento Médico del Tutor

Documentación del flujo interno de **Mascotas Huérfanas (`owner_id: null`)**, prevención de secuestro (*Takeover IDOR*) y propuesta para la **Matriz de Consentimiento y Revocación de Permisos del Tutor**.

---

## 1. Flujo de Mascota Huérfana (`owner_id: null`)

### Caso de Uso Real: Atención Presencial de Urgencia / Walk-in
Cuando un tutor acude a una clínica veterinaria presencialmente pero **aún no está registrado en la plataforma Petfhans**:

```mermaid
sequenceDiagram
    autonumber
    actor Vet as Veterinario
    participant UI as OriginalPetCreationForm.tsx
    participant DB as Supabase DB (pets / invitations)
    actor Owner as Tutor (No registrado / Registrado)
    participant Auth as POST /api/auth/link-invite (accept_invite_tx)

    Vet->>UI: Registra mascota presencial
    UI->>DB: INSERT pets (owner_id: null, assigned_vet_id: vet.id)
    Note over DB: Mascota creada como "Huérfana"
    UI->>DB: POST /api/invitations/create (pet_id, email)
    DB-->>Owner: Correo de invitación con Token de Reclamación
    Owner->>Auth: Acepta invitación (Login / Register)
    Auth->>DB: Exec transaction: accept_invite_tx
    Note over DB: UPDATE pets SET owner_id = owner.id
    Auth-->>Owner: Mascota vinculada a la cuenta del tutor
```

### Seguridad y Reglas Anti-Secuestro (*Takeover IDOR*):

1. **`invite-authorization.ts` (`decideInvitePet`)**:
   - Si la mascota tiene `owner_id === null` (Huérfana), **solo el veterinario asignado** (`assigned_vet_id`) puede emitir una invitación para entregar la propiedad al tutor real.
   - Si la mascota **ya tiene un tutor** (`owner_id !== null`), se prohíbe emitir invitaciones hacia correos distintos (`takeover`), permitiendo únicamente re-enviar la invitación al mismo email del tutor actual.

2. **`invite-accept-filter.ts` (`filterSafePetIdsForOwnershipSync`)**:
   - Protección Anti-TOCTOU (*Time of Check to Time of Use*): Si una mascota era huérfana cuando se envió la invitación pero fue reclamada por otro usuario antes de ser aceptada, el filtro detiene la sobrescritura no autorizada del `owner_id`.

---

## 2. Matriz de Consentimiento Médico y Revocación por el Tutor

### Diagnóstico del Problema Actual
En la regla actual (`src/lib/informes/vet-owner-link.ts`), un veterinario que atendió a una mascota hace 1 año mantiene un vínculo implícito indeterminado debido a la existencia de la cita histórica en `appointments`. Esto permite al veterinario seguir emitiendo recetas o consultando el historial sin confirmación explícita del tutor.

---

### Solución Proyectada: Control de Accesos Guiado por el Tutor

Para dar al tutor el control total sobre quién puede recetar o consultar la ficha clínica de su mascota, se propone la siguiente arquitectura:

```mermaid
graph TD
    Tutor[Tutor de la Mascota] -->|Gestiona en UI| ControlPanel[Panel de Permisos Médicos]
    ControlPanel -->|Concede / Revoca| ConsentTable[(Tabla: medical_consents)]
    ConsentTable -->|Prescribir recetas| PrescribeCheck{¿Tiene permiso activo?}
    ConsentTable -->|Ver historial clínico| ReadCheck{¿Dentro de ventana o consentido?}
    PrescribeCheck -->|Sí| AllowP[Permitir Prescripción]
    PrescribeCheck -->|No / Revocado| DenyP[403 Consentimiento Revocado]
```

### Especificación Técnica de la Tabla `medical_consents`:

```sql
CREATE TABLE IF NOT EXISTS public.medical_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    pet_id UUID NOT NULL REFERENCES public.pets(id) ON DELETE CASCADE,
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    vet_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    can_prescribe BOOLEAN NOT NULL DEFAULT true,
    can_view_history BOOLEAN NOT NULL DEFAULT true,
    expires_at TIMESTAMPTZ, -- nulo = indefinido hasta revocación manual
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(pet_id, vet_id)
);
```

### Ajuste Sugerido en `vet-owner-link.ts`:
1. **Límite Temporal en Citas Históricas**: Filtrar la consulta de `appointments` para considerar solo citas dentro de los últimos **6 u 12 meses** (configurable).
2. **Respeto a Revocaciones Explícitas**: Si existe un registro en `medical_consents` con `can_prescribe = false` o `can_view_history = false`, este revoca cualquier vínculo implícito derivado de citas pasadas.
