# Sistema de Consentimiento Médico y Revocación del Tutor (`medical_consents`)

> **Nota de Estado de Implementación:** La capa de aplicación (Servicio de Dominio `src/services/owner/consent.service.ts` y Server Actions `src/app/actions/consent.ts`) está implementada y cubierta con pruebas unitarias. La tabla `public.medical_consents` descrita en la Sección 5 se encuentra actualmente como **esquema de referencia pendiente de migración DDL** en la base de datos PostgreSQL local y remota.

Documentación técnica del servicio de dominio y Server Actions para la **Matriz de Consentimiento y Revocación Médica** de la plataforma Petfhans.

---

## 1. Descripción General

El sistema permite a los tutores de mascotas ejercer **control directo e incondicional** sobre las atribuciones médicas de los veterinarios. 

Resuelve la brecha de seguridad identificada en `vet-owner-link.ts` mediante:
1. **Revocación Inmediata**: Un tutor puede revocar los permisos a cualquier veterinario. La revocación anula automáticamente cualquier derecho de acceso implícito derivado de citas pasadas.
2. **Ventana de Caducidad de 12 Meses**: Las citas históricas en la tabla `appointments` solo otorgan vínculo implícito si se realizaron dentro de los últimos **12 meses**. Citas más antiguas no otorgan acceso a menos que exista un consentimiento explícito o la mascota esté asignada activamente.

---

## 2. Archivos e Implementación

### 1. Servicio de Dominio (Backend)
**`src/services/owner/consent.service.ts`**
Contiene la lógica de negocio y las verificaciones Anti-IDOR:
- `grantMedicalConsent`: El tutor otorga o renueva permisos de prescripción o lectura de historial a un veterinario.
- `revokeMedicalConsent`: El tutor revoca explícitamente y de inmediato cualquier permiso a un veterinario.
- `checkMedicalConsent`: Consulta la matriz de consentimiento para un trío `(ownerId, vetId, petId)`.
- `getMedicalConsents`: Obtiene la lista de consentimientos configurados por el tutor autenticado.

### 2. Integración con el Motor de Autorización
**`src/lib/informes/vet-owner-link.ts`**
- `decideVetLinkedToOwner`: Si `isExplicitlyRevoked === true`, devuelve `linked: false` de manera incondicional.
- `isVetLinkedToOwner`: Limita la consulta de citas en `appointments` a `created_at >= NOW() - 12 meses` y consulta `medical_consents` para verificar revocaciones explícitas.

### 3. Server Actions (Thin Controller)
**`src/app/actions/consent.ts`**
Expone las funciones para consumo desde la UI o llamadas client-side de Next.js:
- `grantMedicalConsentAction(input)`
- `revokeMedicalConsentAction(input)`
- `getMedicalConsentsAction()`

---

## 3. Guía de Uso de Server Actions (Ejemplos para Frontend)

### Ejemplo 1: Revocar accesos a un veterinario (Tutor UI)
```typescript
import { revokeMedicalConsentAction } from '@/app/actions/consent'

async function handleRevokeAccess(vetId: string) {
  const result = await revokeMedicalConsentAction({ vetId })
  if (result.success) {
    alert('Consentimiento revocado exitosamente. El veterinario ya no podrá prescribir medicamentos ni acceder a las fichas.')
  } else {
    alert(`Error: ${result.error}`)
  }
}
```

### Ejemplo 2: Otorgar o Renovar Consentimiento
```typescript
import { grantMedicalConsentAction } from '@/app/actions/consent'

async function handleGrantAccess(vetId: string, petId?: string) {
  const result = await grantMedicalConsentAction({
    vetId,
    petId, // Opcional: si se omite, aplica a todas las mascotas del tutor
    canPrescribe: true,
    canViewHistory: true,
    expiresAt: null // Opcional: ISO string para expiración temporal (ej. '2027-01-01T00:00:00Z')
  })

  if (result.success) {
    console.log('Consentimiento guardado:', result.data)
  }
}
```

### Ejemplo 3: Consultar lista de consentimientos del tutor
```typescript
import { getMedicalConsentsAction } from '@/app/actions/consent'

async function loadConsents() {
  const result = await getMedicalConsentsAction()
  if (result.success) {
    console.log('Consentimientos activos y revocados:', result.data)
  }
}
```

---

## 4. Pruebas Unitarias

- `src/services/owner/__tests__/consent.service.test.ts`: **10 tests** (cobertura de éxito, fallos auth, guards por rol, revocaciones y consultas).
- `src/lib/informes/vet-owner-link.test.ts`: **10 tests** (cobertura de anulación incondicional por revocación explícita y ventana de 12 meses).

---

## 5. Esquema de Datos de Referencia (Base de Datos)

```sql
CREATE TABLE IF NOT EXISTS public.medical_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    vet_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    pet_id UUID REFERENCES public.pets(id) ON DELETE CASCADE,
    can_prescribe BOOLEAN NOT NULL DEFAULT true,
    can_view_history BOOLEAN NOT NULL DEFAULT true,
    status VARCHAR(20) NOT NULL DEFAULT 'active', -- 'active' | 'revoked' | 'expired'
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(owner_id, vet_id, pet_id)
);
```
