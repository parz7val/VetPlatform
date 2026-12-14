# Consultation Transcription Specification

## Purpose
Replace the browser Web Speech API with Deepgram streaming STT for both vet and owner, while preserving the existing decoupled per-client capture and `TranscriptEntry` broadcast contract. Requirements are split across **PR #1** (independent gating fix) and **PR #2** (Deepgram integration, chained on `feature/ai-assistant`). Future enhancements cover presencial-mode diarization.

## Requirements

### Requirement: Presencial Appointments Do Not Fetch Video Tokens (PR #1)
The system MUST NOT call `/api/video/token` (or mint any video/transcription credential) when an appointment's modality is `presencial`.

#### Scenario: Video token skipped for presencial
- GIVEN an appointment with `modality: 'presencial'`
- WHEN the vet or owner opens the consultation workspace and triggers `openCall`
- THEN NO request to `/api/video/token` MUST be made

#### Scenario: Video token still fetched for videollamada
- GIVEN an appointment with `modality: 'videollamada'`
- WHEN `openCall` is triggered
- THEN the existing `/api/video/token` request flow MUST proceed unchanged

### Requirement: Appointment-Scoped Ephemeral Deepgram Token (PR #2)
The system MUST expose `POST /api/ai/transcription-token` that verifies the caller is the vet assigned to, or the owner of, the specific appointment, then mints a short-TTL Deepgram JWT via Deepgram `/auth/grant`. The permanent Deepgram API key MUST NEVER be sent to the browser.

#### Scenario: Authorized participant receives a token
- GIVEN a logged-in vet who is assigned to appointment X
- WHEN they call `POST /api/ai/transcription-token` with `appointmentId: X`
- THEN the response MUST contain a short-TTL Deepgram JWT
- AND the response MUST NOT contain the permanent Deepgram API key

#### Scenario: Unrelated user is rejected
- GIVEN a user who is neither the vet nor the owner of appointment X
- WHEN they call `POST /api/ai/transcription-token` with `appointmentId: X`
- THEN the response status MUST be 403 and no token MUST be issued

### Requirement: Preserve Decoupled Capture and Broadcast Contract (PR #2)
The system MUST keep each client transcribing only its own microphone and broadcasting `TranscriptEntry {id, timestamp, speaker: 'vet'|'owner', text, interim?}` over the existing Supabase Realtime channel `transcripts:${appointmentId}`. The system MUST NOT read from the video call's `MediaStream`. In presencial mode, speaker separation within the single client's own stream MUST be resolved via diarization + the mapping heuristic, not by adding a second stream or reading another participant's device.

#### Scenario: Vet and owner streams stay independent
- GIVEN a live consultation with both vet and owner connected
- WHEN each participant speaks
- THEN each client's own Deepgram session MUST transcribe only that client's own microphone audio
- AND both clients MUST receive both speakers' `TranscriptEntry` broadcasts via the Realtime channel

#### Scenario: Presencial single stream resolves both roles
- GIVEN a presencial consultation with one client and `diarize: true`
- WHEN both the vet and the tutor speak into the shared microphone
- THEN the single client's Deepgram session MUST produce entries for both `'vet'` and `'owner'` roles from diarization output
- AND the system MUST NOT open a second stream to achieve this

### Requirement: Single Active Recognizer Per Participant (PR #2)
The system MUST ensure at most one Deepgram streaming session is open per participant per appointment at any time, even when multiple UI mount points (`VideoRoom.tsx`, `FloatingVideoOverlay.tsx`) could independently instantiate transcription.

#### Scenario: Two mount points, one socket
- GIVEN both `VideoRoom` and `FloatingVideoOverlay` are mounted for the same owner session
- WHEN transcription is enabled
- THEN exactly ONE Deepgram WebSocket MUST be opened for that participant
- AND `TranscriptEntry` ids broadcast for that participant MUST NOT be duplicated

### Requirement: Cost-Gated Audio Streaming (PR #2)
The system MUST use Deepgram-native `endpointing`/`vad_events` for turn-taking and MUST NOT filter audio frames with a third-party VAD before sending. During sustained confirmed silence, the system MUST stop sending audio frames and send `KeepAlive` instead, resuming audio transmission on renewed speech activity.

