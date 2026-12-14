---
name: petfhans-security-antibola
description: >-
  Enforces Anti-BOLA (Broken Object Level Authorization) and Anti-IDOR security
  policies, Supabase RLS bypass governance (createAdminClient), explicit child
  table inner-join scoping, and the Universal Codebase-Wide Bug Sweep Protocol.
license: MIT
---

# Petfhans Security & Anti-BOLA Protocol

This skill enforces multi-tenant security boundaries and data access invariants in Petfhans Platform.

## 1. Anti-BOLA & Anti-IDOR Mandate

Every route handler or service function accessing a specific resource (pet, appointment, medical record, invoice, prescription) MUST verify ownership or assignment—never rely on role alone.

### Owner-Scoped Resources
Verify direct ownership with `.eq('id', resourceId).eq('owner_id', profile.id)`:
```ts
// GOOD: Enforces anti-BOLA
const { data: pet } = await supabase
  .from('pets')
  .select('*')
  .eq('id', petId)
  .eq('owner_id', profile.id)
  .single()

if (!pet) throw new Error('Mascota no encontrada o no autorizada')
```

### Vet-Scoped Resources
Verify assignment via `assigned_vet_id` or an `appointments` row linking the vet:
```ts
// GOOD: Never assume role 'veterinarian' alone implies access to all medical records
const { data: record } = await supabase
  .from('medical_records')
  .select('*, appointments!inner(vet_id)')
  .eq('id', recordId)
  .eq('appointments.vet_id', profile.id)
  .single()
```

### Inviolable Rule:
> Role check !== Authorization check.  
> A role check confirms *what kind of user* you are; an ownership check confirms *which specific records* you are allowed to touch. Both are mandatory.

---

## 2. Server-Role (`createAdminClient()`) Governance

`createAdminClient()` completely bypasses PostgreSQL Row Level Security (RLS). Every query executed with it carries extreme data leak risk.

### Rules for Admin Client Queries:
1. **Explicit Ownership Checks in Code**:
   Because RLS is bypassed, every `where` clause must explicitly filter by tenant ID.
2. **Inner Join Child Table Scoping**:
   When joining tables (e.g. `appointments` joining `pets`), child tables MUST use `!inner` and be explicitly scoped:
   ```ts
   // BAD: Leaks other owners' pets if appointment is found
   await admin.from('appointments').select('*, pets(*)').eq('id', apptId)

   // GOOD: Strictly scopes the joined child table
   await admin
     .from('appointments')
     .select('*, pets!inner(*)')
     .eq('id', apptId)
     .eq('pets.owner_id', ownerId)
   ```
3. **No Unsanitized Raw SQL**:
   Never interpolate client variables into raw SQL or RPC filters.

---

## 3. PostgREST Relation Embeds

Specify foreign key constraint modifiers (`!fkey_name`) **ONLY** at the exact level where multiple FK constraints exist between those two tables:
- `profiles!pets_owner_id_fkey` (ambiguous FK between profiles and pets).
- Do NOT append FK modifiers to queries targeting single-FK relationships (e.g. `medical_records` embedding `pets`).

---

## 4. Universal Codebase-Wide Bug Sweep Protocol

Whenever ANY security vulnerability (Anti-BOLA breach, missing auth check, IDOR, unverified join) or database query error is identified or fixed in a file:

1. **Ask Immediately**: *"Does this exact pattern exist elsewhere in the platform?"*
2. **Sweep All Modules**: Search across `src/app/owner`, `src/app/vet`, `src/app/admin`, `src/app/api`, and `src/services/`.
3. **Resolve in a Single Sweep**: Fix every occurrence across the entire codebase before marking the task complete.

---

## 5. Audit Commands

Run these checks to catch anti-BOLA flaws:
```bash
# Check for un-scoped admin queries
git grep -n "createAdminClient" src/

# Run security test suite
npm run test:security
```
