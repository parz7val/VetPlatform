# Tasks: AI Consultation Transcription & Report Draft (Slice 1)

## Review Workload Forecast

| Field | Value |
|---|---|
| Estimated changed lines | ~850 total (PR1 ~200, PR2 ~300, PR3 ~350) |
| 400-line budget risk | High (aggregate); each PR individually under 400 |
| Chained PRs recommended | Yes |
| Suggested split | PR1 (standalone) → PR2 → PR3 (chained on `feature/ai-assistant`) |
| Delivery strategy | ask-on-risk (locked by user decision, see below) |
| Chain strategy | Hybrid: PR1 = stacked-to-main (standalone); PR2→PR3 = feature-branch-chain |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: feature-branch-chain
400-line budget risk: High

Locked delivery plan (user decision, engram `architecture/consultation-delivery-plan`): PR1 targets `main` directly (live bug fix, must not wait). PR2 and PR3 chain on `feature/ai-assistant`; that branch merges to main once, after PR3, because Deepgram alone (PR2) would bill with zero user value.

### Suggested Work Units

| Unit | Goal | PR | Base branch |
|---|---|---|---|
| 1 | Record integrity: 409 guard, atomic prescription flip, `record_addenda`, migrations, openCall modality fix | PR1 | `main` |
| 2 | Deepgram STT: token route, silence gate, single-recognizer election, durable transcript | PR2 | `feature/ai-assistant` |
| 3 | AI draft: validator, provider wiring, workspace UI | PR3 | PR2's branch |

---

## PR #1 — Medical Record Lifecycle Integrity (base: `main`)

**Phase 1: Foundation (migrations)**
- [x] 1.1 `supabase/migrations/` + README disclosing baseline gap — DONE with a correction: git history shows `supabase/migrations/` existed (20+ files) and was deliberately deleted (commit `b188d75`) + gitignored "a petición". File `0001_record_addenda_and_prescription_idempotency.sql` is written and complete but **NOT committed** — reversing the gitignore policy is a team decision. See `supabase/README.md` and apply-progress for full disclosure.
- [x] 1.2 Migration: `record_addenda` table + BEFORE UPDATE/DELETE trigger (append-only, fires for service role) — written in 0001, not yet applied to any DB (no connection string)
- [x] 1.3 Migration: `medical_records.published_at` column — written in 0001
- [x] 1.4 Migration: `prescriptions.source_record_id` + partial unique index (`where source_record_id is not null`) — written in 0001

**Phase 2: Core logic**
- [x] 2.1 `src/lib/informes/patch-guard.ts` — pure `evaluatePatch()`: published+content→409, published+`is_published:false`→409, published+`is_published:true`→200 noop, draft+content→200, allowlist only
- [x] 2.2 `src/app/api/vet/informes/[id]/route.ts` — wire patch-guard; atomic flip `.update(...).eq('id',id).eq('is_published',false)`; on 0 rows return 200 no-op; on prescription insert 23505 treat as already-issued (42703 undefined_column falls back gracefully pre-migration)
- [x] 2.3 `src/app/api/vet/informes/[id]/addenda/route.ts` — new POST for corrections
- [x] 2.4 `ConsultationWorkspaceClient.tsx` — hoist `isVideo` above `handleStart` (line 460/472), guard `openCall`
- [x] 2.5 `PatientDetailPanel.tsx:264` — modality gate
- [x] 2.6 `VideoCallContext.tsx:117-146` — `openCall(..., opts?: {isVideo})`, skip token fetch for non-video

**Phase 3: Tests + CI**
- [x] 3.1 Test patch-guard: 409 on unpublish, 409 on published content edit, idempotent republish noop (9 tests, `patch-guard.test.ts`)
- [x] 3.2 Test atomic-flip prescription idempotency (concurrent publish → one Rx, one notification) (8 tests incl. concurrency simulation, `prescription-idempotency.test.ts`)
- [x] 3.3 Re-add `npm run test:run` to `.github/workflows/ci.yml`

