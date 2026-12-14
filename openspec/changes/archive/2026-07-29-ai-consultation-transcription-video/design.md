# Design: AI Consultation Transcription & Report Draft (Slice 1 — videollamada)

Status: draft
Change: `ai-consultation-transcription-video`
Depends on: `sdd/ai-consultation-transcription-video/proposal`

---

## 0. Honesty note on Deepgram sourcing

The design task required verifying Deepgram specifics against current docs via Context7. **The Context7 MCP tools were not available in this executor's tool set** (no network access, no `resolve-library-id` / `query-docs`). Rather than present recalled details as verified fact, every Deepgram-specific claim below carries a confidence tag:

- **[ARCH]** — architecturally load-bearing; the design does not change if the detail is wrong (the detail is isolated behind a config module).
- **[VERIFY]** — must be confirmed by the PR #2 verification spike (§9) before implementation proceeds.

The whole Deepgram surface is deliberately funnelled through **one config module** (`src/lib/stt/deepgram-config.ts`) and **one engine module** (`src/lib/stt/deepgram-engine.ts`), so a wrong param name or model name is a one-line fix, not a redesign. That containment is the real answer to "we could not verify at design time".

---

## 1. Architecture approach

**Pattern: decoupled per-participant capture + shared event bus + server-authoritative durable state.**

Three independent planes, deliberately non-interacting:

| Plane | Owns | Never touches |
|---|---|---|
| **Video plane** | `useVideoProvider`, `VideoCallContext`, `WebRTCRoom` / `JitsiRoom`, MediaStreams | Transcription. Zero transcription code. |
| **Transcription plane** | Own-mic capture → Deepgram WS → `TranscriptEntry` → Supabase Realtime broadcast → durable flush | Call MediaStreams. Video provider identity. |
| **Clinical-record plane** | `consultation_sessions` draft → `medical_records` → `prescriptions` / `record_addenda` | Live audio. |

The two planes share exactly one thing: `appointmentId`. That is the invariant that makes the video provider (webrtc | jitsi | none) *structurally* irrelevant to transcription — not "irrelevant by convention", irrelevant because no import edge exists between the planes. A `MediaRecorder`-on-`remoteStream` approach was tried and reverted in `2a2a40e`; this design makes that class of coupling un-reintroducible by keeping `MediaStream` out of the STT module's type signatures entirely.

**Layering (new modules, all under `src/lib/stt/` and `src/lib/consultation-draft/`):**

```
src/lib/stt/
  deepgram-config.ts     pure   — model/params object + token TTL constants   (snapshot-testable)
  silence-gate.ts        pure   — RMS + utterance-boundary state machine       (unit-testable, no mic)
  deepgram-engine.ts     impure — WS lifecycle, KeepAlive, reconnect, renewal
  stt-lock.ts            impure — cross-tab exclusive lock (Web Locks API)
  transcript-buffer.ts   pure   — batching/flush policy for final entries      (unit-testable)

src/lib/consultation-draft/
  contract.ts            pure   — the draft shape + enum literal unions (single source of truth)
  prompt.ts              pure   — transcript + pet context -> messages[]
  schema.ts              pure   — parseDraft(raw): DraftParseResult             (unit-testable)

src/lib/informes/
  patch-guard.ts         pure   — evaluatePatch({existing, body}) -> decision   (unit-testable)
```

The pure/impure split is not aesthetics. This repo has **zero tests and no test step in CI**. The only way tests get written and stay green is if the risky logic is a pure function with no Supabase, no WebSocket, no DOM. Every decision below that could silently corrupt a clinical record or double-bill lives in a pure module. See §9.

---

## 2. Component map & data flow

### 2.1 Live consult (happy path)

```
VET TAB (window.open workspace)              OWNER TAB (phone/desktop)
  useConsultationStt()                         useConsultationStt()
    ↳ stt-lock: acquire "stt:{apptId}:vet"       ↳ stt-lock: acquire "stt:{apptId}:owner"
    ↳ getUserMedia(audio)  [own mic only]        ↳ getUserMedia(audio)  [own mic only]
    ↳ AudioWorklet → 16kHz PCM16 frames          ↳ same
    ↳ silence-gate: SENDING | IDLE               ↳ same
    ↳ WS wss://api.deepgram.com/v1/listen        ↳ same (second, independent socket)
         ↳ interim  → local state + broadcast    ↳ ...
         ↳ final    → local state + broadcast + transcript-buffer
                                    │
                                    ▼
              Supabase Realtime broadcast  `transcripts:{appointmentId}`
                     (event 'speech', payload = TranscriptEntry)   ← UNCHANGED CONTRACT
                                    │
              ┌─────────────────────┴─────────────────────┐
              ▼                                           ▼
       every subscriber renders                  transcript-buffer flush (5s / 10 entries /
       the merged transcript                     pagehide-beacon)
       (incl. follower tabs that                        │
        hold no STT lock)                               ▼
                                          POST /api/consultations/{apptId}/transcript
                                                 (idempotent upsert by entry id)
                                                        │
                                                        ▼
                                          consultation_transcript_entries  (FINALS ONLY)
```

### 2.2 Draft → record

```
[vet clicks "Generar borrador"  OR  consult ends]
        │
        ▼
POST /api/ai/consultation-draft { appointmentId }
        │  server reads transcript FROM DB (never trusts a client-supplied transcript)
        │  + pet context (reuse ai-chat's petContext builder)
        ▼
prompt.ts → callAIProvider(key, model, messages, 0.2, 2500, { jsonMode: true })
        │
        ▼
schema.ts parseDraft()  ──fail──► one repair retry (temp 0) ──fail──► 502 DRAFT_PARSE_FAILED
        │ ok                                                            (UI: manual form, Retry)
        ▼
consultation_sessions.draft (jsonb) + draft_model + draft_generated_at
        │
        ▼
workspace pre-fills EVERY editable field (form + exam + meds + vaccines)
        │  vet edits freely → debounced 1500ms PATCH /api/consultations/{apptId}/draft
        │                     + blur + pagehide(sendBeacon)
        ▼
[vet clicks "Confirmar informe"]
        │
        ▼
POST /api/vet/informes  (EXISTING endpoint, unchanged contract)
        │  → medical_records row, is_published = false
        │  → consultation_sessions.status='confirmed', medical_record_id = record.id
        ▼
[vet clicks "Publicar"]  PATCH /api/vet/informes/{id} { is_published: true }
        │  → atomic one-way flip (§5) → prescription (unique-indexed) + owner notification
        ▼
PUBLISHED = TERMINAL.  Corrections → POST /api/vet/informes/{id}/addenda (append-only)
```

**Key property: no draft `medical_records` row ever exists.** The `medical_records` row is born correct, at confirm time, through the endpoint that already exists. See ADR-3.

