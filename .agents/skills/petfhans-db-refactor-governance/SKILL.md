---
name: petfhans-db-refactor-governance
description: >-
  Governs PostgreSQL database architecture, migrations, the Strangler Fig refactoring
  (ADR 003: bookings, consultations, telehealth_sessions, appointments_compat_view),
  Blast Radius tiers, anti-cascade referential integrity, trigger recursion shielding,
  and local-first deployment gates. Use whenever writing SQL migrations, modifying DDL,
  adding triggers, altering foreign keys, or updating database domain models.
license: MIT
---

# Petfhans Database Refactoring & Schema Governance Protocol

This skill enforces database structural integrity, migration safety, and architectural invariants during and after the Strangler Fig refactor of Petfhans Platform (PostgreSQL on Supabase).

---

## 1. Blast Radius & Tier Classification Matrix

Every table in Petfhans is classified into a critical tier based on its inbound foreign keys, PL/pgSQL dependencies, and consuming files in `src/`:

```
┌────────────────────────────────────────────────────────────────────────────┐
│ TIER 0 — Catastrophic Blast Radius (profiles, pets, appointments)          │
│ Inbound FKs >= 5, touched by > 50 files. Direct schema alterations cause   │
│ immediate platform-wide outage. Mandatory ADR required for any DDL.       │
├────────────────────────────────────────────────────────────────────────────┤
│ TIER 1 — High Impact Core Domain (invoices, medical_records, bookings,    │
│ consultations, medical_services, conversations, prescriptions)             │
│ Inbound FKs >= 2, touched by > 5 files. Breaks major clinical/billing flow.│
├────────────────────────────────────────────────────────────────────────────┤
│ TIER 2 — Localized Operational (orders, payments, outbox_events, access)   │
│ Inbound FKs >= 1. Affects isolated endpoints.                              │
├────────────────────────────────────────────────────────────────────────────┤
│ TIER 3 — Dormant / Legacy (independent_vets, clinic_blocks, habit_logs)    │
│ Zero traffic from BFF. Candidates for planned deprecation / pruning.       │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Strangler Fig Architecture Governance (ADR 003)

The legacy God Entity `appointments` is being systematically decoupled into 4 dedicated bounded contexts:

```mermaid
graph TD
    Legacy["public.appointments<br/>(Legacy Monolith)"]
    
    subgraph BoundedContexts["Target Domain Models (Clean Architecture)"]
        B["public.bookings<br/>(Scheduling Context)"]
        C["public.consultations<br/>(Clinical & Anamnesis Context)"]
        T["public.telehealth_sessions<br/>(WebRTC Real-Time Context)"]
        O["public.transactional_outbox<br/>(Async Events & Notifications)"]
    end

    View["public.appointments_compat_view<br/>(WITH security_invoker = true)"]

    Legacy <==>|Bidirectional Replication Triggers| B
    Legacy <==>|Bidirectional Replication Triggers| C
    Legacy <==>|Bidirectional Replication Triggers| T
    View -.->|INSTEAD OF Triggers| B
    View -.->|INSTEAD OF Triggers| C
    View -.->|INSTEAD OF Triggers| T
```

### Inviolable Invariants:
1. **Stable Primary Key Invariant**:
   `booking.id === appointment.id`. Never generate separate surrogate keys that decouple appointment URLs or invoice foreign keys.
2. **Trigger Recursion Shield (Dual Shield Mandatory)**:
   Any trigger synchronizing data between legacy and new domain tables MUST implement:
   - **Shield Level 1 (Depth Guard)**:
     ```sql
     IF pg_trigger_depth() > 1 THEN
         RETURN NEW;
     END IF;
     ```
   - **Shield Level 2 (Differential Check)**:
     ```sql
     WHERE column IS DISTINCT FROM NEW.column
     ```
3. **Security Invoker on Compatibility Views**:
   All compatibility views (e.g. `appointments_compat_view`) must be declared `WITH (security_invoker = true)` so that the querying user's RLS policies are strictly evaluated.
4. **Phase 5 (Cutover) Rules**:
   - New code must import and query `bookings.service.ts` and `consultations.service.ts` instead of querying `appointments` directly.
   - Physical table dropping or renaming to archive (`appointments_legacy_archive`) may only happen after all BFF services have migrated and with explicit human sign-off.

---

## 3. Zero-Downtime DDL: Expand and Contract Protocol

Never run destructive DDL (`DROP COLUMN`, `ALTER COLUMN TYPE`, or rename) in a single migration on production tables:

```
[Phase 1: Expand]
  - Add new column as NULLABLE or with DEFAULT.
  - Keep legacy column intact.

[Phase 2: Migrate / Dual-Write]
  - Backfill existing rows.
  - Deploy application code that writes to both / reads from new.
  - Verify zero discrepancies.

[Phase 3: Contract]
  - Stop reading from legacy column.
  - Drop deprecated column or constraint only after 100% telemetry verification.
```

---

## 4. Referential Integrity & Anti-Cascade Shield (SEC-04)

Accidental cascading deletes (`ON DELETE CASCADE`) are strictly prohibited on clinical and financial audit records:

- **Invoices (`invoices`)**: References to `profiles(id)` MUST be `ON DELETE RESTRICT`. Tax and fiscal records must never disappear if an account is deleted.
- **Prescriptions (`prescriptions`)**: References to `profiles(id)` and `pets(id)` MUST be `ON DELETE RESTRICT`.
- **Medical Records (`medical_records`)**: References to `pets(id)` MUST be `ON DELETE RESTRICT`. Clinical history is immutable.
- **Bookings & Consultations (`bookings`, `consultations`)**: References to `pets(id)` MUST be `ON DELETE RESTRICT`.
- Use soft-deletes (`deleted_at`, `status = 'archived'`) instead of physical row deletions on Tier 0 and Tier 1 entities.

---

## 5. Local-First Verification & Deployment Lifecycle

1. **Local Sandbox First (`127.0.0.1:54322`)**:
   All migration scripts (`supabase/migrations/*.sql`) must be applied and tested locally first.
2. **Strict Prohibition of Autonomous Cloud Push**:
   Agents must **NEVER** run `supabase db push` or apply scripts to remote cloud databases autonomously.
3. **Zero-Regression Gate (Mandatory Pre-Push Checklist)**:
   - [ ] Local migration applies cleanly (`supabase db reset` or `supabase migration up`).
   - [ ] `npx vitest run` passes with 100% success across all unit and integration suites.
   - [ ] `npx vitest run -c vitest.infra.config.ts` passes (infrastructure and DB contract tests).
   - [ ] `npx tsc --noEmit` returns 0 errors.
   - [ ] No recursive trigger loops detected (`IS DISTINCT FROM` and `pg_trigger_depth() > 1` present).
   - [ ] RLS policies verified (`security_invoker = true` on views).
   - [ ] Explicit human authorization granted.
