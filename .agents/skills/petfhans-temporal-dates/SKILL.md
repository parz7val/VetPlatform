---
name: petfhans-temporal-dates
description: >-
  Governs time handling, timezone calibration, calendar Wall-Clock vs. UTC timestamps,
  and anti-offset invariants in Petfhans Platform. Use when working with appointments,
  dates, times, scheduling, or date formatting.
license: MIT
---

# Petfhans Temporal & Timezone Governance Protocol

This skill governs the temporal architecture, date formatting, and timezone handling across Petfhans Platform to prevent timezone skew, day rollover bugs, and `Invalid Date` crashes in production.

---

## 1. The Fundamental Temporal Duality

Every date/time value in Petfhans belongs strictly to one of two categories:

| Category | Typical Fields | PostgreSQL Type | Semantic Meaning | Governing Rule |
| :--- | :--- | :--- | :--- | :--- |
| **A. Universal Instant (Timestamp)** | `created_at`, `updated_at`, `message.created_at`, `audit_logs` | `TIMESTAMPTZ` (UTC) | An exact point in world history. Independent of clinics. | Store as UTC ISO string. Format using `formatDateTime()` or `timeAgo()` with user/browser locale. |
| **B. Clinic Wall-Clock Slot** | `appointment_date`, `appointment_time`, `schedules` | `DATE`, `TIME` | The position of the hands of the physical clock in the clinic. | Treat as plain calendar strings (`YYYY-MM-DD` and `HH:MM`). **NEVER** convert blindly to UTC `Date`. |

---

## 2. Invariant Rules for Date & Time

### Rule 1: Centralized UI Formatting (No ad-hoc `toLocaleDateString` or `+ 'T12:00'`)
Never write inline date parsing or formatting functions inside components or route handlers.
Always consume the centralized SSOT utilities in `@/lib/utils/date`:

```tsx
// ❌ WRONG: Can produce "Invalid Date" if iso already has 'T' or timezone
function formatDate(iso: string) {
  return new Date(iso + 'T12:00').toLocaleDateString('es-ES')
}

// ✅ RIGHT: Safe across plain dates, full ISO timestamps, nulls and invalid inputs
import { formatDate } from '@/lib/utils/date'

<span>{formatDate(owner.lastVisit, 'medium', '—')}</span>
```

### Rule 2: Safe Past/Future Classification via Wall-Clock Comparison
To determine whether an appointment is in the past, today, or in the future, never use `new Date(Date.UTC(...)) > new Date()` because UTC servers (Vercel, Docker) will misclassify appointments occurring on the same day due to timezone offsets.

Use lexicographical string comparison against the clinic's local time (default `'Europe/Madrid'`) using `@/lib/utils/time`:

```ts
// ❌ WRONG: Interprets local appointment time as UTC, misclassifying today's afternoon appointments
const apptDate = new Date(Date.UTC(year, month - 1, day, hour, min))
if (apptDate > new Date()) { /* ... */ }

// ✅ RIGHT: Pure Wall-Clock comparison against the clinic's real local time
import { isAppointmentPastOrFuture } from '@/lib/utils/time'

const status = isAppointmentPastOrFuture(appt.appointment_date, appt.appointment_time, now, 'Europe/Madrid')
if (status === 'future') { /* upcoming appointment */ }
```

### Rule 3: Prohibit `.toISOString().split('T')[0]` on Local Dates
Calling `.toISOString()` on a JavaScript `Date` converts it to UTC. If a local appointment is in the evening (e.g. 21:00 in UTC-4), `.toISOString()` converts it to 01:00 of the **next day**, causing a 1-day forward leap when split by `'T'`.

```ts
// ❌ WRONG: May jump to the next day depending on timezone
const dateOnly = localDateObj.toISOString().split('T')[0]

// ✅ RIGHT: Preserves local calendar date without UTC drift
import { getLocalDateString } from '@/lib/utils/time'

const dateOnly = getLocalDateString(localDateObj, 'Europe/Madrid')
```

### Rule 4: DTO Integrity (Never Discard Real Appointment Time)
When mapping appointments in services and BFF layers, preserve the authentic `appointment_date` and `appointment_time` returned by PostgreSQL. Never overwrite `time` with hardcoded fallbacks like `'00:00'` unless the database column is genuinely empty.

---

## 3. Enforcement & Verification

When modifying scheduling, appointments, or date-sensitive components:
1. Verify hermetic timezone unit tests:
   ```bash
   npx vitest run src/lib/utils/__tests__/date.test.ts
   ```
2. Verify agent architecture invariants:
   ```bash
   npx vitest run tests/agent-invariants.test.ts
   ```
