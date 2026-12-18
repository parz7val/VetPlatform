---
trigger: always_on
description: Mandatory Domain Skill Router for Petfhans Platform. Directs agents to load and apply the appropriate domain skills based on modified paths.
---

# Petfhans Harness: Active Domain Skill Router

Whenever an agent or subagent plans to modify, create, or review files in Petfhans Platform, the harness mandates consulting the designated specialized skill in `.agents/skills/` BEFORE writing or altering code.

---

## Domain Path to Skill Dispatch Matrix

| Target File / Path Pattern | Mandatory Domain Skill | Critical Invariant to Enforce |
| :--- | :--- | :--- |
| `src/app/**`<br/>`src/components/**`<br/>`src/hooks/**` | [`.agents/skills/petfhans-architecture-bff/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-architecture-bff/SKILL.md) | **BFF Layering & Anti-Monolith:** No Supabase in `'use client'`. Thin controllers. Max 250-300 lines per component. Mandatory `<VpSelect>`. Brand token `var(--vp-brand)`. `AbortController` in async effects. |
| `supabase/migrations/**`<br/>`supabase/*.sql` | [`.agents/skills/petfhans-db-refactor-governance/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-db-refactor-governance/SKILL.md) | **Strangler Fig & Zero Downtime DDL:** Check table Tier (Tier 0/1). `booking.id === appointment.id`. Dual-shield replication triggers (`pg_trigger_depth() > 1` + `IS DISTINCT FROM`). No `ON DELETE CASCADE` in clinical/tax records. Local-first testing; no autonomous `supabase db push`. |
| `src/services/**`<br/>`src/lib/supabase/**`<br/>`src/app/api/**` | [`.agents/skills/petfhans-security-antibola/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-security-antibola/SKILL.md) | **Anti-BOLA & Anti-IDOR:** Direct tenant check (`eq('owner_id', profile.id)` or `assigned_vet_id`). When using `createAdminClient()`, child joined tables MUST use `!inner` and explicit tenant filters. Universal Codebase-Wide Bug Sweep Protocol on any fix. |
| `src/lib/geo.ts`<br/>`src/lib/maps/**`<br/>`src/components/**/maps/**` | [`.agents/skills/petfhans-geo-routing/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-geo-routing/SKILL.md) | **Geospatial & Vet Privacy:** EWKB coordinate boundary checks (`[-90, 90]`, `[-180, 180]`). Obfuscate vet coordinates in directory fallback (~1.1km grid). OSRM timeout clearing with Haversine fallback. Leaflet `ResizeObserver` and modal z-index 250. |
| `src/services/billing.ts`<br/>`src/app/api/webhooks/payments/**`<br/>`src/app/actions/billing.ts` | [`.agents/skills/petfhans-payments-stripe/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-payments-stripe/SKILL.md) | **Payments & Stripe Protocol:** Use `getStripeClient()` from `@/lib/stripe`. Format idempotency keys as deterministic UUIDs (`toDeterministicUuid()`). Omit `payment_method_types` to allow dynamic methods. Webhook HMAC verification. |
| `src/lib/utils/date.ts`<br/>`src/lib/utils/time.ts`<br/>`src/lib/appointments/**` | [`.agents/skills/petfhans-temporal-dates/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-temporal-dates/SKILL.md) | **Temporal & Timezone Governance:** Strict SSOT `@/lib/utils/date` formatting (`formatDate`, `formatDateTime`). No inline `+ 'T12:00'` or raw `toLocaleDateString`. Wall-Clock comparison via `@/lib/utils/time`. No `.toISOString().split('T')[0]` on local dates. |
| `docs/**`<br/>`*.md` | [`.agents/skills/petfhans-documentation-writer/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-documentation-writer/SKILL.md) | **Technical Documentation Standards:** Zero decorative emojis in markdown headings. Empirical verification against database schema and Vitest test suites. Sober engineering vocabulary without subjective decimal ratings or AI identity markers. Factual synchronization. |
| `android/**`<br/>`ios/**`<br/>`capacitor.config.ts`<br/>`src/lib/mobile/**` | [`.agents/skills/petfhans-capacitor-mobile/SKILL.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/skills/petfhans-capacitor-mobile/SKILL.md) | **Capacitor & Mobile Store Compliance:** Platform bridging via `Capacitor.isNativePlatform()`. No raw `window.print()` or `<a download>` on native (use `@capacitor/filesystem` + `@capacitor/share`). Android 3-tier hardware back button. LiveKit WebRTC permissions. Zero "Próximamente" placeholders (Apple 2.1). Self-service account deletion with 5-yr locked clinical retention. No `ACCESS_BACKGROUND_LOCATION`. |
| `.cbmignore`<br/>`.graphifyignore`<br/>`.codebase-memory/**`<br/>`scripts/sync-knowledge-graph.mjs` | [`.agents/rules/knowledge-graph-governance.md`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/.agents/rules/knowledge-graph-governance.md) | **Knowledge Graph Governance & Anti-Pollution:** Ignore files strictly synchronized. Prohibit legacy (`services/jitsi-local/`) and native mobile shells in AST. ADRs 001-006 intact. Zero unsolicited code refactoring during graph audits. |

---

## Enforcement Protocol

1. **Pre-Tool Reading Requirement**: If your proposed tool call edits a file matching any pattern above, ensure you have read its governing skill with `view_file` if you do not already have its invariants active in context.
2. **Post-Implementation Verification**: Prior to marking any mission complete, execute the automated invariant verification suite:
   ```bash
   npx vitest run tests/agent-invariants.test.ts
   npx tsc --noEmit
   ```