---

## 3. ADR-1 — Deepgram credential delivery (Question A)

**Decision:** browser opens the Deepgram WebSocket **directly**, authenticated by a short-lived token minted by `POST /api/ai/transcription-token`, modelled on `/api/video/token`. Permanent key stays server-only in `DEEPGRAM_API_KEY` (env, not DB — unlike `ai_agent.openai_api_key`, this key is per-environment infrastructure, not tenant config).

**Rejected:** WS proxy through Next.js. App Router route handlers are not long-lived WebSocket servers; it adds a latency hop into a live clinical conversation and doubles audio bandwidth through our infra, for two concurrent streams per consult. Already rejected at proposal; not re-litigated.

### 3.1 Token route

```
POST /api/ai/transcription-token
body: { appointmentId: string }
```

Authz, mirroring `/api/video/token` (`src/app/api/video/token/route.ts:84-120`) exactly:
1. `supabase.auth.getUser()` → 401 if absent.
2. `profiles` lookup by `user_id` → 403 if absent.
3. `appointments` lookup by id → 404 if absent.
4. `appt.owner_id === profile.id` (owner) OR `appt.vet_id === profile.id` (vet) → else **403**. A caller can only ever mint a token for a consult they are a party to.
5. **Owner-consent gate (forward-compat, see §8):** if the resolved role is `owner` and `getOwnerSttConsent(appointmentId) === false` → **403 `{ code: 'STT_CONSENT_REQUIRED' }`**. Today that helper reads a feature flag defaulting to OFF in production. When GDPR consent lands, only that helper's body changes. **The gate is server-side because a client-side flag is not a control.**
6. Mint and return `{ access_token, expires_in, params }` — `params` is the serialized `deepgram-config.ts` query string, so the *server* decides the model/params and a client cannot escalate to a pricier model.

**Deepgram grant call [VERIFY]:**
```
POST https://api.deepgram.com/v1/auth/grant
Authorization: Token ${DEEPGRAM_API_KEY}
body: { ttl_seconds: <TTL> }
→ { access_token: "<jwt>", expires_in: <seconds> }
```
Client then opens the socket. **Browsers cannot set an `Authorization` header on a WebSocket handshake**, so the token must be passed via the WS sub-protocol — believed to be `new WebSocket(url, ['bearer', token])` **[VERIFY]**. If that sub-protocol form is not supported, the documented fallback is a query-string token on the WS URL. **Both variants live behind `deepgram-engine.ts#openSocket()`; the spike (§9) picks one.**

### 3.2 The "~250 mints/day cap"

**Assessment: probably a conflation, but treat as unverified. [VERIFY — highest priority spike item]**

The `250/day` figure most plausibly refers to the **legacy temporary-API-key creation flow** (`POST /v1/projects/{id}/keys`, which creates real, listable API keys and is subject to a per-project key limit), *not* to the newer `/v1/auth/grant` short-lived-JWT endpoint, which exists precisely to be minted at high frequency. If that reading is right, there is no meaningful cap and this section is moot.

**The design does not depend on being right.** Mitigation is built in regardless:

1. **Request the maximum permitted TTL** (believed up to 3600s **[VERIFY]**; if the ceiling is 30s the renewal loop in §3.3 handles it — it is TTL-agnostic by construction).
2. **Server-side grant cache in Redis.** `ioredis` is already a dependency. Cache key `dg:grant:{appointmentId}:{profileId}`, TTL = `expires_in - 120s`. **A reconnect storm, a tab reload, or a component remount all reuse the cached grant.** This collapses N client reconnects into 1 mint. Without this, an unstable mobile connection alone could burn hundreds of mints in one consult.
3. **Mint budget counter + circuit breaker.** `INCR dg:mints:{YYYY-MM-DD}` with a 48h TTL. If the counter crosses `DEEPGRAM_MINT_BUDGET` (env, default 200), the route returns **503 `{ code: 'STT_BUDGET_EXCEEDED' }`** and the client degrades to the Web Speech fallback (still present behind the feature flag — see Rollback in the proposal). We find out *before* Deepgram tells us, and the consult still works, degraded.

**If the cap turns out to be real AND binding at our volume**, ephemeral tokens are still viable with the cache: worst case is one mint per participant per consult = 2 mints/consult, i.e. 125 consults/day before the cap bites. If that ceiling is unacceptable, the escalation path is **not** a WS proxy — it is to ask Deepgram to raise the limit, or to move to a long-lived scoped project key held server-side and injected per-socket via a short-lived signed URL. That decision is deferred; the cache makes it unlikely to be needed. **Record the spike's finding in the design before writing engine code.**

### 3.3 Streaming params (Spanish veterinary speech)

All of this is one object in `src/lib/stt/deepgram-config.ts`, serialized server-side:

```ts
export const DEEPGRAM_STT_PARAMS = {
  // Model [VERIFY]: nova-3 shipped English-first; multilingual arrived later via language=multi.
  // nova-2 has explicit `es` / `es-419` support. The spike MUST A/B nova-3+multi vs nova-2+es
  // on a real Spanish veterinary consult recording and pick on WER, not on marketing.
  model: 'nova-3',
  language: 'multi',           // fallback candidate: { model: 'nova-2', language: 'es' }

  encoding: 'linear16',
  sample_rate: 16000,
  channels: 1,

  interim_results: true,       // required — the TranscriptEntry.interim contract depends on it
  punctuate: true,
  smart_format: true,          // numbers, dates, doses ("2,5 mg") — high value for clinical text
  filler_words: false,
  diarize: false,              // slice 1: one speaker per socket. Diarization is slice 2 (presencial).

  endpointing: 300,            // ms of silence → finalize utterance
  utterance_end_ms: 1000,      // UtteranceEnd event → hard turn boundary
  vad_events: true,            // SpeechStarted events → drive the silence gate's resume trigger
} as const
```

**Veterinary vocabulary boosting [VERIFY]:** two mutually-exclusive mechanisms exist — `keywords` (nova-2 family) and `keyterm` (nova-3, believed English-only at launch). **Do not guess.** The spike determines which is available for the chosen model+language combo. The term list itself lives in `src/lib/stt/vet-keyterms.ts` (~40 terms max — over-boosting degrades general accuracy): drug names (meloxicam, cefovecina, apoquel, bravecto), pathologies (gastroenteritis, otitis, piómetra, leishmaniosis, dirofilariosis), procedures (ovariohisterectomía, profilaxis dental), units (mg/kg, ml, mcg), and species/breed terms that Spanish ASR routinely mangles. If neither mechanism is available for the chosen model, **ship without boosting** — the transcript is a draft input reviewed by a vet, not a legal record. Do not block PR #2 on it.

