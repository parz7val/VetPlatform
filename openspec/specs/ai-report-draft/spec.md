# AI Report Draft Specification

## Purpose
Generate a full editable clinical-report draft from the consultation transcript using the existing multi-provider `callAIProvider()` abstraction, persisted server-side, never auto-published. All requirements ship in **PR #3** (chained after PR #2, same feature branch).

## Requirements

### Requirement: Transcript-to-Draft Generation via Existing AI Provider
The system MUST generate a clinical-report draft from the consultation transcript by calling `src/lib/ai-provider.ts`'s `callAIProvider()` (the same DB-key-prefix-sniffing abstraction used by `/api/vet/ai-chat`). The system MUST NOT use `@anthropic-ai/sdk` directly. The transcript fed into the prompt MUST use the persisted `speaker` role of each entry AS OF generation time — including any presencial invert correction applied before generation was triggered.

#### Scenario: Draft generated from transcript
- GIVEN a consultation with an accumulated transcript
- WHEN the vet requests draft generation
- THEN the system MUST call `callAIProvider()` with the transcript as input
- AND MUST return a structured draft covering the fields consumed by `POST /api/vet/informes` contract

#### Scenario: Draft reflects corrected presencial labels
- GIVEN a presencial consultation where the vet inverted the speaker mapping before requesting draft generation
- WHEN the draft is generated
- THEN the prompt's "Veterinario:"/"Tutor:" attribution MUST use the corrected (post-invert) roles, not the original diarization output
- AND anamnesis content spoken by the tutor MUST be attributed to "Tutor:" in the prompt

### Requirement: Full-Field Pre-fill Including Clinical Fields
The draft MUST pre-fill every editable field of the clinical report form — including `reason`, `diagnosis`, `prognosis`, `treatment`, `notes`, physical exam fields, and `medications` (name, dose, route, frequency, duration) — as plain editable text. The system MUST NOT require per-field confirmation before the vet can see or edit any field.

#### Scenario: Diagnosis and medications are pre-filled
- GIVEN a generated draft
- WHEN the vet opens the informe form
- THEN the `diagnosis`, `treatment`, and each `medications[]` entry MUST already contain AI-generated text
- AND every field MUST remain directly editable without an extra unlock/confirm step per field

### Requirement: Draft Persists Server-Side Across Sessions
Every draft change (AI-generated or vet-edited) MUST be persisted server-side, surviving a power cut, disconnect, or closed tab.

#### Scenario: Draft survives disconnect
- GIVEN a vet has edited the AI draft mid-consultation
- WHEN the browser disconnects or the tab is closed before publishing
- THEN reopening the consultation MUST restore the transcript AND the latest edited draft state from server-side storage

### Requirement: Draft Is Never Auto-Published
The system MUST NOT set `is_published: true` as part of draft generation or draft editing. Publishing MUST remain a separate, explicit vet action.

#### Scenario: Generating a draft does not publish it
- GIVEN a vet triggers AI draft generation
- WHEN the draft is created and persisted
- THEN the resulting `medical_records` row's `is_published` MUST be `false`
- AND no `prescriptions` row or owner notification MUST be created as a side effect of generation