#### Scenario: Silence stops billed audio, not the socket
- GIVEN an open Deepgram session with no speech detected for the configured silence threshold
- WHEN silence continues
- THEN the client MUST stop sending audio frames and send `KeepAlive` messages
- AND the WebSocket connection MUST remain open

#### Scenario: Speech resumes transmission
- GIVEN a session currently sending `KeepAlive` due to silence
- WHEN speech activity resumes
- THEN the client MUST resume sending audio frames immediately (no mid-utterance clipping)

### Requirement: Durable Transcript Persistence (PR #2)
The system MUST persist the accumulated transcript server-side as entries arrive, so the transcript survives a browser crash or closed tab.

#### Scenario: Transcript survives tab crash
- GIVEN a consultation in progress with transcript entries already broadcast
- WHEN the vet's browser tab crashes or is closed
- THEN reopening the consultation workspace MUST show the full transcript accumulated so far, read from server-side storage

## Future Requirements (Presencial Diarization — not in current slice)

### Requirement: Modality-Conditional Diarization Parameter
The system MUST request Deepgram diarization (`diarize: true`) only when the appointment's `modality` is `presencial`. For `videollamada`, the Deepgram stream parameters MUST remain identical to the shipped slice-1 configuration (`diarize` omitted/false).

#### Scenario: Presencial requests diarization
- GIVEN an appointment with `modality: 'presencial'`
- WHEN the client opens its Deepgram streaming connection
- THEN the connection params MUST include `diarize: true`

#### Scenario: Video mode unchanged
- GIVEN an appointment with `modality: 'videollamada'`
- WHEN either client opens its Deepgram streaming connection
- THEN the connection params MUST be byte-identical to the pre-diarization shipped configuration

### Requirement: Speaker-Index to Role Mapping Heuristic
The system MUST derive a deterministic, pure mapping from Deepgram diarization `speaker` indices to the two UI roles (`'vet'`, `'owner'`) in presencial mode: the speaker with the greatest cumulative spoken duration/word count so far, and who typically speaks first, maps to `'vet'`; the other mapped index maps to `'owner'` (UI label "Tutor"). The function MUST be pure (same inputs -> same output) and unit-testable without network or DOM access.

#### Scenario: Only one speaker observed so far
- GIVEN no finalized utterance has yet been attributed to a second speaker index
- WHEN the first speaker index (`0`) produces an entry
- THEN that index MUST resolve to `'vet'` as the default until a second distinct index appears

#### Scenario: Second speaker appears
- GIVEN speaker index `0` is already mapped to `'vet'`
- WHEN a new distinct speaker index is first observed
- THEN it MUST resolve to `'owner'`

#### Scenario: Third speaker index appears
- GIVEN two speaker indices are already mapped to `'vet'` and `'owner'`
- WHEN Deepgram emits a third distinct speaker index (e.g. nurse or child in the room)
- THEN the system MUST NOT crash and MUST NOT introduce a third UI role
- AND the new index MUST resolve to one of the two existing roles (mechanism left to design)

#### Scenario: Interim entry before mapping is settled
- GIVEN an interim (non-final) Deepgram result arrives with a speaker index
- WHEN no final entry has resolved that index yet
- THEN the interim entry MUST still resolve to a valid role (`'vet'` or `'owner'`) using the current best-known mapping state, never `undefined`

### Requirement: Speaker Mapping Invert Control
The workspace MUST provide a swap/invert control, visible only in presencial mode, that flips the current `'vet'` <-> `'owner'` role mapping with one click.

#### Scenario: Invert applies to future entries
- GIVEN a presencial consultation with an established (possibly wrong) mapping
- WHEN the vet activates the invert control
- THEN all subsequently resolved speaker indices MUST use the flipped mapping

#### Scenario: Invert relabels already-displayed entries
- GIVEN transcript entries already rendered in the workspace under the pre-invert mapping
- WHEN the vet activates the invert control
- THEN every already-displayed entry in the current session MUST be relabeled in the UI to reflect the corrected role, without a page reload

### Requirement: Relabeled Entry Persistence Consistency
Persisted transcript entries (`consultation_transcript_entries`) MUST end consistent with the roles the vet last saw in the UI after an invert correction, for any consumer that reads persisted entries (recovery, draft generation, a reconnecting client).

