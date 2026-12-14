# Medical Record Lifecycle Specification

## Purpose
Guarantee `medical_records` publish/correction integrity: no duplicate prescriptions, no silent mutation of published clinical data, and a durable schema-change trail. All requirements ship in **PR #1** (standalone, merges straight to main).

## Requirements

### Requirement: Publish Is Terminal (409 Guard)
The system MUST reject any attempt to set `is_published` from `true` to `false` on a `medical_records` row.

#### Scenario: Unpublish rejected
- GIVEN a `medical_records` row with `is_published: true`
- WHEN `PATCH /api/vet/informes/[id]` is called with `{ is_published: false }`
- THEN the response status MUST be 409
- AND the row's `is_published` value MUST remain `true`

#### Scenario: First publish still succeeds
- GIVEN a `medical_records` row with `is_published: false`
- WHEN `PATCH /api/vet/informes/[id]` is called with `{ is_published: true }`
- THEN the response status MUST be 200
- AND the row's `is_published` value MUST become `true`

### Requirement: Idempotent Prescription Creation
The system MUST create at most one `prescriptions` row and send at most one owner notification per `medical_records` publish event, regardless of how many publish/unpublish cycles are attempted.

#### Scenario: Single publish creates one prescription
- GIVEN an unpublished record with medications
- WHEN it is published for the first time
- THEN exactly one `prescriptions` row MUST be created
- AND exactly one owner notification MUST be sent

#### Scenario: Repeated publish attempts do not duplicate
- GIVEN a record already published (with its `prescriptions` row created)
- WHEN a second `PATCH { is_published: true }` request is made (idempotent retry or race)
- THEN NO additional `prescriptions` row MUST be created
- AND NO additional owner notification MUST be sent

### Requirement: Append-Only Correction Addenda
The system MUST allow vets to append corrections to a published record via a new `record_addenda` table (author, timestamp, body) instead of mutating the published row.

#### Scenario: Addendum recorded without touching original
- GIVEN a published `medical_records` row
- WHEN the vet submits a correction via the addenda endpoint
- THEN a new `record_addenda` row MUST be created referencing the record, author, timestamp, and body
- AND the original `medical_records` row's clinical fields MUST remain unchanged

### Requirement: Draft Content-Edit Endpoint
The system MUST provide a PATCH path that allows editing the full clinical content of a `medical_records` row (reason, diagnosis, prognosis, treatment, notes, exam, medications, vaccines) while `is_published` is `false`.

#### Scenario: Draft fields editable before publish
- GIVEN a `medical_records` row with `is_published: false`
- WHEN a content PATCH is submitted with updated diagnosis/treatment/medication fields
- THEN the row MUST be updated with the new values
- AND `is_published` MUST remain `false`

#### Scenario: Published content is not editable via this endpoint
- GIVEN a `medical_records` row with `is_published: true`
- WHEN a content PATCH is submitted
- THEN the response status MUST be 409
- AND the row's clinical fields MUST remain unchanged (corrections go through addenda instead)

### Requirement: Versioned Schema Migrations
The system MUST track schema changes as files under `supabase/migrations/`, starting with the migration that creates `record_addenda`.

#### Scenario: record_addenda ships as a migration file
- GIVEN the repository has no `supabase/migrations/` directory
- WHEN the `record_addenda` table is introduced
- THEN a new SQL file MUST exist under `supabase/migrations/` defining the table (author, timestamp, body, foreign key to `medical_records`)

## Minimum Test Coverage (required by proposal's honest verification section)
- 409 guard on unpublish (`PATCH { is_published: false }` on a published record).
- Prescription/notification idempotency across repeated publish attempts.
