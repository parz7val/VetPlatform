---
name: petfhans-architecture-bff
description: >-
  Enforces Petfhans Platform's BFF (Backend-For-Frontend) layering, Anti-Monolith
  component standards (max 250-300 lines), custom UI primitives (VpSelect), async
  AbortController hygiene, and coral branding invariants. Use when creating or
  modifying React components, Server Actions, Route Handlers, or service layers.
license: MIT
---

# Petfhans Architecture & BFF Governance

This skill enforces the core architectural invariants of Petfhans Platform as specified in `AGENTS.md`.

## 1. BFF (Backend-For-Frontend) Layering

Petfhans follows a strict 3-tier BFF execution flow:

```
[React Client Component]
        │  ('use client', never calls Supabase directly)
        ▼
[Server Action / Route Handler]
        │  (src/app/actions/* or src/app/api/* - thin controllers, auth validation)
        ▼
[Domain Service Layer]
        │  (src/services/* - pure business logic, database queries, error logging)
        ▼
[Supabase (PostgreSQL / RLS / Storage)]
```

### Inviolable Rules:
1. **No Supabase in Client Components**: Client components (`'use client'`) must NEVER import `@/lib/supabase/*` or execute queries.
2. **Thin Controllers**: Route handlers and Server Actions must delegate business logic to `src/services/`.
3. **No Silent Error Swallowing**: Service functions must log explicit error context:
   ```ts
   console.error('[ServiceName] Error:', err.message)
   ```
   Never swallow query errors silently into empty fallbacks (`[]` or `null`) without logging.
4. **Method & Param Contract**: Client fetches must match the route's exact HTTP verb (`GET` with query params, `POST` with JSON body).

---

## 2. Anti-Monolith Component Protocol

When building or updating UI screens:

1. **Max 250-300 Lines per File**: If a component exceeds ~250 lines, it must be decomposed into dedicated subcomponents.
2. **Mandatory 4-Tier Breakdown**:
   - **Container / Page**: `page.tsx` or `ScreenView.tsx` (high-level layout orchestrator).
   - **Feature Components**: Modular components inside `src/components/{domain}/{feature}/` (e.g. `PetHealthCard.tsx`, `PetVaccinesList.tsx`).
   - **UI Primitives**: Base components in `src/components/ui/` (Buttons, Modals, Badges, Tabs, Skeletons).
   - **Domain Types & DTOs**: Canonical interfaces in `src/types/` or domain service modules before component implementation.
3. **State Separation**: Extract complex form logic, multi-step wizards, or interactive filters into dedicated custom hooks in `src/hooks/` (e.g. `useBookingState.ts`).

---

## 3. Async Lifecycle & Memory Safety

Every async `useEffect` fetching data or handling rapid multi-step selections MUST implement `AbortController`:

```tsx
useEffect(() => {
  const controller = new AbortController()
  
  async function loadData() {
    try {
      const res = await fetch(`/api/owner/pets?id=${petId}`, { signal: controller.signal })
      if (!res.ok) throw new Error('Fetch failed')
      const data = await res.json()
      setPets(data)
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[Component] Load error:', err)
      }
    }
  }

  loadData()
  return () => controller.abort()
}, [petId])
```

---

## 4. UI Primitives & Design System Invariants

1. **Never use native `<select>`**:
   Always use `<VpSelect>` from `@/components/shared/VpSelect`. Native OS selects break design consistency.
2. **Official Brand Token**:
   Always use `var(--vp-brand)` (or its backwards-compatible alias `var(--vp-coral)`) for primary UI actions (headers, CTA buttons, active tabs, highlights). Never hardcode arbitrary colors.
3. **Mobile-First Responsiveness**:
   Design interfaces mobile-first using Tailwind CSS tokens and layout utilities.

---

## 5. Verification Checklist

Before finishing any task touching UI or BFF routes:
- [ ] No client component imports `@/lib/supabase/*`.
- [ ] No component exceeds ~300 lines.
- [ ] Form dropdowns use `<VpSelect>`.
- [ ] Primary buttons and active states use `var(--vp-brand)` (or `var(--vp-coral)`).
- [ ] `npx tsc --noEmit` returns 0 errors.
- [ ] `npm run lint` returns 0 errors.