**Commits**: (1) migrations+README, (2) patch-guard.ts+tests, (3) route.ts wiring+addenda endpoint, (4) openCall modality fix, (5) CI test step restore.

**PR title (ES)**: `fix: garantizar integridad de historiales clínicos y evitar prescripciones duplicadas`
**Body outline**: race condition (TOCTOU, no unpublish required) → atomic flip + partial unique index + 409 guard; `record_addenda` append-only; openCall modality bug; migrations folder started; tests included; rollback = revert independently, no data loss.

**Forecast**: ~200 lines, Low-Medium risk, single PR.

---

## PR #2 — Deepgram Streaming STT (base: `feature/ai-assistant`) 📍 — STATUS: IMPLEMENTED, branch pushed (`feat/deepgram-transcription`), NOT opened as a GitHub PR (awaiting user review)

**Task 0 — HUMAN-BLOCKED (blocks everything below)**
- [x] 0.1 Deepgram API key upgraded to **Member scope** — CONFIRMED WORKING (`/auth/grant` verified against the real account both in the pre-apply spike and in this batch's end-to-end WS verification). Unblocked.

**Phase 1: Config & auth**
- [x] 1.1 `src/lib/stt/deepgram-config.ts` — single config (model=nova-2, language=es, params, TTL, KeepAlive/backoff constants)
- [x] 1.2 `src/lib/stt/vet-keyterms.ts` — 40 terms
- [x] 1.3 `src/app/api/ai/transcription-token/route.ts` — authz mirrors `/api/video/token`; `/v1/auth/grant`. **DEVIATION**: no Redis grant cache (`dg:grant:{apptId}:{profileId}`) and no `INCR dg:mints:{date}` budget breaker — not in the user-authored SCOPE for this batch (cost/billing changes require explicit sign-off per autonomy rules); a fresh token is minted per engine `start()`/reconnect. Flagged as a follow-up, not done here.
- [ ] 1.4 `src/lib/consent/stt-consent.ts` — NOT done, not in this batch's SCOPE. Today's behavior (owner mic active whenever the call is open) is unchanged, so this is a no-regression gap, not a new risk — but it is a real gap for production enablement.

**Phase 2: Engine & cost gating**
- [x] 2.1 `src/lib/stt/silence-gate.ts` — pure: SENDING→IDLE requires 2000ms sub-threshold RMS AND `speech_final`/UtteranceEnd; pre-roll flush signalled via `didResumeFromSilence()`. 6 unit tests.
- [x] 2.2 `src/lib/stt/transcript-buffer.ts` — pure batching (≥10 entries or 5s), interims excluded, idempotent upsert payload. 7 unit tests.
- [x] 2.3 `src/lib/stt/deepgram-engine.ts` — WS subprotocol auth (`['bearer', jwt]`), KeepAlive 4s, reconnect backoff 500ms→30s×10, MAX_STT_SESSION_MS=90min (cycles the socket, does not hard-stop). **DEVIATION**: mic capture uses `ScriptProcessorNode` (deprecated but zero-asset, no `audioWorklet.addModule()` race) instead of AudioWorklet — same linear16/16kHz(actual runtime rate)/mono wire format design specified, capture mechanism only. Documented as reversible tech debt.
- [x] 2.4 `src/lib/stt/stt-lock.ts` — Web Locks API election (`stt:{appointmentId}:{role}`), works both cross-tab and same-tab. **DEVIATION**: no BroadcastChannel fallback — unsupported-Web-Locks browsers degrade to "always capture" per the user-authored SCOPE for this batch (very old browsers only; explicit accepted degradation, not silently dropped).
- [x] 2.5 `useSpeechRecognition.ts` — engine swap complete, contract preserved byte-for-byte (options, returns, `TranscriptEntry`, `transcripts:{appointmentId}` broadcast). Legacy Web Speech logic extracted intact into `src/lib/stt/web-speech-engine.ts` as the fallback engine.

**Phase 3: Single-recognizer wiring — ARCHITECTURE SIMPLIFIED, not skipped**
- [ ] 3.1 `ConsultationSttProvider` / refcount hook — NOT built. **Deliberate simplification**: the Web Locks election in 2.4 is per-mount (each `useSpeechRecognition` call attempts the lock), which already solves the same problem without a new global provider — any consumer can keep calling the hook directly.
- [x] 3.2 `VideoRoom.tsx:61` — untouched by design (see above): the lock election makes it safe for both mounts to call the hook unmodified, so no wiring change was needed or made here.
- [x] 3.3 `FloatingVideoOverlay.tsx:19` — untouched, same reasoning as 3.2. The pre-existing owner-activity-from-local-`open`-vs-`context.isOpen` bug noted in design was NOT touched — out of this batch's explicit SCOPE (only the engine swap + lock election were authorized to be transparent to consumers).

**Phase 4: Persistence**
- [x] 4.1 Migration: `consultation_transcript_entries` (PK = client `TranscriptEntry.id`), RLS enabled/no policies — `supabase/migrations/0002_consultation_transcript_entries.sql`, written on disk, **NOT committed** (same gitignore policy as 0001, see `supabase/README.md`), **NOT applied to any DB**. `consultation_sessions` (draft storage) is NOT created — out of PR2 SCOPE, belongs to PR3.
- [ ] 4.2 `GET /api/consultations/{appointmentId}` (seed entries+draft on reopen) — NOT done. Not in this batch's explicit SCOPE (SCOPE section 5 only specified the flush write path). Flagged as a follow-up: without it, a reloaded tab starts with an empty transcript view until new speech arrives, even though prior entries are durably stored.
- [x] 4.3 `src/app/api/consultations/[id]/transcript/route.ts` — `upsert on conflict(id) do nothing`, `navigator.sendBeacon` on `pagehide`, degrades gracefully (logs + keeps in-memory) if the table is missing (`42P01`).

**Phase 5: Tests**
- [x] 5.1 `silence-gate.test.ts` — 6 tests: never-IDLE-without-speech_final, sustained-silence+speech_final→IDLE, interim-during-silence-stays-SENDING, resume-resets-tracking, pre-roll-flush-edge-detection, speech_final-without-prior-silence.
- [ ] 5.2 `stt-lock.ts` election smoke test — NOT done (Web Locks API is not implementable in jsdom without a real browser lock manager; would need heavy mocking for low signal). Verified manually via code review only — flagged as a real test gap.
- [x] 5.3 (added, not originally scoped) `transcript-buffer.test.ts` — 7 tests: interim exclusion, batch-size flush, time-based flush, empty-batch no-op, flush() reset, idempotent payload, dedup.

**Commits** (4, work-unit style, neutral professional Spanish, on `feat/deepgram-transcription`):
1. `feat(stt): agregar configuracion de Deepgram, keyterms veterinarios y maquina de estados de silencio` — pure config/silence-gate/transcript-buffer + 13 tests
2. `feat(ai): agregar endpoint de token efimero para transcripcion con Deepgram` — transcription-token route
3. `feat(stt): reemplazar Web Speech por Deepgram con fallback y eleccion cross-tab` — engines + Web Locks + hook rewrite
4. `feat(consultations): agregar endpoint de flush durable para la transcripcion` — flush route + migration DDL (uncommitted)

**Real verification**: temp Node script (`--env-file=.env.local`, deleted after run, never committed) minted a token via the real `/v1/auth/grant`, opened a WS with `['bearer', jwt]` and the exact production query params, streamed ~10s of synthetic 440Hz linear16/16kHz/mono tone in 250ms chunks, received 11 `Results` + 3 `SpeechStarted` messages, sent 3× `KeepAlive`, closed cleanly (code 1005). Proves the auth path + streaming params work end to end. Transcript text was empty as expected (synthetic tone, not real speech) — this test proves connectivity/auth/protocol, not transcription accuracy or the silence-gate's real-mic behavior (that's covered by the pure unit tests). A real browser-mic run is not possible headless and was not claimed.