### 3.4 KeepAlive + silence gating (cost control)

**Billing claim [VERIFY, but architecturally safe either way]:** Deepgram bills **audio submitted**, not socket uptime; `KeepAlive` exists precisely to hold a socket open during silence without incurring cost, and the socket times out after ~10s of no audio.

**Design (`src/lib/stt/silence-gate.ts` — pure state machine, no mic, no timers injected):**

```ts
type GateState = 'SENDING' | 'IDLE'
type GateInput = {
  rms: number              // per 20ms frame
  sawSpeechFinal: boolean  // Deepgram emitted speech_final / UtteranceEnd for the last utterance
  nowMs: number
}
transition(state, input, cfg): { next: GateState, sendAudio: boolean, sendKeepAlive: boolean, flushPreroll: boolean }
```

Rules:

- **SENDING → IDLE** requires BOTH: (a) `rms < SILENCE_RMS_THRESHOLD` continuously for `SILENCE_HOLD_MS = 2000`, AND (b) `sawSpeechFinal === true` for the last utterance. **Condition (b) is non-negotiable — it is what makes "never clip mid-utterance" a structural guarantee rather than a hope.** Deepgram's own guidance warns that third-party VAD frame-dropping wrecks accuracy and finalization latency; we only cut *dead air between utterances*, never inside one.
- **IDLE:** stop pushing audio frames. Send `{"type":"KeepAlive"}` every **5000ms** (comfortably inside the believed ~10s idle timeout).
- **IDLE → SENDING:** on the **first** frame with `rms >= SILENCE_RMS_THRESHOLD`, or on a Deepgram `SpeechStarted` VAD event, whichever fires first.
- **Pre-roll:** a **300ms ring buffer** of PCM frames is kept even while IDLE. On resume, the buffer is flushed to the socket *before* live frames. Without this, the first phoneme of every resumed utterance is eaten and the gate becomes an accuracy regression instead of a cost win. **This is the detail that makes silence gating safe.**
- `SILENCE_RMS_THRESHOLD`: calibrate during the spike against a real consult (typical starting point −45 dBFS). Ship it as an env-overridable constant, not a magic number buried in the engine.

**Hard session cap:** `MAX_STT_SESSION_MS = 90 min`. On expiry the engine stops, sets state `'idle'`, and the UI shows "Transcripción detenida (límite de sesión). Pulsa para reanudar." A forgotten open tab must not stream for eight hours.

### 3.5 Reconnection & token renewal

- **Proactive renewal:** a timer at `expires_in - 120s` fetches a fresh grant into memory (served from the Redis cache if warm). The socket is *not* torn down — the new token is only used by the next `openSocket()`.
- **Reactive reconnect:** on WS `close` with a non-normal code, or on any auth-class rejection, reconnect with exponential backoff `500ms → 1s → 2s → 4s → 8s → 16s → 30s (cap)`, max 10 attempts, ±20% jitter. Every reconnect fetches a grant through the token route (cache-hit in the normal case → not a new mint).
- **State survives reconnects for free.** `entries` live in React state + the DB, not in the socket. A dropped socket loses at most the in-flight interim, which is by definition disposable.
- After 10 failed attempts: state `'error'`, UI offers "Reintentar transcripción", and (if the feature flag allows) falls back to Web Speech. **The consult itself is never interrupted — the video call is a separate plane and does not care.**

---

## 4. ADR-2 — Single-recognizer election (Question B)

**The bug is worse than reported.** The prompt identifies two *in-tab* mount points (`VideoRoom.tsx:61`, `FloatingVideoOverlay.tsx:19`, both gated on the same `isOpen`). Reading the code, there is a **third, cross-tab** vector the prompt did not name: the vet workspace opens in a **`window.open` tab** while the agenda tab keeps its own `VideoCallProvider` + `FloatingVideoOverlay` mounted with `context.isOpen === true`. `ConsultationWorkspaceClient.tsx:424` instantiates the vet recognizer in the new tab. **Each tab has its own React tree — a module-level mutex or a lifted context CANNOT see across tabs.** With Web Speech this was invisible (free, and the browser arbitrates the mic). With Deepgram it is **two billed sockets and duplicate `TranscriptEntry` ids for the vet, not just the owner.**

Any fix that only lifts state into `VideoCallContext` therefore **fails**. Two layers, both required:

### Layer 1 (primary) — cross-tab exclusive lock via the Web Locks API

`src/lib/stt/stt-lock.ts`:

```ts
// Lock name is the identity of the stream, not of the component.
const lockName = `stt:${appointmentId}:${role}`

navigator.locks.request(lockName, { mode: 'exclusive', signal: abortSignal }, async () => {
  onAcquired()          // ← ONLY here do we getUserMedia + open the Deepgram socket
  await heldUntilAborted // hold the lock for the socket's entire lifetime
})
```

- `navigator.locks` is **same-origin, cross-tab, exclusive, and auto-released on tab crash/close** — exactly the primitive this problem needs. Baseline in all modern browsers (Safari 15.4+).
- **Non-holders do not error and do not degrade.** They still subscribe to `transcripts:{appointmentId}` and render the full merged transcript, because the Realtime broadcast already distributes every entry. A follower tab is visually indistinguishable from the leader. This falls out of the existing architecture for free — it is why the broadcast contract is worth preserving.
- If the leader tab closes, the lock releases and a waiting follower is granted it and **transparently promotes itself**, opening its own socket. Continuity across an accidental tab close, for free.
- **Fallback** (no `navigator.locks`): a `BroadcastChannel('petfhans-stt')` heartbeat election — leader broadcasts `{lockName, tabId, ts}` every 2s; a tab claims leadership if no heartbeat for that `lockName` in 5s, lowest `tabId` wins ties. Strictly worse (a ~5s dual-socket window is possible during handover) but bounded, and only reachable on browsers we do not target.

### Layer 2 (structural) — one engine instance per tab, by refcount

Components stop instantiating the engine. `useSpeechRecognition` is **deleted as a public API** and replaced:

- `<ConsultationSttProvider>` is mounted **once**, inside `VideoCallProvider` (`src/contexts/VideoCallContext.tsx`), so it exists exactly once per tab.
- Consumers call `useSttRegistration({ appointmentId, role, active })`. The provider **refcounts** registrations. The engine runs iff `refcount > 0` for a given `(appointmentId, role)` — **N registrations, one engine.** `VideoRoom.tsx` and `FloatingVideoOverlay.tsx` can both mount and both register; that produces one socket, not two.
- Consumers read `{ state, entries, pause, resume, clear }` from `useConsultationStt()`. The `TranscriptEntry` shape and the `transcripts:{appointmentId}` channel are **unchanged** — this is an internal refactor, invisible to the broadcast contract.

