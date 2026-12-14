# Consultation Transcription Specification

## Purpose
Replace the browser Web Speech API with Deepgram streaming STT for both vet and owner, while preserving the existing decoupled per-client capture and `TranscriptEntry` broadcast contract. Requirements are split across **PR #1** (independent gating fix) and **PR #2** (Deepgram integration, chained on `feature/ai-assistant`).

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
The system MUST keep each client transcribing only its own microphone and broadcasting `TranscriptEntry {id, timestamp, speaker: 'vet'|'owner', text, interim?}` over the existing Supabase Realtime channel `transcripts:${appointmentId}`. The system MUST NOT read from the video call's `MediaStream`.

#### Scenario: Vet and owner streams stay independent
- GIVEN a live consultation with both vet and owner connected
- WHEN each participant speaks
- THEN each client's own Deepgram session MUST transcribe only that client's own microphone audio
- AND both clients MUST receive both speakers' `TranscriptEntry` broadcasts via the Realtime channel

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
