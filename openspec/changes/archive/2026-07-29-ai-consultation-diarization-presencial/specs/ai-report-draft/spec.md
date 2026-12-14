# Delta for AI Report Draft

## MODIFIED Requirements

### Requirement: Transcript-to-Draft Generation via Existing AI Provider
The system MUST generate a clinical-report draft from the consultation transcript by calling `src/lib/ai-provider.ts`'s `callAIProvider()` (the same DB-key-prefix-sniffing abstraction used by `/api/vet/ai-chat`). The system MUST NOT use `@anthropic-ai/sdk` directly. The transcript fed into the prompt MUST use the persisted `speaker` role of each entry AS OF generation time — including any presencial invert correction applied before generation was triggered.
(Previously: did not address presencial diarization or invert corrections, since only videollamada existed.)

#### Scenario: Draft generated from transcript
- GIVEN a consultation with an accumulated transcript
- WHEN the vet requests draft generation
- THEN the system MUST call `callAIProvider()` with the transcript as input
- AND MUST return a structured draft covering the fields consumed by `POST /api/vet/informes`

#### Scenario: Draft reflects corrected presencial labels
- GIVEN a presencial consultation where the vet inverted the speaker mapping before requesting draft generation
- WHEN the draft is generated
- THEN the prompt's "Veterinario:"/"Tutor:" attribution MUST use the corrected (post-invert) roles, not the original diarization output
- AND anamnesis content spoken by the tutor MUST be attributed to "Tutor:" in the prompt