Refcounting (not "first mount wins") is what makes unmount-order safe: `FloatingVideoOverlay` unmounting must not kill the socket while `VideoRoom` is still active.

**Why both layers.** Layer 2 alone leaves the cross-tab hole. Layer 1 alone works but leaves two engine instances in one tab fighting over `getUserMedia` and one of them permanently parked in a lock queue — wasteful and confusing to debug. Layer 1 is the correctness guarantee; Layer 2 is the sane component model.

**Owner path check:** `VideoRoom` deliberately ignores context values for owners (`hasContext = !!context && role === 'vet'`, line 40) and uses local `open` state. The provider is still mounted in the owner tree (`FloatingVideoOverlay` reads `context?.role === 'owner'`), so `useSttRegistration` is reachable. The owner's `active` is `role === 'owner' && (hasContext ? context.isOpen : open)` — computed at each call site, refcounted by the provider. **Do not try to derive owner activity from `context.isOpen` alone; the owner's `VideoRoom` path does not set it.** That is precisely the trap that would silently disable owner transcription.

---

## 5. ADR-3 — Draft & transcript persistence (Question C)

**Decision: two new dedicated tables. NOT an early draft `medical_records` row.**

Rejected — draft `medical_records` row (`is_published:false`, written at consult start):
- Pollutes the clinical table with abandoned/never-confirmed consults. `GET /api/vet/informes` lists reports and computes dashboard metrics off that table (`src/app/api/vet/informes/route.ts:170-176`) — half-typed drafts would corrupt them.
- `POST /api/vet/informes` requires `pet_id, visit_date, reason` (line 218). At consult start `reason` does not exist yet. We would have to weaken the endpoint's validation, i.e. weaken the guarantees on the *clinical* table to serve a *scratchpad* need. Wrong trade.
- **GDPR:** the transcript is a deletion/retention target on a different clock from the clinical record (which is legally retained for years). Coupling them into one row makes "delete the transcript, keep the record" a schema migration instead of a `DELETE`.

Rejected — transcript as a jsonb blob on the session row: every flush rewrites the whole array (write amplification, lost-update races between the vet tab and the owner tab flushing concurrently).

### 5.1 Schema

```sql
create table if not exists public.consultation_sessions (
  id                 uuid primary key default gen_random_uuid(),
  appointment_id     uuid not null unique references public.appointments(id) on delete cascade,
  vet_id             uuid not null references public.profiles(id),
  pet_id             uuid not null references public.pets(id),
  status             text not null default 'active'
                       check (status in ('active','draft_ready','confirmed','abandoned')),
  started_at         timestamptz not null default now(),
  ended_at           timestamptz,
  draft              jsonb,             -- the editable draft (AI-generated, then vet-edited)
  draft_source       jsonb,             -- IMMUTABLE snapshot of what the AI originally proposed
  draft_model        text,
  draft_generated_at timestamptz,
  draft_edited_at    timestamptz,
  medical_record_id  uuid references public.medical_records(id),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table if not exists public.consultation_transcript_entries (
  id             uuid primary key,      -- ← the CLIENT-generated TranscriptEntry.id. Not defaulted.
  session_id     uuid not null references public.consultation_sessions(id) on delete cascade,
  speaker        text not null check (speaker in ('vet','owner')),
  text           text not null,
  spoken_at      timestamptz not null,
  seq            bigserial,
  created_at     timestamptz not null default now()
);
create index consultation_transcript_entries_session_seq_idx
  on public.consultation_transcript_entries (session_id, seq);
```

**`id` is the client-generated `crypto.randomUUID()` from `TranscriptEntry`, used as the primary key.** That single choice is what makes the whole write path safe: the flush is an `upsert ... on conflict (id) do nothing`, so **retries, double-flushes, and simultaneous flushes from the vet tab and the owner tab all collapse to one row.** It dissolves the "who is the designated writer?" question entirely — *everybody* can write, duplicates are impossible. Both sides flush; the DB arbitrates.

`draft_source` is kept separate from `draft` and **never overwritten after generation**. When a vet signs an informe, we can prove what the AI proposed versus what the human changed. That is a liability artifact, not a nicety, given constraint 7 (the AI pre-fills diagnosis, treatment and doses).

### 5.2 Write cadence — the DB is never hammered

| Data | Persisted? | Cadence |
|---|---|---|
| **Interim** `TranscriptEntry` | **NEVER** | Realtime broadcast only. Ephemeral by definition — an interim is a guess that a final replaces milliseconds later. Persisting them would be pure write amplification for zero recovery value. |
| **Final** `TranscriptEntry` | Yes | Batched: flush when **buffer ≥ 10 entries** OR **5s since last flush**, whichever first. Plus a forced flush on `visibilitychange → hidden` and on `pagehide` via **`navigator.sendBeacon`** (fire-and-forget; survives tab close, which `fetch` does not). |
| **Draft edits** (vet typing) | Yes | Debounced **1500ms**, plus on field blur, plus `pagehide` beacon. `PATCH /api/consultations/{apptId}/draft`. |

**Worst-case loss on a hard power cut: ~5 seconds of speech.** That satisfies constraint 8 without turning a live transcript into a write-per-keystroke DDoS on Postgres. A busy consult produces maybe 10–20 final entries per minute → ~2–4 requests/minute/participant. Trivial.

Batching lives in `src/lib/stt/transcript-buffer.ts` as a **pure** policy function (`shouldFlush(buffer, lastFlushMs, now) → boolean`), so the cadence is unit-testable without a network.

### 5.3 Crash recovery

On workspace mount: `GET /api/consultations/{appointmentId}` → `{ session, entries[], draft }`. The STT hook seeds `entries` from the response before opening the socket. Reopening the tab after a power cut restores the transcript and the draft exactly as of the last flush. The session row is created lazily by the first write (transcript flush or draft PATCH), keyed on the unique `appointment_id` — `upsert on conflict (appointment_id)`, so a race between the vet's first flush and the owner's first flush creates one session, not two.

### 5.4 Retention & reconciliation with `POST /api/vet/informes`

At confirm, the workspace POSTs the (vet-edited) draft to the **existing, unchanged** `POST /api/vet/informes`, then marks the session `confirmed` with `medical_record_id`. **The clinical table has exactly one write path, as it does today.** That is the whole point of not writing early drafts into it.

Retention: transcript entries are purged **N days after `confirmed`** (recommend **30 days**, scheduled job). The `draft` / `draft_source` jsonb is retained with the session as an audit trail. **The exact retention window and whether the raw transcript is retained at all is an unanswered product/legal question (proposal Q1) — it is a `DELETE` policy, not a schema change, so it does not block this design.** Flagging it rather than silently choosing.

---