#### Scenario: Reopening after invert shows corrected labels
- GIVEN the vet inverted the mapping mid-consultation and entries were persisted before the invert
- WHEN the consultation workspace is reopened (recovery read of persisted entries)
- THEN entries MUST display the corrected role, not the original pre-invert role

#### Scenario: Re-upsert with changed speaker is not silently dropped
- GIVEN a persisted entry whose speaker role changed due to an invert
- WHEN the system attempts to reconcile the persisted row with the corrected role
- THEN the persisted row's `speaker` value MUST end equal to the corrected role (the existing `ignoreDuplicates: true` upsert alone MUST NOT be the only write path for this case)

### Requirement: Relabeled Entries Broadcast Compatibility
Diarized and relabeled `TranscriptEntry` broadcasts over the existing Realtime channel `transcripts:${appointmentId}` MUST use the unchanged `{id, timestamp, speaker: 'vet'|'owner', text, interim?}` contract, so videollamada clients require zero changes to consume the channel.

#### Scenario: Video client unaffected by presencial diarization broadcasts
- GIVEN the `TranscriptEntry` wire contract is unchanged
- WHEN a presencial consultation broadcasts diarized/relabeled entries
- THEN a videollamada client subscribed to a different appointment's channel requires no code change to keep working

### Requirement: Presencial Diarization Uses a Single Deepgram Stream
The system MUST use exactly ONE Deepgram WebSocket connection per presencial appointment to obtain diarized speaker separation. The system MUST NOT open a second stream to achieve multi-speaker attribution in presencial mode.

#### Scenario: One socket, two speakers
- GIVEN a presencial consultation with `diarize: true`
- WHEN both the vet and the tutor speak into the shared room mic
- THEN exactly one Deepgram WebSocket MUST be open for that appointment throughout

### Requirement: Modality-Conditional Diarization Parameter
The system MUST request Deepgram diarization (`diarize: true`) only when the appointment's `modality` is `presencial`. For `videollamada`, the Deepgram stream parameters MUST remain identical to the shipped slice-1 configuration (`diarize` omitted/false).

#### Scenario: Presencial requests diarization
- GIVEN an appointment with `modality: 'presencial'`
- WHEN the client opens its Deepgram streaming connection
- THEN the connection params MUST include `diarize: true`

#### Scenario: Video mode unchanged
- GIVEN an appointment with `modality: 'videollamada'`
- WHEN either client opens its Deepgram streaming connection
- THEN the connection params MUST be byte-identical to the pre-diarization shipped configuration

### Requirement: Speaker-Index to Role Mapping Heuristic
The system MUST derive a deterministic, pure mapping from Deepgram diarization `speaker` indices to the two UI roles (`'vet'`, `'owner'`) in presencial mode: the speaker with the greatest cumulative spoken duration/word count so far, and who typically speaks first, maps to `'vet'`; the other mapped index maps to `'owner'` (UI label "Tutor"). The function MUST be pure (same inputs -> same output) and unit-testable without network or DOM access.

#### Scenario: Only one speaker observed so far
- GIVEN no finalized utterance has yet been attributed to a second speaker index
- WHEN the first speaker index (`0`) produces an entry
- THEN that index MUST resolve to `'vet'` as the default until a second distinct index appears

#### Scenario: Second speaker appears
- GIVEN speaker index `0` is already mapped to `'vet'`
- WHEN a new distinct speaker index is first observed
- THEN it MUST resolve to `'owner'`

#### Scenario: Third speaker index appears
- GIVEN two speaker indices are already mapped to `'vet'` and `'owner'`
- WHEN Deepgram emits a third distinct speaker index (e.g. nurse or child in the room)
- THEN the system MUST NOT crash and MUST NOT introduce a third UI role
- AND the new index MUST resolve to one of the two existing roles (mechanism left to design)

#### Scenario: Interim entry before mapping is settled
- GIVEN an interim (non-final) Deepgram result arrives with a speaker index
- WHEN no final entry has resolved that index yet
- THEN the interim entry MUST still resolve to a valid role (`'vet'` or `'owner'`) using the current best-known mapping state, never `undefined`

### Requirement: Speaker Mapping Invert Control
The workspace MUST provide a swap/invert control, visible only in presencial mode, that flips the current `'vet'` <-> `'owner'` role mapping with one click.