**PR title (ES)**: `feat: transcripción en vivo con Deepgram y control de costos por silencio`
**Body outline**: spike results (audio-billed not uptime, ~$0.0058/min, ~$0.35/consult worst case); cross-tab double-socket fix via Web Locks (no provider refactor needed); real WS verification output; explicit list of documented SCOPE deviations (Redis grant cache, consent gate, GET seed endpoint, ConsultationSttProvider, stt-lock test, AudioWorklet — all flagged above); dependency diagram main→feature/ai-assistant→**📍PR2**→PR3.

**Actual diff**: ~1132 insertions / 196 deletions across 13 files — well above the ~300-line forecast and the ~450-line "stop and report" threshold given for this batch. Flagged to the user per instructions rather than unilaterally re-splitting; the overage is concentrated in the Deepgram engine + tests (genuinely new surface area, not padding). See apply-progress for the full size breakdown and risk note.

---

## PR #3 — AI Report Draft (base: PR #2's branch `feat/deepgram-transcription`) 📍 — STATUS: IMPLEMENTED, branch pushed (`feat/ai-draft-report`), NOT opened as a GitHub PR (explicitly instructed not to)

**Phase 1: Contract & prompt**
- [x] 1.1 `src/lib/consultation-draft/contract.ts` — shared shape/enums (prompt + validator import same source); mirrors the `informes/new` form contract exactly
- [x] 1.2 `src/lib/consultation-draft/prompt.ts` — `buildDraftPrompt()` temp 0.2 (`DRAFT_TEMPERATURE`), 2500 tok (`DRAFT_MAX_TOKENS`), "no lo inventes" instruction; `buildRepairPrompt()` for the repair retry
- [x] 1.3 `src/lib/consultation-draft/schema.ts` (`parseDraft()`) — strip fences→JSON.parse→retry→normalize field-by-field (never spread), invalid enum→safe default (body systems→`N/E`, other enums→`''`), non-finite vitals→`''`, unknown fields dropped, missing narrative fields→`null`, warnings[]
- [x] 1.3b (added, not originally scoped) `src/lib/consultation-draft/mapper.ts` — pure `draftToInformesPayload()`, requires pet_id/visit_date/non-blank reason

