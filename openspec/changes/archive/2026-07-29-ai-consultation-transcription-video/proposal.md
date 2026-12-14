# Proposal: AI Consultation Transcription & Report Draft (Slice 1 — videollamada)

## Intent

The vet consultation workspace (`/vet/consultation/[id]`) ships a UI skeleton whose "AI-generated report" is hardcoded fake text, and whose transcription uses the browser Web Speech API (inaccurate, Chrome-only, no clinical-grade Spanish). Vets still type every informe by hand after the call. Make the pipeline real: accurate dual-speaker transcription → LLM draft → vet edits → immutable published record.

Two integrity defects block shipping safely: a **confirmed duplicate-prescription bug** (`api/vet/informes/[id]/route.ts:66` — publish → unpublish → republish creates a second `prescriptions` row and re-notifies the owner), and **no draft persistence** (workspace runs in a `window.open` tab; a 30-min consult's transcript is unrecoverable on crash).

## Scope

### In Scope
- Replace Web Speech with **Deepgram streaming STT** inside `useSpeechRecognition.ts`; preserve `TranscriptEntry` + Realtime channel `transcripts:${appointmentId}` (already works).
- **Decoupled capture**: each browser transcribes its own mic. Never tap call MediaStreams (Jitsi exposes none; `MediaRecorder`-on-remoteStream was reverted in `2a2a40e`). Video provider becomes irrelevant to transcription.
- **Single-instance ownership guard**: `VideoRoom.tsx:61` and `FloatingVideoOverlay.tsx:19` both mount `role:'owner'`. Two Deepgram sockets = double billing + duplicate entries. Elect exactly one active recognizer per tab.
- `POST /api/ai/transcription-token`: verify caller is vet OR owner **of that appointment**, mint short-TTL Deepgram JWT via `/auth/grant`. Permanent key stays server-side. No WS proxy.
- **Cost gating day one**: Deepgram bills audio sent, not socket uptime. Use native `endpointing`/`vad_events`; on sustained confirmed silence stop sending audio and send `KeepAlive`. Never clip mid-utterance.
- **Durable transcript + AI draft** persisted server-side, surviving tab crash.
- **Draft generation** via existing `src/lib/ai-provider.ts` → `callAIProvider()` (DB key-prefix sniffing), same pattern as `/api/vet/ai-chat`. NOT the Anthropic SDK (dead dep, zero imports in `src/`).
- **Record lifecycle**: content-edit endpoint for drafts (does not exist today — PATCH accepts only `is_published`); published records immutable; `PATCH {is_published:false}` → **409**; corrections via new append-only `record_addenda` table.
- **Start `supabase/migrations/`** (zero `.sql` files exist today) and commit `record_addenda` DDL as migration #1.
- **Cleanup**: gate `openCall()` token fetch on modality — presencial appointments currently fetch `/api/video/token` for a call that never happens.

### Out of Scope
- Presencial modality + Deepgram diarization → **Slice 2**.
- GDPR / recording consent → **external blocker, owned by another developer**. No consent mechanism exists in `src/`; `ConsentModal.tsx` is clinic-access-to-pet-data and is not reusable. Owner-side STT must be built **gate-able** on a consent flag so it can be wired when that lands.
- Backfilling the empty test suite beyond the targeted tests below.
- Diarization, speaker ID, multi-language.

## Capabilities

### New Capabilities
- `consultation-transcription`: per-participant Deepgram streaming STT, ephemeral token grant, single-instance ownership, silence/KeepAlive cost gating, durable transcript.
- `ai-report-draft`: transcript → structured `medical_records` draft via `ai-provider.ts`; persisted, editable, never auto-published.
- `medical-record-lifecycle`: draft edit endpoint, immutable-after-publish, 409 on unpublish, idempotent prescription creation, append-only `record_addenda`.

### Modified Capabilities
- None. `openspec/specs/` is empty — no existing spec contracts to delta.

## Approach

| Decision | Rationale |
|---|---|
| Per-client mic capture, broadcast over existing Realtime channel | Provider-agnostic by construction. Jitsi has no raw tracks; the stream-tapping approach was already tried and reverted. |
| Both vet and owner transcribed (2 streams) | Tutor speech **is** the anamnesis. Owner-side STT already exists (Web Speech); only the engine changes. |
| Ephemeral Deepgram JWT from a server route | Mirrors `/api/video/token`. Permanent key never in browser. WS proxying rejected: Next.js is not a long-lived WS server and it adds a latency hop to a live call. **Design must verify the reported ~250 temp-key mints/day cap via Context7 — do not trust memory.** |
| Deepgram-native VAD + KeepAlive, not third-party frame filtering | Deepgram warns client-side VAD filtering wrecks accuracy and finalization latency (clipped onsets, split utterances). Cut dead air *between* utterances only. |
| `ai-provider.ts`, not `@anthropic-ai/sdk` | The SDK is in `package.json` with zero imports. The real established pattern sniffs provider from a DB-stored key prefix. |
| Publish is terminal; corrections are addenda | Structurally kills the duplicate-prescription bug instead of patching a flag check. An unpublish path cannot re-fire prescription creation if unpublish cannot happen. |

## Affected Areas

| Area | Impact | Change |
|---|---|---|
| `src/hooks/useSpeechRecognition.ts` | Modified | Deepgram WS engine; keep `TranscriptEntry` + broadcast contract |
| `src/components/video/VideoRoom.tsx:61`, `FloatingVideoOverlay.tsx:19` | Modified | Single-recognizer election (dedupe owner streams) |
| `src/app/api/ai/transcription-token/route.ts` | New | Appointment-scoped Deepgram `/auth/grant` |
| `src/app/api/vet/informes/[id]/route.ts` | Modified | 409 on unpublish; content-edit path; idempotent prescription |
| `src/app/api/ai/consultation-draft/route.ts` (name TBD) | New | Transcript → draft via `callAIProvider()` |
| `src/app/vet/consultation/[id]/ConsultationWorkspaceClient.tsx` | Modified | Replace hardcoded draft; wire real draft + persistence |
| `src/contexts/VideoCallContext.tsx:117-146` + 2 call sites | Modified | Modality gate on token fetch |
| `supabase/migrations/` | New | Convention start + `record_addenda` DDL |
| Persistence for transcript/draft | New | Table or column — **design decision** |

## Risks

| Risk | Likelihood | Mitigation |
|---|---|---|
| Duplicate owner Deepgram sockets (2 mount points) → double billing, duplicate entries | High | Single-instance election is an explicit in-scope deliverable, not an afterthought |
| Deepgram temp-key mint cap (~250/day, unverified) | Medium | Verify at design time via Context7; mint per consult-participant, not per reconnect; monitor |
| **Zero tests. `vitest run` → "No test files found". CI = lint + tsc + build only** | High | See Verification below |
| GDPR consent absent while streaming the tutor's voice to a US processor | High | **External blocker.** Ship owner-side STT behind a feature/consent flag so it is gate-able on arrival |
| Runaway Deepgram cost on a forgotten open tab | Medium | Silence gating + KeepAlive + hard session cap |
| Draft quality poor enough that vets ignore it | Medium | Draft is never auto-published; vet always edits and confirms |

## Verification (honest)

No safety net exists. A clinical-report pipeline should not ship on "it builds". Minimum tests worth writing, in priority order:

1. `PATCH /api/vet/informes/[id]` returns **409** on `is_published: false` for a published record.
2. Prescription creation is **idempotent** — publishing twice never yields two `prescriptions` rows or two notifications.
3. Single-recognizer election: only one Deepgram session per participant per appointment.

Everything else (streaming, LLM output) is validated manually against a live consult. Say so out loud rather than pretending coverage exists.

## Rollback Plan

- Feature-flag Deepgram STT. Flag off → `useSpeechRecognition` falls back to the current Web Speech path (keep it behind the flag, delete only after a clean production week).
- Draft generation is additive; disabling the endpoint restores the current (fake-text) widget with zero data loss.
- The 409 guard and prescription idempotency are pure API-side and revert independently.
- `record_addenda` is a new table — dropping it affects nothing existing.

## Dependencies

- Deepgram account + permanent server-side API key (env var, not DB).
- GDPR/recording-consent mechanism (external owner) — **blocks production enablement of owner-side STT, not development**.
- Existing `ai_agent` DB row (key/model/prompt) for draft generation.

## Success Criteria

- [ ] Vet and owner speech both appear in the live transcript with clinical-grade Spanish accuracy, on both WebRTC and Jitsi, with zero video-provider-specific code in the transcription path.
- [ ] Exactly one Deepgram session per participant per appointment (no duplicate billed connections).
- [ ] Transcript + AI draft survive a hard browser crash mid-consult.
- [ ] Draft pre-fills the informe form fields the vet actually edits; vet confirms → `medical_records`.
- [ ] Publishing twice cannot produce a second prescription or a second owner notification.
- [ ] `PATCH {is_published:false}` on a published record returns 409; corrections land in `record_addenda`.
- [ ] Presencial appointments no longer fetch a video token.
- [ ] `supabase/migrations/` exists and contains the `record_addenda` migration.

## Delivery Note (delivery_strategy: ask-on-risk)

Rough estimate **~700–950 changed lines** across three independent concerns. **Chained PRs strongly recommended**; a single PR blows the 400-line review budget. Natural slices:

1. **Record-lifecycle integrity** (409 guard + prescription idempotency + `record_addenda` migration + the 2–3 targeted tests). Independently shippable, fixes a live bug, small diff. **Ship first.**
2. **Deepgram STT** (token route, hook engine swap, single-instance election, cost gating).
3. **AI draft + persistence** (draft endpoint, durable transcript/draft, workspace wiring, content-edit endpoint).

The `openCall` modality cleanup is a ~10-line fix that can ride along with slice 1.

## Proposal question round

Sub-agent could not ask interactively. These need user review before spec/design:

1. **Draft persistence shape**: does the transcript get its own table (audit trail, GDPR deletion target, slice-2-ready), or is it a JSON column on a draft `medical_records` row (cheaper, less to build)? This is a data-retention decision as much as a technical one — how long should a consult transcript live after the informe is published?
2. **Addenda visibility**: is a `record_addenda` entry visible to the tutor immediately, or only to the vet? Does adding an addendum to a published record re-notify the owner, and does it re-issue the prescription PDF?
3. **Consent gating**: until the GDPR work lands, is the correct default (a) owner-side STT OFF (vet-only transcription, degraded anamnesis), or (b) owner-side STT ON in staging/pilot clinics only? This decides whether slice 2 of delivery ships dark.
4. **Cost ceiling**: is there a per-consult or monthly Deepgram spend limit that should hard-stop transcription, and what should the vet see when it trips?
5. **Draft trust**: should the AI draft ever pre-fill *clinical* fields (`diagnosis`, `treatment`, medication doses), or only narrative fields (`reason`, `notes`, anamnesis), with clinical fields left blank for the vet? This is a liability question, not a UX one.

Assumptions taken in the absence of answers: transcript persisted server-side in a dedicated store; addenda vet-authored and owner-visible without re-issuing prescriptions; owner STT built behind a flag, default OFF until consent lands; AI draft pre-fills all form fields but publishes nothing without explicit vet confirmation.