#### Scenario: Invert applies to future entries
- GIVEN a presencial consultation with an established (possibly wrong) mapping
- WHEN the vet activates the invert control
- THEN all subsequently resolved speaker indices MUST use the flipped mapping

#### Scenario: Invert relabels already-displayed entries
- GIVEN transcript entries already rendered in the workspace under the pre-invert mapping
- WHEN the vet activates the invert control
- THEN every already-displayed entry in the current session MUST be relabeled in the UI to reflect the corrected role, without a page reload

### Requirement: Relabeled Entry Persistence Consistency
Persisted transcript entries (`consultation_transcript_entries`) MUST end consistent with the roles the vet last saw in the UI after an invert correction, for any consumer that reads persisted entries (recovery, draft generation, a reconnecting client).

#### Scenario: Reopening after invert shows corrected labels
- GIVEN the vet inverted the mapping mid-consultation and entries were persisted before the invert
- WHEN the consultation workspace is reopened (recovery read of persisted entries)
- THEN entries MUST display the corrected role, not the original pre-invert role

#### Scenario: Re-upsert with changed speaker is not silently dropped
- GIVEN a persisted entry whose speaker role changed due to an invert
- WHEN the system attempts to reconcile the persisted row with the corrected role
- THEN the persisted row's `speaker` value MUST end equal to the corrected role (the existing `ignoreDuplicates: true` upsert alone MUST NOT be the only write path for this case)

### Requirement: Relabeled Entries Broadcast Compatibility
Diarized and relabeled `TranscriptEntry` broadcasts over the existing Realtime channel `transcripts:${appointmentId}` MUST use the unchanged `{id, timestamp, speaker: 'vet'|'owner', text, interim?}` contract, so videollamada clients require zero changes to consume the channel.

#### Scenario: Video client unaffected by presencial diarization broadcasts
- GIVEN the `TranscriptEntry` wire contract is unchanged
- WHEN a presencial consultation broadcasts diarized/relabeled entries
- THEN a videollamada client subscribed to a different appointment's channel requires no code change to keep working

### Requirement: Presencial Diarization Uses a Single Deepgram Stream
The system MUST use exactly ONE Deepgram WebSocket connection per presencial appointment to obtain diarized speaker separation. The system MUST NOT open a second stream to achieve multi-speaker attribution in presencial mode.

#### Scenario: One socket, two speakers
- GIVEN a presencial consultation with `diarize: true`
- WHEN both the vet and the tutor speak into the shared room mic
- THEN exactly one Deepgram WebSocket MUST be open for that appointment throughout

## MODIFIED Requirements

### Requirement: Preserve Decoupled Capture and Broadcast Contract (PR #2)
The system MUST keep each client transcribing only its own microphone and broadcasting `TranscriptEntry {id, timestamp, speaker: 'vet'|'owner', text, interim?}` over the existing Supabase Realtime channel `transcripts:${appointmentId}`. The system MUST NOT read from the video call's `MediaStream`. In presencial mode, speaker separation within the single client's own stream MUST be resolved via diarization + the mapping heuristic, not by adding a second stream or reading another participant's device.
(Previously: only described the two-client videollamada case; now also covers the single-client presencial-diarization case.)

#### Scenario: Vet and owner streams stay independent
- GIVEN a live consultation with both vet and owner connected
- WHEN each participant speaks
- THEN each client's own Deepgram session MUST transcribe only that client's own microphone audio
- AND both clients MUST receive both speakers' `TranscriptEntry` broadcasts via the Realtime channel

#### Scenario: Presencial single stream resolves both roles
- GIVEN a presencial consultation with one client and `diarize: true`
- WHEN both the vet and the tutor speak into the shared microphone
- THEN the single client's Deepgram session MUST produce entries for both `'vet'` and `'owner'` roles from diarization output
- AND the system MUST NOT open a second stream to achieve this

## Testability Notes (minimum unit tests, all pure)
1. Mapping heuristic: single-speaker default, second-speaker resolution, third-speaker fold, interim-before-final resolution.
2. Invert relabeling: future-entry mapping flips; already-displayed-entry relabel is a pure re-map over the entry list.
3. Modality-conditional params: presencial config includes `diarize: true`; videollamada config matches shipped slice-1 config exactly (snapshot/equality check).