**Phase 2: API & provider wiring**
- [x] 2.1 `src/lib/ai-provider.ts` — additive 6th param `options?: {jsonMode?: boolean}` (openai/openrouter `response_format`, gemini `generationConfig`)
- [x] 2.2 `src/app/api/consultations/[id]/draft/route.ts` — **route path differs from the original plan** (`/api/ai/consultation-draft` → `/api/consultations/[id]/draft`, matching the transcript route's URL family). Transcript read from `consultation_transcript_entries` DB table; **falls back to client-supplied `entries` in the request body if the table is missing/empty** — this is a deliberate, explicitly-instructed relaxation of the original design's "never from request body" security note, made necessary because PR2 never built the GET seed-on-reopen endpoint (see PR2 4.2), so the client's in-memory entries are the only recovery path when the DB has nothing yet. 1 repair retry; 502 `DRAFT_PARSE_FAILED` persists nothing. GET + PATCH also implemented (PATCH reuses `parseDraft()` for edits, not a separate validator).
- [x] 2.3 `consultation_drafts` table — **differs from the original plan** (`consultation_sessions` with `draft`/`draft_source`/`draft_model`/`draft_edited_at` columns → a dedicated `consultation_drafts` table: `appointment_id` PK/unique, `vet_id`, `status`, `draft` jsonb, `generated_at`, `updated_at`). This was the current batch's explicit instruction, superseding the original design section C. Migration `0003_consultation_drafts.sql` written on disk, **NOT committed** (same gitignore policy as 0001/0002), **NOT applied to any DB**.

**Phase 3: UI wiring**
- [x] 3.1 `ConsultationWorkspaceClient.tsx` — `WidgetInforme` fully rewritten, hardcoded fake text removed; real GET-on-mount/generate/edit wiring; debounce **2000ms** (differs from the original 1500ms plan — the current batch's SCOPE explicitly specified "~2s") + `pagehide`/unmount immediate flush (no blur-triggered flush implemented — debounce + pagehide covers the crash-recovery requirement)
- [ ] 3.2 Manual "Generar borrador" button DONE; **one auto-run on consult end NOT built** — not in this batch's explicit SCOPE, flagged as a follow-up (see apply-progress deviation #2)
- [x] 3.3 Fallback manual form + Retry on 502 — on generation failure the widget shows the error + a "Reintentar" button; no draft is created, so the vet's path is identical to today's hardcoded-widget-replaced-by-nothing state (no regression)

**Phase 4: Tests**
- [x] 4.1 `parseDraft()`: garbage→`ok:false` (never partial), invalid enum→safe default, hallucinated vitals→`''` — all covered, PLUS 15 additional cases (18 tests total in `schema.test.ts`): fence-stripping, noisy-prose recovery, empty/array-not-object inputs, unknown-field drop, missing-field→null, meds/vaccines cap+drop, invalid route/date rejection
- [x] 4.2 (added, not originally scoped) `mapper.test.ts` — 5 tests: full mapping, requires pet_id/visit_date/non-blank reason
- [x] 4.3 (added, not originally scoped) `prompt.test.ts` — 7 tests: transcript embedding, empty-transcript handling, no-inference instruction, temp/token constants, repair-prompt shape

**Commits** (4, work-unit style, neutral professional Spanish, on `feat/ai-draft-report`):
1. `feat(ai): agregar contrato, prompt y validador puros para el borrador de informe` — contract+prompt+validator+mapper + 30 tests
2. `feat(ai): agregar soporte opcional de jsonMode a callAIProvider` — ai-provider.ts additive param
3. `feat(consultations): agregar endpoint de borrador de informe generado por IA` — draft route (GET/POST/PATCH)
4. `feat(consultations): reemplazar el borrador de informe hardcodeado por IA real` — UI wiring

**PR title (ES)**: `feat: generación de borrador de informe clínico con IA a partir de la transcripción`
**Body outline**: validator-is-the-contract rationale (3 provider dialects); never-auto-publish invariant (created informe is `is_published:false`); no-regression on total AI failure; documented deviations (route path, table name/shape, transcript-fallback relaxation, no auto-run-on-end, no inline vaccine editing); dependency diagram main→feature/ai-assistant→PR2→**📍PR3**.

**Forecast**: ~350 lines, Medium-High risk, chained.
**Actual diff**: 1317 insertions / 33 deletions across 10 files vs `feat/deepgram-transcription` — well above forecast, same pattern as PR1 (~736 vs ~200) and PR2 (~1132 vs ~300). Flagged to the user, not unilaterally re-split — the overage is concentrated in the explicitly-requested pure-validator test suite ("non-negotiable" per SCOPE) and the full UI rewrite replacing 100% hardcoded content. See apply-progress for full detail.
**Verification**: `npx tsc --noEmit` PASS, `npm run lint` PASS, `npx vitest run` PASS (53/53 repo-wide), `npm run build` PASS. Live LLM round-trip NOT run (no DB connection string / no admin-configured provider key available) — compiles + unit-tested, not "ran", stated honestly.

---

## Cross-PR notes
- Tests are the ONLY safety net (`vitest run` currently finds none) — the 5 pure tests above (409 guard, prescription idempotency, silence-gate, parseDraft ×3 cases) are non-negotiable; CI test step must be restored in PR1.
- Every PR body must carry a dependency diagram with 📍 marking itself, per `chained-pr` skill.
- Task 0 in PR2 is a hard human blocker — do not start Phase 1+ of PR2 until confirmed done.
