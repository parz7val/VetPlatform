---
trigger: always_on
description: Knowledge Graph Governance, Hygiene and Anti-Pollution Invariants for Petfhans Platform.
---

# Petfhans Knowledge Graph Governance & Anti-Pollution Invariants

This project utilizes both `codebase-memory-mcp` (AST/LSP knowledge graph) and `graphify` (`graphify-out/`).
Every agent operating within this repository must adhere to the following invariants to preserve graph integrity, query performance (<50ms), and agent reasoning accuracy.

---

## 1. Graph Discovery First (No Brute-Force Grep)
- **Primary discovery path:** ALWAYS prefer MCP graph tools (`search_graph`, `trace_path`, `get_code_snippet`, `query_graph`, `get_architecture`) over full-tree file scans (`grep`, `find`, recursive file reads).
- **Call-graph analysis:** Use `trace_path(function_name="...", direction="inbound"|"outbound")` to analyze call hierarchies and impacts before modifying code.
- **Targeted inspection:** Use `get_code_snippet(qualified_name="...")` to read exact symbols instead of reading whole multi-hundred line files.
- **Fallback boundaries:** Fall back to grep/glob ONLY for string literals, config keys, Dockerfiles, or error messages.

---

## 2. Anti-Pollution Invariants (Exclusions & Cleanliness)
- The knowledge graph must reflect ONLY active, deployable production domain code.
- The following tiers of assets are **STRICTLY PROHIBITED** from being indexed into the knowledge graph:
  1. **Decoupled & Legacy Stacks:** `services/jitsi-local/` (decoupled in favor of WebRTC / LiveKit / Coturn).
  2. **Native Mobile Shells:** `android/` and `ios/` (native Capacitor platform wrappers).
  3. **Pre-Baseline Migrations:** `migrations_archive_pre_baseline/` (historical SQL superseded by the baseline migration).
  4. **Pentest & DDoS Tooling:** `scripts/perf-ddos-tests.ts`, `scripts/pentest-*`.
  5. **Build Artifacts & Caches:** `.next/`, `out/`, `dist/`, `coverage/`, `.turbo/`, `graphify-out/`.
- `.cbmignore` and `.graphifyignore` MUST be kept synchronized with these exclusions. Any addition of temporary or third-party assets requires updating both ignore files.

---

## 3. Strict Boundary: No Unsolicited Application Refactoring
- When tasked with inspecting, auditing, querying, or repairing the knowledge graph or harness, agents **MUST NOT** unilaterally refactor, rewrite, or alter application source code (`src/app/**`, `src/components/**`, `src/hooks/**`, `src/services/**`).
- Identifying complex components or architectural hotspots during graph analysis must be recorded in reports or ADRs, NOT refactored without explicit user direction.

---

## 4. Architectural Decision Records (ADR) Synchronization
- Architectural invariants are stored in `.codebase-memory/adr.md`.
- When introducing structural changes (new domain services, outbox events, payment routing models), agents must append or update the corresponding ADR in `.codebase-memory/adr.md`.

---

## 5. Safe Graph Re-indexing Protocol
- Never execute full unconstrained graph indexing (`mode: "full"`) via MCP tool calls in a single step, as large repositories can hit socket/pipe timeouts.
- Use `mode: "moderate"` or incremental change detection (`detect_changes`), or execute synchronization via `scripts/sync-knowledge-graph.mjs`.
