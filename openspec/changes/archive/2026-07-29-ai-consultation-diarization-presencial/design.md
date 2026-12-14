# Design: AI Consultation Diarization — Presencial (Slice 2)

## Sourcing honesty
Context7 MCP was NOT in this executor's toolset (no network). Every Deepgram-specific
claim is tagged **[VERIFY]** and gated behind a small spike (extends slice-1's spike) BEFORE
implementation. All Deepgram params stay funnelled through the ONE config module
(`deepgram-config.ts`), so a wrong param is a one-line fix, not a redesign.

## Technical Approach
Presencial = ONE browser, ONE room mic, ONE Deepgram socket with `diarize=true`. The engine
already exists and ships role-labelled entries (video slice 1). This slice adds a **diarize
mode** to the SAME engine, active ONLY when `modality==='presencial'`. Raw per-word speaker
indices are collapsed into per-speaker segments and mapped to the frozen `'vet'|'owner'`
contract by a **pure `speaker-mapper.ts`** (same pure-state-machine convention as
`silence-gate.ts`). Video mode passes `diarize:false` and stays **byte-identical** — nil risk.
The whole downstream (`TranscriptEntry.speaker`, broadcast, buffer, flush route, UI) is
UNCHANGED because mapping happens at the single point where raw indices exist: inside the engine.

## Architecture Decisions

### A. Deepgram streaming diarization [VERIFY — spike before build]
| Question | Design assumption (VERIFY) |
|---|---|
| Where labels arrive | per-word `speaker:int` in `channel.alternatives[0].words[]`; 0-indexed, order of appearance |
| Interims | carry provisional per-word speaker; unstable — treat as throwaway (never persisted) |
| One final, two speakers | YES — a single `is_final` can interleave speakers → MUST split by contiguous run |
| Extra param needed | `diarize=true` only; `utterances` is batch-only, NOT needed for streaming |
| Latency / chunking | no chunking change; first-word latency effectively unaffected |
| Billing | diarize included in base `~$0.0058/min`, no surcharge (spike measured base) |
| Index stability on reconnect | indices RESET on every new socket (renewal ~58min, cap 90min, drop) — no cross-session memory |

### B. Where the mapping lives — Choice: engine emits already-mapped `'vet'|'owner'`
**Rejected**: hook maps raw indices → leaks diarization into the shared video/presencial path and
forces the hook to understand indices. **Rationale**: mapping at the single raw-index site keeps
the `'vet'|'owner'` contract and ALL downstream untouched. The mapper is a PURE module; the engine
holds its state var (`mapperState`) exactly like it holds `gateState`, and exposes
`invertSpeakers()` on `EngineHandle` for live correction.

### C. Entry segmentation — Choice: split finals into per-speaker runs
New pure `segment-splitter.ts#splitFinalBySpeaker(words) → Segment[]` (one per contiguous
same-speaker run: `{speakerIndex, text, startMs, endMs}`). Engine emits ONE `TranscriptEntry`
per run, each with its own `crypto.randomUUID()` (id generation stays impure, in engine).
**Interims**: keep the existing single-interim-entry model; label the whole interim by the
DOMINANT speaker index of that interim resolved through current mapper (no state mutation on
interims — only finals count toward dominance). A final replaces it ms later, so any transient
mislabel is cosmetic.

### D. Invert + the persistence trap — Choice: dedicated relabel endpoint (global swap)
The flush route upserts `onConflict:'id', ignoreDuplicates:true`, so re-flushing a row with a
changed speaker is **DROPPED** — a plain re-flush cannot fix persisted rows.
| Option | Verdict |
|---|---|
| (i) change upsert to update `speaker` | REJECTED — breaks the idempotence `ignoreDuplicates` protects for video dual-flush/retries |
| (ii) `PATCH .../transcript/relabel` server-side CASE swap | **CHOSEN** |
| (iii) store raw index | REJECTED — changes schema + the locked `'vet'|'owner'` contract |
Invert is semantically a GLOBAL swap of the two labels for the whole appointment, expressed
exactly by one atomic SQL:
`update ... set speaker = case speaker when 'vet' then 'owner' else 'vet' end where appointment_id=$1`.
Keeps the flush path idempotence intact. **Ordering on click**: (1) `invert(mapperState)` so future
finals are already correct, (2) force-flush pending buffer + await, (3) swap live hook `entries`
state synchronously (instant panel update), (4) call relabel endpoint. Sub-second in-flight race
is cosmetic and re-invertible — documented, not chased. **Presencial has NO second client**
(owner client exists only in videollamada), so there is no relabel broadcast concern. Draft already
generated with wrong labels → transcript (read from DB after swap) is source of truth; regenerating
after invert yields corrected anamnesis. **No auto-regenerate** — vet clicks Regenerar.

### E. Heuristic (pure, in speaker-mapper.ts)
- **Dominant = max cumulative FINAL speech duration**; fallback = word count when durations absent.
- **Initial**: first observed index → provisional `'vet'`, second → `'owner'` (vet usually opens).
- **Establishment + hysteresis**: after ~20s accumulated audio (or clear duration margin) the
  mapping LOCKS. Once locked, ONLY the invert button changes it — **auto-remap mid-session is
  forbidden** (spec-level). Tie → keep current (first-seen=vet).
- **Third+ index**: any index that isn't the established vet index → `'owner'`. Never a third
  label, never a crash.
- **Reconnect (indices reset)**: re-run establishment against the NEW indices, but the invert
  boolean PERSISTS and applies on top. (Risk: a reconnect may transiently mislabel until re-lock;
  rare, re-invertible — documented.)

### F. UI (Spanish strings)
The ⇄ control lives in the **WidgetTranscript footer**, alongside "Limpiar transcripción" (both are
transcript actions). New props: `canInvertSpeakers: boolean`, `onInvertSpeakers: () => void`. Render
the button ONLY when `canInvertSpeakers` (presencial: `!isVideo`). Icon `ArrowLeftRight` (lucide),
label `Intercambiar Vet/Tutor`, tooltip `Corrige si la IA asignó Veterinaria y Tutor al revés`.
Click → hook swaps live `entries` synchronously → panel reflects instantly.

## File Changes
| File | Action | Description |
|---|---|---|
| `src/lib/stt/speaker-mapper.ts` | Create | Pure: establish/dominance/tie/third-fold/invert/reconnect |
| `src/lib/stt/segment-splitter.ts` | Create | Pure: split final `words[]` into per-speaker runs |
| `src/lib/stt/deepgram-config.ts` | Modify | `buildDeepgramQuery(rate, keyterms, {diarize})` → adds `diarize=true` |
| `src/lib/stt/deepgram-engine.ts` | Modify | diarize-mode branch in `handleMessage`; hold mapperState; `invertSpeakers()` |
| `src/lib/stt/engine-types.ts` | Modify | Add `diarize?` option; `invertSpeakers()` to `EngineHandle` |
| `src/lib/stt/web-speech-engine.ts` | Modify | Add no-op `invertSpeakers()` (satisfy interface) |
| `src/hooks/useSpeechRecognition.ts` | Modify | Pass `diarize` from modality; expose `invertSpeakers`; swap live state; relabel fetch |
| `src/app/api/consultations/[id]/transcript/relabel/route.ts` | Create | `PATCH` atomic vet↔owner swap; reuse `authorizeParticipant` |
| `src/app/vet/consultation/[id]/ConsultationWorkspaceClient.tsx` | Modify | Pass `diarize=!isVideo`; wire invert; new WidgetTranscript props/button |

## Interfaces
```ts
// speaker-mapper.ts (pure)
interface MapperState { locked: boolean; inverted: boolean; vetIndex: number | null;
  tallyMs: Record<number, number>; tallyWords: Record<number, number>; elapsedMs: number }
function createMapperState(): MapperState
function observeSegment(s: MapperState, seg: { speakerIndex: number; durationMs: number; words: number }): MapperState
function resolveRole(s: MapperState, speakerIndex: number): 'vet' | 'owner'
function invert(s: MapperState): MapperState
function resetForReconnect(s: MapperState): MapperState   // clears tallies+lock, KEEPS `inverted`

// segment-splitter.ts (pure)
interface DgWord { word: string; speaker: number; start: number; end: number }
interface Segment { speakerIndex: number; text: string; startMs: number; endMs: number; wordCount: number }
function splitFinalBySpeaker(words: DgWord[]): Segment[]
```

## Testing Strategy (pure unit — no WS/mic/DOM)
| Module | Tests |
|---|---|
| speaker-mapper | establishment; dominance by duration; word-count fallback; tie→first-seen; third-index folds to owner; invert swaps both roles; reconnect re-establishes but preserves `inverted`; no auto-remap after lock |
| segment-splitter | multi-speaker final → N runs; single-speaker → 1; empty → []; contiguous same-speaker merges |
| deepgram-config | `diarize=true` present iff flag set; absent by default (video byte-identical) |
CI: re-add `npm run test:run` step if still absent (slice-1 requirement carries over).

## Migration / Rollout
No schema change (relabel reuses `consultation_transcript_entries`). No migration required. Feature
is gated by modality — presencial only. Video path unchanged.

## Open Questions
- [ ] [VERIFY] Deepgram streaming per-word `speaker` shape, interim stability, one-final-two-speakers behaviour (spike, ~1h).
- [ ] Establishment window (20s) and dominance margin — tune against real presencial audio.
- [ ] Reconnect re-establishment mislabel window — accept as re-invertible, or add speaker-embedding continuity later (out of scope).

## Size
Production diff ~250–300 lines (fits under the 400 review budget); with pure tests ~+200. ONE PR;
flag to sdd-tasks: tests may push the total near/over 400 → may warrant `size:exception`.
