# Tasks: AI Consultation Diarization (Presencial) — Slice 2

Delivery: ONE PR, branch `feat/presencial-diarization` off `feature/ai-assistant` (base `feature/ai-assistant`).
Commits: neutral Spanish messages, English conventional prefixes, no AI attribution.
Reads: `sdd/ai-consultation-diarization-presencial/spec` (#322), `sdd/ai-consultation-diarization-presencial/design` (#323).

## Dependency graph

```
T1 deepgram-config diarize param   ┐
T2 segment-splitter (pure)         ├─► T4 engine wiring ─► T5 hook plumbing ─► T7 UI wiring ─► T8 verification
T3 speaker-mapper (pure)           ┘                         ▲
T6 relabel route + migration ───────────────────────────────┘
```

T1, T2, T3 have no dependencies on each other — parallelizable.
T6 has no dependency on T1/T2/T3/T4 — parallelizable with all of them.
T4 requires T1 + T2 + T3 done. T5 requires T4 + T6 done. T7 requires T5 done. T8 requires everything.

---

## T1 — Modality-conditional diarize param [PARALLEL with T2, T3, T6]

**Spec link**: consultation-transcription#1 (Modality-Conditional Diarization Parameter)
**Files**: `src/lib/stt/deepgram-config.ts` (MODIFY), `src/lib/stt/deepgram-config.test.ts` (CREATE)

- [x] Add `diarize?: boolean` param to `buildDeepgramQuery(sampleRate, extraKeyterms?, diarize?)`.
- [x] Only append the `diarize` key to `URLSearchParams` when `diarize === true` — default/omitted/false MUST produce a query string byte-identical to the current shipped output (no `diarize` key at all, not `diarize=false`). This is what keeps videollamada byte-identical per spec.
- [x] Test: `diarize: true` → query string contains `diarize=true`.
- [x] Test: no third arg / `diarize: false` → query string has no `diarize` key AND is byte-identical to a fixed snapshot of today's call shape (guards slice-1 regression).

**Commit**: `feat(stt): parametrizar diarize condicional por modalidad` — code + test together.

---

## T2 — segment-splitter.ts (pure) [PARALLEL with T1, T3, T6]

**Spec link**: consultation-transcription#6 (Single Deepgram Stream), design section C
**Files**: `src/lib/stt/segment-splitter.ts` (CREATE), `src/lib/stt/segment-splitter.test.ts` (CREATE)

- [x] `splitFinalBySpeaker(words: {word: string, speaker: number, start: number, end: number}[]) => Segment[]`, where `Segment = {speakerIndex: number, text: string, startMs: number, endMs: number, wordCount: number}`.
- [x] Split by contiguous same-speaker runs — one segment per run, in original word order.
- [x] `text` is the joined words of the run (space-separated); `startMs`/`endMs` from first/last word of the run; `wordCount` = run length.
- [x] Test: two speakers alternating in one final → N segments matching the alternation.
- [x] Test: single-speaker words → exactly 1 segment.
- [x] Test: empty `words` array → `[]`.
- [x] Test: consecutive same-speaker words merge into one segment (no spurious splits).

**Implementation note**: id generation is intentionally NOT inside `splitFinalBySpeaker` — it stays impure in the engine (`crypto.randomUUID()` per segment, T4), matching design section C ("id gen stays impure in engine"). `Segment` also carries `punctuated_word` preference over `word` when building `text` (not explicitly listed above, added per orchestrator's SCOPE instruction).

**Commit**: `feat(stt): agregar segment-splitter puro para diarización` — code + test together.

---

## T3 — speaker-mapper.ts (pure) [PARALLEL with T1, T2, T6]

**Spec link**: consultation-transcription#2 (Speaker-Index to Role Mapping Heuristic), #3 (Invert Control)
**Files**: `src/lib/stt/speaker-mapper.ts` (CREATE), `src/lib/stt/speaker-mapper.test.ts` (CREATE)

Follow the immutable-state convention of `silence-gate.ts` (functions return a new state, never mutate in place).

**Naming deviation (documented, not silent)**: the orchestrator's apply-time SCOPE explicitly requested a single reducer shape — `initialMapperState()`, `nextMapperState(state, event)`, `mapIndexToRole(state, idx)` — instead of design's five separate functions (`createMapperState`/`observeSegment`/`resolveRole`/`invert`/`resetForReconnect`). Implemented as ONE reducer with `MapperEvent = {type:'segment',...} | {type:'invert'} | {type:'reconnect'}`, preserving every semantic rule below (establishment lock, dominance, tie-break, fold, invert survives reconnect). This is a naming/shape change only — no behavior described below was altered. silence-gate.ts's own `nextState(state, event, ...)` reducer shape is precedent for this in the same file family.

- [x] `initialMapperState(): MapperState` — first-seen index provisionally maps to `'vet'` (via `mapIndexToRole` fallback when no tallies exist yet), second distinct index to `'owner'`.
- [x] `nextMapperState(state, {type:'segment', speakerIndex, durationMs, wordCount})` — accumulates cumulative FINAL speech duration and word count per speaker index. Only called for finals in the engine (never interims — no state mutation from interim segments).
- [x] `mapIndexToRole(state: MapperState, speakerIndex: number): 'vet' | 'owner'` — pure read, safe to call for both finals and interims without mutating.
- [x] Establishment lock: after ~20s (`ESTABLISHMENT_LOCK_MS`, injectable for tests) of accumulated final audio, the vet/owner assignment locks (`lockedVetIndex` frozen). Dominant index (max cumulative FINAL duration, word-count fallback on tie/insufficient duration signal) → `'vet'`; other → `'owner'`.
- [x] Tie-break: if duration and word-count are both tied, keep first-seen index as `'vet'`.
- [x] Third+ distinct speaker index: MUST NOT crash, MUST NOT create a third role — folds to `'owner'` unconditionally (only the first two first-seen indices are ever eligible for the vet slot, even if a 3rd index later accumulates more speech — this extra guard was needed beyond the literal "dominance" rule to keep the fold unconditional; see code comment on `computeDominantIndex`).
- [x] `nextMapperState(state, {type:'invert'})` — swaps the vet/owner assignment for all FUTURE `mapIndexToRole` calls. Preserves accumulated tallies (doesn't reset establishment).
- [x] `nextMapperState(state, {type:'reconnect'})` — clears per-index tallies and the establishment lock (indices reset to 0 on new socket per design), but KEEPS whatever `invert` flag was active.
- [x] Once locked, only the `invert` event may change resolution — no auto-remap mid-session from new dominance data after lock.
- [x] Test: establishment before ~20s uses provisional first/second-seen mapping.
- [x] Test: dominance by cumulative final duration picks `'vet'` correctly after lock.
- [x] Test: word-count fallback when duration signal is insufficient/tied.
- [x] Test: tie on both signals → first-seen wins as `'vet'`.
- [x] Test: third distinct index folds to `'owner'`, never crashes, never creates a third role.
- [x] Test: `invert` swaps both roles for future resolution.
- [x] Test: reconnect clears tallies/lock but preserves the inverted flag.
- [x] Test: no auto-remap after lock even when new segments would flip raw dominance.

**Commit**: `feat(stt): agregar speaker-mapper puro con heurística de dominancia` — code + test together.

---

## T4 — Engine wiring [depends on T1, T2, T3]

**Spec link**: consultation-transcription#1, #2, #3, #6
**Files**: `src/lib/stt/engine-types.ts` (MODIFY), `src/lib/stt/deepgram-engine.ts` (MODIFY), `src/lib/stt/web-speech-engine.ts` (MODIFY)

- [x] `engine-types.ts`: `diarize?: boolean` stays engine-specific (kept in `DeepgramEngineOptions`, not the shared contract). Added `invertSpeakers: () => void` to `EngineHandle` (required — both engines implement it).
- [x] `deepgram-engine.ts`: added `diarize?: boolean` (default `false`) to `DeepgramEngineOptions`. Passed into `buildDeepgramQuery(sampleRate, VET_KEYTERMS, diarize)` in `connectSocket()`.
- [x] Added `mapperState` local var, same pattern as `gateState` — `let mapperState: MapperState = initialMapperState()` (module scope inside `createDeepgramEngine`).
- [x] `handleMessage`, `Results` branch, when `diarize === true` and `alt.words` non-empty:
  - Final (`isFinal`): `splitFinalBySpeaker(words)`. For each segment: `mapperState = nextMapperState(mapperState, {type:'segment', speakerIndex, durationMs: seg.endMs-seg.startMs, wordCount: seg.wordCount})`, then `mapIndexToRole(mapperState, seg.speakerIndex)`, emit one `TranscriptEntry` per segment (own `crypto.randomUUID()`, `text: seg.text`, `interim: false`) via `callbacks.onEntry`.
  - Interim (not final): single-entry model (one interim id via `currentInterimId`), `speaker` resolved by the dominant word-speaker of the interim's own `alt.words` (majority count via `dominantWordSpeakerIndex`) through `mapIndexToRole(mapperState, idx)` — WITHOUT calling the `'segment'` event (interims never mutate mapper state).
  - When `diarize !== true` (or no words on the message), unchanged byte-identical behavior (`speaker: role` from `opts.role`, single entry per Results message).
- [x] `connectSocket()`: at the top of the post-open block, if `diarize && reconnecting` (this call is a reconnect, not the first connect), `mapperState = nextMapperState(mapperState, {type:'reconnect'})` runs BEFORE the existing `reconnecting = false` reset line.
- [x] Exposed `invertSpeakers: () => { mapperState = nextMapperState(mapperState, {type:'invert'}) }` on the returned `EngineHandle`.
- [x] `web-speech-engine.ts`: added a no-op `invertSpeakers` to satisfy the `EngineHandle` contract (Web Speech fallback can't diarize — documented low-risk degradation, everything stays labeled by the fixed `role`).

**Commit**: `feat(stt): cablear diarización en el motor Deepgram y exponer invertSpeakers` — no new pure-module tests here (impure engine, integration-level; covered indirectly by T2/T3 unit tests plus manual verification in T8).

---

## T5 — Relabel endpoint [depends on T3 only, but grouped for clarity; PARALLEL with T4]

**Spec link**: consultation-transcription#4 (Relabeled Entry Persistence Consistency)
**Files**: `supabase/migrations/0004_relabel_transcript_speakers_rpc.sql` (CREATE), `src/app/api/consultations/[id]/transcript/relabel/route.ts` (CREATE)

**Design note / adjustment**: design's Migration section says "no migration required," but the codebase's established convention for atomic multi-row updates (`src/app/actions/appointments.ts`) is a Postgres RPC function invoked via `admin.rpc(...)`, since supabase-js has no way to express a `CASE` expression or a raw multi-statement transaction from the client. A migration adding ONE SQL function (no table/schema change) is the consistent, atomic way to implement design's chosen CASE-swap mechanism. Flagging this as a deliberate implementation-level resolution of the "mechanism left to design" note, not a scope change.

- [x] Migration written at `supabase/migrations/0004_relabel_transcript_speakers_rpc.sql` (gitignored per repo policy, same as 0001-0003 — DDL not committed, apply instructions included in the file): `CREATE OR REPLACE FUNCTION relabel_transcript_speakers(p_appointment_id uuid) RETURNS void LANGUAGE sql AS $$ UPDATE consultation_transcript_entries SET speaker = CASE speaker WHEN 'vet' THEN 'owner' ELSE 'vet' END WHERE appointment_id = p_appointment_id $$;` — single atomic statement, no schema/table change, no SECURITY DEFINER (plain function, service-role already bypasses RLS).
- [x] Route: `PATCH /api/consultations/[id]/transcript/relabel`.
- [x] Auth: vet-of-appointment ONLY (narrower than the existing dual-participant `authorizeParticipant` in `transcript/route.ts`). `user` → `profile` → `appointment`, 401/403/404, requiring `appt.vet_id === profile.id` (403 `'Sin permisos para esta cita'`).
- [x] Calls `admin.rpc('relabel_transcript_speakers', { p_appointment_id: appointmentId })`.
- [x] Graceful degrade: `PGRST202` (missing RPC function — the actual PostgREST code, not `42883`) and `PGRST205` (missing table/relation, defensive) both return `{ ok: true, degraded: true }` (200), never 500 the vet's UI action for a not-yet-applied migration.
- [x] On success: `{ ok: true }` (200).
- [x] On real DB error: `{ error: 'No se pudo reetiquetar la transcripción' }` (500), same shape as the existing route's error branch.

**Commit**: `feat(api): agregar endpoint PATCH para reetiquetar transcripción` — migration + route together (route is meaningless without the function it calls).

---

## T6 — Hook plumbing [depends on T4, T5]

**Spec link**: consultation-transcription#3 (Invert Control), #4 (Persistence Consistency), #5 (Broadcast Compatibility)
**Files**: `src/hooks/useSpeechRecognition.ts` (MODIFY)

- [x] `UseSpeechRecognitionOptions` gains `diarize?: boolean` (default `false`), tracked via a ref (`diarizeRef`) like the existing `roleRef` pattern.
- [x] Passes `diarize: diarizeRef.current` into `createDeepgramEngine({ appointmentId, role: roleRef.current, diarize }, …)` — Web Speech fallback path ignores it (already no-op).
- [x] Added and returned `invertSpeakers: () => Promise<void>` following the exact click-ordering from design section D:
  1. `engineRef.current?.invertSpeakers()` — flips mapping for future finals.
  2. `await flushBuffer()` — force-flush any pending finals BEFORE the local swap.
  3. Swap `entries` state synchronously: map every entry's `speaker` `'vet' -> 'owner'` and `'owner' -> 'vet'` (both interim and final — instant panel correction, no reload).
  4. `fetch('/api/consultations/${appointmentId}/transcript/relabel', { method: 'PATCH' })` — fire-and-forget with a `.then`/`.catch` warning, non-blocking.
- [x] Documented (comment) the sub-second race window between steps 2/3 and step 4 landing server-side — matches design's documented, accepted, re-invertible risk.
- [x] Returns `invertSpeakers` alongside the existing `{ state, entries, pause, resume, clear }`.

**Commit**: `feat(hooks): propagar diarize e invertSpeakers en useSpeechRecognition` — code only (hook has no existing unit test harness in this repo; covered by the pure T3 tests + manual verification).

---

## T7 — UI wiring [depends on T6]

**Spec link**: consultation-transcription#3 (Invert Control, Spanish UI)
**Files**: `src/app/vet/consultation/[id]/ConsultationWorkspaceClient.tsx` (MODIFY)

- [x] Hoisted the `isVideo` computation from ~line 936 to right after `context = useVideoCall()` (~line 611), ABOVE the `useSpeechRecognition` call, so `diarize: !isVideo` can be passed into the hook. Removed the now-duplicate later declaration; kept the `AppointmentModality`/`AppointmentType` explanatory comment.
- [x] Passes `diarize: !isVideo` and destructures `invertSpeakers` from `useSpeechRecognition(...)`.
- [x] `WidgetTranscriptProps` gains `canInvertSpeakers: boolean` and `onInvertSpeakers: () => void`.
- [x] `widgetTranscriptProps` construction passes `canInvertSpeakers: !isVideo` and `onInvertSpeakers: invertSpeakers`.
- [x] `WidgetTranscript` footer: renders the ⇄ control only when `canInvertSpeakers` is true, next to the existing "Limpiar transcripción" button (same footer row, same visual language).
  - Icon: `ArrowLeftRight` from `lucide-react`, added to the existing top-of-file icon import list.
  - Label: `Intercambiar Vet/Tutor` (mobile: `Intercambiar`, matching the `isMobile ? 'Limpiar' : 'Limpiar transcripción'` pattern).
  - Tooltip (`title` attr): `Corrige si la IA asignó Veterinaria y Tutor al revés`.
  - `onClick={onInvertSpeakers}`.

**Commit**: `feat(consultation): agregar control de intercambio Vet/Tutor en transcripción presencial` — code only (component has no existing test harness in this repo).

---

## T8 — Final verification battery [depends on T1–T7]

**Files**: none (verification only)

- [x] `npx tsc --noEmit` — zero errors (ran clean, no output).
- [x] `npm run lint` — zero errors/warnings (ran clean, no output).
- [x] `npx vitest run` — 118/118 tests pass (98 pre-existing baseline + 5 deepgram-config + 5 segment-splitter + 10 speaker-mapper = 20 new).
- [x] `npm run build` (`next build`) — production build succeeds, exit code 0. Pre-existing "Dynamic server usage: ... used `cookies`" notices on unrelated owner/* routes are informational build-time logs, not failures, and predate this change.
- [x] Manual smoke check note in PR body: live diarization + billing surcharge verification is deferred to the first real presencial test against the Deepgram dashboard (per orchestrator's VERIFIED FACTS — not a spike blocker, just first-use observation). The diarized mic capture flow itself was NOT run headless in this session (no real Deepgram socket/mic in the sandbox) — only pure-module tests + tsc/lint/build were actually executed.

**Commit**: none — verification only, folded into the PR description, not a standalone commit.

---

## PR title + body outline (Spanish)

**Título**: `feat: diarización de IA para consultas presenciales`

**Body outline**:
- **Qué**: agrega diarización de Deepgram (`diarize=true`) exclusivamente para consultas presenciales, con un mapeo puro de índice de hablante a rol (`vet`/`tutor`), un control manual ⇄ para corregir asignaciones erróneas, y un endpoint de reetiquetado atómico para persistencia consistente.
- **Por qué**: en presencial hay un solo micrófono/socket — sin diarización, todo el audio se atribuye a un único rol fijo. La videollamada NO se toca (config byte-idéntica, `diarize` omitido).
- **Cómo**:
  - `segment-splitter.ts` divide un resultado final de Deepgram con dos hablantes intercalados en runs contiguos por hablante.
  - `speaker-mapper.ts` (puro) resuelve índice→rol por dominancia de duración de habla (fallback por cantidad de palabras), con lock de establecimiento (~20s), fold del tercer hablante a `'tutor'`, e inversión manual persistente entre reconexiones.
  - El motor Deepgram emite entradas ya mapeadas a `'vet'|'owner'` — el resto del pipeline (broadcast, buffer, flush, UI) queda sin cambios.
  - Nuevo endpoint `PATCH .../transcript/relabel` (RPC atómico `CASE speaker`) corrige las filas ya persistidas cuando se invierte, sin romper la idempotencia del flush existente.
  - Control ⇄ en el footer de la transcripción, visible solo en presencial.
- **Riesgo aceptado / `size:exception`**: PR test-heavy — código de producción ~250-300 líneas, tests puros ~200+ líneas pueden llevar el diff sobre 400 líneas. Justificación: los módulos nuevos son puros y su valor está en la cobertura exhaustiva de casos borde (dominancia, empates, fold del tercer hablante, reconexión); dividir tests de tests+código rompería la convención de work-unit commits del proyecto.
- **Verificación**: `tsc --noEmit`, `eslint`, `vitest run`, `next build` — todos en verde. Verificación de sobrecosto de facturación diferida al primer uso real (ver notas del diseño).
- **Fuera de alcance**: consentimiento GDPR, persistencia de huella de voz entre sesiones, más de 2 roles estables en la UI (ya cubierto: el tercer hablante se pliega a `'tutor'`).

---

## Review Workload Forecast

- **Estimated files touched**: 10 (2 new pure modules + 2 test files, 1 new migration, 1 new route, 3 modified engine/hook/config files, 1 modified UI file).
- **Estimated changed lines**: production ~250-300 (per design budget); pure-module tests ~200-250; total ~450-550.
- **400-line budget risk**: Medium-High (test-heavy, expected and pre-approved).
- **Chained PRs recommended**: No — orchestrator's DELIVERY instruction explicitly fixed this as ONE PR with a pre-approved `size:exception` (test-heavy justification), branch `feat/presencial-diarization` off `feature/ai-assistant`.
- **Decision needed before apply**: No — delivery strategy and exception already resolved by the orchestrator prompt; `sdd-apply` should proceed directly under `size:exception` without re-asking.
- **Task dependency bottleneck**: T4 (engine wiring) is the single sequential chokepoint — it must wait on all three parallel pure-module tasks (T1, T2, T3) before starting, and both T6 (hook) and T7 (UI) chain directly off it. T5 (relabel endpoint) is fully parallelizable with T1-T4 and should be started early to avoid becoming a late blocker for T6.
- **Ownership risk**: none — single-agent `sdd-apply` execution, no cross-team handoff.