## 6. ADR-4 — Draft content-edit endpoint (Question D)

**Decision: extend the existing `PATCH /api/vet/informes/[id]`. Do NOT add a second endpoint.**

Rationale: the immutability rule ("published is terminal") is a **single invariant**. Split it across two endpoints and you must implement the 409 guard twice, and it *will* drift — the first person to add a field to the "content" endpoint will forget the guard. One endpoint, one guard, one place to reason about the lifecycle. This also means the guard is a pure function the tests can pin.

`src/lib/informes/patch-guard.ts` (**pure — no Supabase, no Next, fully unit-testable**):

```ts
const CONTENT_FIELDS = [
  'visit_date','visit_type','reason','diagnosis','prognosis','treatment',
  'notes','next_visit','medications','vaccines','physical_exam',
] as const   // ALLOWLIST. Never spread req.body. `id`, `vet_id`, `pet_id`, `created_at` are unpatchable.

type Decision =
  | { action: 'reject'; status: 409 | 400; code: string; message: string }
  | { action: 'noop' }                                    // idempotent re-publish
  | { action: 'update'; patch: Record<string, unknown> }  // draft content edit
  | { action: 'publish'; patch: Record<string, unknown> } // transition + side effects

export function evaluatePatch(existing: { is_published: boolean }, body: unknown): Decision
```

Decision table:

| `existing.is_published` | body contains | Result |
|---|---|---|
| `true` | any content field | **409** `RECORD_PUBLISHED` — "Informe publicado: no se puede modificar. Usa una adenda." |
| `true` | `is_published: false` | **409** `PUBLISH_IS_TERMINAL` |
| `true` | `is_published: true` only | **200 noop** — idempotent. No prescription. No notification. |
| `false` | content fields (± `is_published:false`) | **200 update** (allowlisted patch only) |
| `false` | `is_published: true` (± content) | **200 publish** — content applied *then* the publish transition |
| any | non-allowlisted keys only, or `{}` | **400** `EMPTY_PATCH` |
| any | `is_published` present, not a boolean | **400** (preserves today's behaviour, `route.ts:49-51`) |

The route becomes: authz (unchanged, `route.ts:14-44`) → `evaluatePatch()` → switch. All the dangerous logic is in the pure function. **This is how three of the five tests in §9 become possible at all.**

Corrections after publish: `POST /api/vet/informes/[id]/addenda { body: string }` → a `record_addenda` row. Returns 400 if the record is *not* published (an unpublished record should be edited, not amended). Addenda are returned by the record GET and rendered under the record. **Per the proposal's stated assumption: addenda are owner-visible and do NOT re-issue the prescription and do NOT re-notify.** That assumption is still unconfirmed by the user (proposal Q2) — it is a 5-line change in the addenda route if the answer flips.

---

## 7. ADR-5 — Prescription idempotency, defence in depth (Question E)

The confirmed bug (`src/app/api/vet/informes/[id]/route.ts:66-125`): `wasPublished` is read fresh from the DB, the write is a blind `update({ is_published })`, and the side effects are gated on an in-process comparison. This is a textbook **TOCTOU**. Two *concurrent* publish requests both read `wasPublished === false` and both create a prescription — **the unpublish→republish path is not even required to trigger it.** The 409 guard closes the reported path; it does nothing about the race. Three independent layers, each sufficient to prevent a duplicate on its own:

**Layer 1 — 409 guard (§6).** Closes the reported publish→unpublish→republish path. *Necessary, not sufficient.*

**Layer 2 — atomic one-way flip. This is the primary guarantee.**

```sql
alter table public.medical_records add column if not exists published_at timestamptz;
```
```ts
const { data: flipped } = await admin
  .from('medical_records')
  .update({ is_published: true, published_at: new Date().toISOString() })
  .eq('id', id)
  .eq('is_published', false)        // ← the guard is IN the WHERE clause
  .select()
  .maybeSingle()

if (!flipped) {
  // Someone else already published. We did NOT flip the bit.
  // → NO prescription. NO notification. Return 200 (idempotent).
  return NextResponse.json({ ok: true, record: existingRecord, alreadyPublished: true })
}
// Only the request that ACTUALLY flipped the bit runs the side effects.
```
The read-then-decide becomes a **conditional write**, so Postgres — not our JavaScript — arbitrates the winner. Exactly one request can ever transition the row, therefore **exactly one prescription and exactly one notification pair can ever be produced.** This also fixes the notification duplication, which no uniqueness constraint would have covered.

**Layer 3 — DB uniqueness on the prescription's source. This is the layer that survives future developers.**

```sql
alter table public.prescriptions
  add column if not exists source_record_id uuid references public.medical_records(id);

create unique index if not exists prescriptions_source_record_id_key
  on public.prescriptions (source_record_id)
  where source_record_id is not null;   -- partial: legacy/manual prescriptions (NULL) unaffected
```
Publish inserts with `source_record_id = record.id`. A second insert raises **23505**, which the route catches and treats as *"already issued"* — log, do not fail the request. **Even if someone later re-adds an unpublish path, deletes the 409 guard, and reverts the atomic flip, the database still physically refuses a second prescription for the same record.** The invariant is now expressed where it belongs: in the schema.

Backfill: existing published records have `source_record_id = NULL` and are untouched. The partial index means the constraint applies only to prescriptions issued from this point forward. **No backfill required, no risk to live data.** If a backfill is wanted later it is a separate, reversible migration.

---

## 8. ADR-6 — Migrations & `record_addenda` (Question F)

**Finding, stated plainly:** there are **zero `.sql` files** in the repo. `supabase/README.md` documents a `supabase/migrations/` folder that **has never existed**. Every schema change in this product's history was made by hand in the Supabase dashboard, with **no history, no review, and no rollback.** That is the single largest unmanaged risk in this change, and it is not a Deepgram problem.

**Decision: this change creates `supabase/migrations/` and commits its DDL as the first real migrations.** Four files:

```
supabase/migrations/
  README.md                                   ← the baseline-gap disclosure (below)
  20260713120000_record_addenda.sql
  20260713120100_prescription_idempotency.sql
  20260713120200_consultation_sessions.sql
```

`README.md` must state, without euphemism: *"Migrations begin here. The pre-existing schema (profiles, pets, appointments, medical_records, prescriptions, notifications, ai_agent, video_provider_settings, …) was created out-of-band via the Supabase dashboard and is NOT captured in this folder. These files are therefore not sufficient to rebuild the database from empty. Every future schema change MUST land as a file here. Baselining the existing schema (`supabase db diff`) is tracked separately."* Pretending the folder is a complete history would be worse than not having it.

Every migration in this change is written **idempotently** (`if not exists`, `create or replace`) so it is safe whether it is applied via `supabase db push` or pasted into the dashboard — which is the transition reality.

### `record_addenda` DDL

```sql
create table if not exists public.record_addenda (
  id         uuid primary key default gen_random_uuid(),
  record_id  uuid not null references public.medical_records(id) on delete restrict,
  author_id  uuid not null references public.profiles(id),
  body       text not null check (length(btrim(body)) > 0),
  created_at timestamptz not null default now()
);
create index if not exists record_addenda_record_id_created_at_idx
  on public.record_addenda (record_id, created_at);
```

`on delete restrict`, not `cascade`: a medical record with addenda **must not be deletable**.

**Append-only, enforced by the database — not by a code comment:**

```sql
create or replace function public.record_addenda_append_only()
returns trigger language plpgsql as $$
begin
  raise exception 'record_addenda is append-only (no UPDATE, no DELETE)';
end $$;

drop trigger if exists record_addenda_no_update on public.record_addenda;
create trigger record_addenda_no_update before update on public.record_addenda
  for each row execute function public.record_addenda_append_only();

drop trigger if exists record_addenda_no_delete on public.record_addenda;
create trigger record_addenda_no_delete before delete on public.record_addenda
  for each row execute function public.record_addenda_append_only();
```

**Why a trigger and not "the API just won't offer a PATCH":** every API route in this repo uses `createAdminClient()` — the **service-role key, which bypasses RLS entirely.** App-level append-only is therefore one careless `admin.from('record_addenda').update(...)` away from being false. The trigger fires for the service role too. It is the only place "append-only" can be *true* rather than *intended*.

### RLS — the honest position

**RLS is not a meaningful control on the existing API surface**, because every route authenticates with `supabase.auth.getUser()` and then does all its data access through the **service-role admin client**, which bypasses RLS by design. Vet/tutor visibility today is enforced in app code (e.g. `route.ts:42` — `existingRecord.vet_id !== profile.id → 403`). That is a pre-existing platform-wide architectural fact and **this change does not fix it; fixing it is its own change, and a big one.**

What this change *does* do, at zero cost:

```sql
alter table public.record_addenda                 enable row level security;
alter table public.consultation_sessions          enable row level security;
alter table public.consultation_transcript_entries enable row level security;
-- No policies are created. Default-deny: anon/authenticated clients get nothing.
-- Service-role API routes (the only intended access path) are unaffected.
```

Default-deny with no policies means that if a browser client ever reaches these tables directly with the anon key — including a **raw consultation transcript**, which is the most sensitive artifact this product has ever stored — it gets **zero rows**. Strictly better than the status quo, costs one line per table, and does not pretend to be a platform-wide RLS rollout.

---

## 9. ADR-7 — AI draft generation (Question G)

### 9.1 Contract

`src/lib/consultation-draft/contract.ts` is the **single source of truth** for the draft shape, mirroring `src/app/vet/(protected)/informes/new/page.tsx` and the `POST /api/vet/informes` body (`route.ts:203-216`) exactly:

```ts
export const VISIT_TYPES  = ['consultation','vaccination','surgery','emergency','checkup'] as const // ← confirm against the form's option list at implementation
export const SYSTEM_STATES = ['Normal','Leve','Moderado','Grave','N/E'] as const
export const GENERAL_STATES = [...] as const   // from the form's option lists
export const MUCOUS = [...] as const
export const HYDRATION = [...] as const
export const ROUTES = [...] as const
export const DOSE_TYPES = [...] as const

export interface ConsultationDraft {
  form: { visit_date: string|null; visit_type: VisitType; reason: string; diagnosis: string
          prognosis: string; treatment: string; notes: string; next_visit: string|null }
  exam: PhysicalExam        // vitals as string-numbers; enums from the lists above
  meds: Medication[]
  vaccines: Vaccine[]
}
```

The enum literal lists are **imported by both the prompt builder and the validator**, so a prompt that advertises an option the form cannot render is impossible by construction.

### 9.2 Structured output across three providers

`callAIProvider()` (`src/lib/ai-provider.ts:17-23`) forwards only `messages / temperature / max_tokens` — it exposes **no** `response_format` and no Gemini `generationConfig`. The provider is sniffed from the DB key prefix, so **at runtime we do not know which of the three we will get.**

**Decision: additive, non-breaking 6th parameter.**

```ts
export async function callAIProvider(
  apiKey: string, model: string, messages: AIMessage[],
  temperature: number, maxTokens: number,
  options?: { jsonMode?: boolean },      // ← new, optional. Existing call sites unchanged.
): Promise<AIResponse>
```
- openai / openrouter → `response_format: { type: 'json_object' }`
- gemini → `generationConfig: { response_mime_type: 'application/json' }`

**Deliberately NOT attempted: strict JSON-Schema mode.** OpenAI's `json_schema` strict mode, OpenRouter's per-model support (wildly inconsistent — many models silently ignore `response_format`), and Gemini's `responseSchema` dialect are three different things. Building a schema translation layer for three providers, for one endpoint, is a lot of machinery whose failure mode is *silent*. The lowest common denominator that actually holds across all three is **"return JSON"** — and then:

> **The validator is the contract. The provider's structured-output mode is only an optimisation.**

That is the whole design. If `jsonMode` works, the validator has less to clean up. If a given OpenRouter model ignores it entirely, the validator still holds the line. Nothing downstream can tell the difference.

### 9.3 Validation (`schema.ts` — pure, unit-testable)

`parseDraft(raw: string): { ok: true; draft: ConsultationDraft; warnings: string[] } | { ok: false; reason: string }`

1. Strip markdown fences (` ```json … ``` `) — the single most common LLM JSON failure.
2. `JSON.parse`. On failure, retry on the substring from the first `{` to the last `}`. On failure → `ok: false`.
3. **Normalize field by field against `contract.ts`. Never trust, never spread:**
   - unknown keys → **dropped silently**.
   - **enums**: value not in the literal list → **safe default** (`'N/E'` for the six body systems, `''`/`null` elsewhere). **NEVER invent an enum value, never pass through an unrecognised one.** A body system the model hallucinated as `"Inflamado"` becomes `N/E` (not evaluated), which is *truthful*: it was not assessed.
   - **vitals** (`weight`, `temperature`, `heart_rate`, `respiratory_rate`): must parse as a finite number → re-emitted as a string. Non-numeric → `''`. **A hallucinated temperature is the most dangerous single output this feature can produce; it must be structurally impossible to pass through unvalidated.**
   - **dates**: must match `^\d{4}-\d{2}-\d{2}$` → else `null`.
   - **`meds[]` / `vaccines[]`**: arrays only; capped at 20 items; each field coerced to a trimmed string; items without a `name` are dropped.
   - **strings**: trimmed, length-capped (e.g. `diagnosis` ≤ 2000).
4. Every coercion appends to `warnings[]`, which is logged (and surfaced in dev) — so a model that is quietly drifting is *visible*, not silently patched over.

### 9.4 Failure mode when the LLM returns garbage

1. **One repair retry**, temperature `0`: *"Your previous response was not valid JSON. Return ONLY the JSON object, no prose, no markdown fences."*
2. Still invalid → **`502 { error: 'No se pudo generar el borrador', code: 'DRAFT_PARSE_FAILED' }`**. **Persist nothing.** UI: *"El borrador automático no está disponible. Puedes rellenar el informe manualmente."* + a Retry button.
3. **NEVER partially pre-fill from an unvalidated object. NEVER auto-publish. NEVER block the consult.** The degraded state is *an empty manual form* — which is exactly today's behaviour, so a total AI failure is a **no-regression**, not an outage. That property is what makes it safe to ship this at all.

### 9.5 Prompt & hallucination control

`prompt.ts` builds: system message (clinical role; JSON-only; the exact enum literals inlined from `contract.ts`; **"if a field is not supported by the transcript, return an empty string or `N/E` — DO NOT infer, DO NOT invent measurements, doses, or vitals that were not spoken"**; content values in Spanish, keys in English; explicit statement that this is a draft for a licensed vet to verify) + user message (pet context — reuse the `petContext` builder pattern from `ai-chat/route.ts:59-68` — plus the transcript rendered as `[hh:mm:ss] VET: …` / `[hh:mm:ss] TUTOR: …`, **finals only, ordered by `seq`**).

`temperature: 0.2`, `maxTokens: 2500`.

**The server reads the transcript from the DB, never from the request body.** A client-supplied transcript is an injection vector into a clinical record.

**UI obligation (constraint 7 says the AI pre-fills diagnosis, treatment and doses — so this is not optional):** every AI-prefilled field group is visibly marked as AI-generated until the vet touches it, and `draft_source` preserves what the AI originally said. The vet is signing this. They must know what they are signing.

**Trigger policy:** manual button ("Generar borrador") + one automatic run on consult end. **Not** on every transcript update — that would be expensive, churny, and would stomp the vet's edits. If a draft exists and `draft_edited_at` is set, regeneration requires an explicit confirmation ("Se sobrescribirán tus cambios").

---

## 10. ADR-8 — `openCall` modality fix (Question H)

Today `openCall` (`VideoCallContext.tsx:117-146`) unconditionally does `fetch('/api/video/token?appointmentId=…')`. Both call sites invoke it regardless of modality (`ConsultationWorkspaceClient.tsx:460`, `PatientDetailPanel.tsx:264`). `ConsultationWorkspaceClient` already computes the correct predicate at line 472 (`isVideo = modality === 'videollamada'`) — **it just computes it below the function that needed it.**

**Fix at both levels (belt and braces):**

1. **Call sites (the real fix).** Presencial appointments must not call `openCall` at all.
   - `ConsultationWorkspaceClient`: hoist the `isVideo` computation above `handleStart` and wrap the `await context.openCall(...)` at line 460 in `if (isVideo)`. **Everything else in `handleStart` (status transition, etc.) still runs** — starting a presencial consult must keep working.
   - `PatientDetailPanel.tsx:264`: gate on the patient's modality. If the panel's data does not carry `modality`, thread it through from the agenda query (it must be available — the panel decides whether to show a "start video" affordance). Presencial → navigate to the workspace only; no `openCall`.

2. **`openCall` itself (defence in depth).** Add an optional 5th arg:
   ```ts
   openCall(apptId, role, petName, dateLabel, opts?: { modality?: AppointmentModality })
   ```
   When `opts?.modality` is present and `!== 'videollamada'`, **skip the token fetch**, leave `tokenData` null and `tokenLoading` false, and set a new context field `isVideoCall: false`. A third call site added next year cannot reintroduce the bug.

3. **`FloatingVideoOverlay` guard.** `renderContent()` spins forever on `tokenLoading || !tokenData` (line 266) — so a presencial `openCall` must not reach it. The overlay returns `null` when `isVideoCall === false`.

**Risk to video consults: nil.** For `modality === 'videollamada'` every branch is byte-identical to today. `AppointmentModality = 'presencial' | 'videollamada'` (`src/types/appointment-flow.ts:2`).

---

## 11. Consent forward-compatibility (out of scope, must not require rework)

GDPR consent is owned by another developer and is out of scope. **The owner-side STT start path is designed today so that gating it later is a one-function change:**

```ts
// src/lib/consent/stt-consent.ts
export async function getOwnerSttConsent(appointmentId: string): Promise<boolean> {
  // TODAY: feature flag. Default FALSE in production.
  // TOMORROW: read the real consent record. NOTHING ELSE CHANGES.
  return process.env.STT_OWNER_ENABLED === 'true'
}
```

Two call points, both already in the design:
- **Server (the actual control):** `POST /api/ai/transcription-token` refuses to mint an owner grant when consent is false → `403 STT_CONSENT_REQUIRED` (§3.1 step 5).
- **Client (UX only):** the owner's `useSttRegistration({ active })` is false, so no mic prompt appears at all.

The client flag is convenience; **the server gate is the control.** Vet-side STT is unaffected (the vet is the data controller's own operator, not a third-party data subject).

---

## 12. Verification spike — PR #2 task 0 (BLOCKING)

Before a line of `deepgram-engine.ts` is written, a ~60-line throwaway script (`scripts/spike-deepgram.mjs`, not shipped) must answer, against the live API and a real Spanish veterinary audio sample:

| # | Question | Why it blocks |
|---|---|---|
| 1 | Does `POST /v1/auth/grant` exist as designed? Request/response shape? **Max `ttl_seconds`?** | Determines the renewal loop's period. |
| 2 | **Is there a mint/day cap on `/auth/grant`, or was the "~250/day" figure about legacy temporary API keys?** | If a hard cap exists at our volume, §3.2's Redis cache + budget breaker must be in PR #2, not deferred. |
| 3 | How does a **browser** WS pass the token — `['bearer', token]` sub-protocol, or query string? | One line in `openSocket()`, but nothing works without it. |
| 4 | `nova-3 + language=multi` vs `nova-2 + language=es` on Spanish veterinary speech — **WER on real audio.** | Picks the model. Do not choose on marketing copy. |
| 5 | Keyword boosting: is `keyterm` available for the chosen model/language, or only `keywords` (nova-2)? | If neither → ship without boosting; do not block. |
| 6 | **Confirm billing is on audio submitted, not socket uptime.** Confirm KeepAlive holds the socket without billing. Confirm the idle-timeout window. | The entire cost model. If billing is per-socket-second, the silence gate is pointless and the design needs a "close and reopen the socket on silence" strategy instead. |

**Findings are written back into `deepgram-config.ts` and this design doc before implementation.** If #6 comes back the wrong way, escalate — that is a cost-model change, not an implementation detail.

---

## 13. Testability & the minimum tests worth writing

**Honest state:** zero test files (`vitest run` → "No test files found"). CI = `lint` + `tsc --noEmit` + `build`, **no test step** (`.github/workflows/ci.yml`). ~25 test files were deleted and the CI test step removed in a recent main merge. There is no safety net.

**This design responds to that by pushing every dangerous decision into a pure function**, so that a test needs no Supabase, no WebSocket, no mic, no DOM — the excuses evaporate.

**Minimum tests. All five are pure unit tests. All five are cheap. Any of them failing means clinical or financial damage.**

| # | Target | Asserts |
|---|---|---|
| **T1** | `informes/patch-guard.evaluatePatch` | Published record + any content field → **409**. |
| **T2** | `informes/patch-guard.evaluatePatch` | Published record + `is_published:false` → **409** (publish is terminal). |
| **T3** | `informes/patch-guard.evaluatePatch` | Published + `is_published:true` → **noop** (no prescription, no notification). Draft + `is_published:true` → **publish** exactly once. Non-allowlisted keys stripped. |
| **T4** | `consultation-draft/schema.parseDraft` | Fenced JSON parses. Garbage → `ok:false` (never a partial draft). Invalid enum → safe default, never passed through. Hallucinated non-numeric vitals → `''`. Unknown keys dropped. |
| **T5** | `stt/silence-gate.transition` | Never enters `IDLE` before `sawSpeechFinal` — even after minutes of sub-threshold RMS. Pre-roll flushes on resume. |

Plus **`transcript-buffer.shouldFlush`** (batching policy) if the budget allows — cheap, and it protects the DB.

**Non-negotiable companion change:** add `npm run test:run` to `.github/workflows/ci.yml`. **Tests that CI does not run are decoration.** This is one line and it belongs in PR #1 alongside T1–T3.

Everything else — the Deepgram socket, the Realtime broadcast, the cross-tab lock — is validated **manually against a live consult**, with two browsers and the network tab open. Saying so out loud is better than pretending an integration suite exists.

---

## 14. Integration points (summary)

| Surface | Change | PR |
|---|---|---|
| `src/lib/informes/patch-guard.ts` | **New** — pure decision function | 1 |
| `src/app/api/vet/informes/[id]/route.ts` | Modified — `evaluatePatch`, atomic flip, 23505-tolerant prescription insert | 1 |
| `src/app/api/vet/informes/[id]/addenda/route.ts` | **New** — append-only corrections | 1 |
| `supabase/migrations/` + README | **New** — `record_addenda`, `prescription_idempotency` (+`published_at`) | 1 |
| `src/contexts/VideoCallContext.tsx` | Modified — `openCall(..., { modality })`, `isVideoCall` | 1 |
| `ConsultationWorkspaceClient.tsx:460`, `PatientDetailPanel.tsx:264` | Modified — modality gate | 1 |
| `.github/workflows/ci.yml` | Modified — **re-add the test step** | 1 |
| `src/lib/stt/{deepgram-config,silence-gate,deepgram-engine,stt-lock,transcript-buffer}.ts` | **New** | 2 |
| `src/hooks/useSpeechRecognition.ts` | **Replaced** by `ConsultationSttProvider` + `useSttRegistration` / `useConsultationStt`. `TranscriptEntry` + `transcripts:{apptId}` **contract preserved**. | 2 |
| `src/components/video/VideoRoom.tsx:61`, `FloatingVideoOverlay.tsx:19` | Modified — register, do not instantiate | 2 |
| `src/app/api/ai/transcription-token/route.ts` | **New** — appointment-scoped grant + consent gate + Redis cache/budget | 2 |
| `src/lib/consent/stt-consent.ts` | **New** — the one-function consent seam | 2 |
| `supabase/migrations/…_consultation_sessions.sql` | **New** — sessions + transcript entries | 3 |
| `src/app/api/consultations/[appointmentId]/{route,transcript,draft}.ts` | **New** — durable transcript + draft | 3 |
| `src/lib/consultation-draft/{contract,prompt,schema}.ts` | **New** | 3 |
| `src/app/api/ai/consultation-draft/route.ts` | **New** — `callAIProvider(..., { jsonMode: true })` | 3 |
| `src/lib/ai-provider.ts` | Modified — **additive** optional `options.jsonMode` | 3 |
| `ConsultationWorkspaceClient.tsx` (widgets) | Modified — real draft replaces the hardcoded fake (lines 225-262) | 3 |

---

## 15. Architectural risks & unresolved decisions

1. **[HIGH] Every Deepgram specific is unverified** — Context7 was unavailable in this executor. §12's spike is a **blocking** gate on PR #2. If billing turns out to be per-socket-second rather than per-audio-submitted, the silence gate is worthless and the cost model must be redesigned.
2. **[HIGH] The vet's cross-tab double-socket was not in the reported problem statement.** The `window.open` workspace + the agenda tab's still-mounted `FloatingVideoOverlay` means the *vet* can also open two billed sockets. Any fix scoped to "lift into context" would have shipped this bug. The Web Locks approach covers it — but this is exactly the class of thing that hides in a codebase with zero tests.
3. **[HIGH] AI hallucination into clinical fields.** Constraint 7 mandates pre-filling diagnosis, treatment and doses. The validator + `draft_source` audit trail + AI-generated field marking are mitigations, not a cure. **The only real control is that the vet must confirm.** Never auto-publish. Not negotiable.
4. **[MEDIUM] The migrations baseline gap.** `supabase/migrations/` starts here but does **not** contain the pre-existing schema. These files cannot rebuild the DB from empty. Baselining via `supabase db diff` is a separate change and should be scheduled.
5. **[MEDIUM] RLS is not a control on this platform** — every route uses the service-role client. Default-deny RLS on the three new tables is a strict improvement, not a fix. The raw consultation transcript is the most sensitive artifact this product has ever stored; a platform-wide RLS change deserves its own proposal.
6. **[MEDIUM] Unanswered product questions from the proposal** — transcript retention window (Q1), addenda visibility / re-notification (Q2), owner-STT default before GDPR lands (Q3), cost ceiling (Q4). The design assumes the proposal's stated defaults. All four are **config/policy changes, not schema or architecture changes**, so none of them block implementation — but they must be answered before production enablement.
7. **[LOW] `visit_type` and the exam enum literal lists** are transcribed into `contract.ts` from the form. They must be **read from the form at implementation time**, not from this document. A drifted enum silently degrades every draft to defaults.
