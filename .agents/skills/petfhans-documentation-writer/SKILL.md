---
name: petfhans-documentation-writer
description: >-
  Governs technical documentation standards for Petfhans Platform: zero decorative emojis
  in markdown headers, strict empirical verification against PostgreSQL database schema
  and vitest test suites before writing, sober engineering tone without subjective decimal
  ratings or AI self-referential markers, and factual synchronization. Use when writing,
  auditing, or updating markdown documentation in docs/ or root.
license: MIT
---

# Petfhans Platform Technical Documentation Standards

This skill establishes the engineering standards for creating, maintaining, and auditing technical documentation across Petfhans Platform (`docs/**/*.md`, `*.md`).

Documentation is considered source code for system knowledge. It must adhere to the same standards of determinism, accuracy, and sobriety as production TypeScript or SQL code.

---

## 1. Inviolable Invariants

### Invariant 1: Zero Decorative Emojis in Markdown Headers
- Headings (`#`, `##`, `###`, `####`, etc.) MUST contain only plain technical text, alphanumeric identifiers, and standard Markdown code syntax.
- **PROHIBITED:** Adding decorative emojis to headings (e.g., `## 🛡️ Seguridad`, `# 🐾 Arquitectura`, `### 🚀 Despliegue`, `#### 🔧 Procedimiento`).
- **CORRECT:** `## Seguridad y Control de Acceso`, `# Arquitectura del Sistema`, `### Plan de Despliegue`, `#### Procedimiento de prueba:`.
- **Note on Body Text:** Status indicators in comparison tables (e.g., `Conforme`, `No conforme`, `En desarrollo`) are preferred over emoji icons.

### Invariant 2: Code-First Empirical Verification
Never document assumptions or speculative states. Prior to asserting architectural facts:
1. **Database Schema & Migrations:** Verify actual table columns, triggers, constraints, and views in `supabase/migrations/` or local PostgreSQL (`psql`). Do not rely on outdated mental models.
2. **Test Suites & Coverage:** Execute the actual test suite (`npx vitest run`) to obtain exact test counts and passing status before stating metrics.
3. **API & Service Contracts:** Check the canonical types in `src/types/` and domain logic in `src/services/` to ensure documented function signatures and endpoints match reality.

### Invariant 3: Sober Technical Tone & Vocabulary
- **PROHIBITED (Subjective Metrics & Decimal Scores):** Generating arbitrary ratings such as `"Nivel de Madurez: 9.3/10 Senior Staff"`, `"Calidad de Código: 10/10"`, or speculative percentages not derived from static analysis tools.
- **PROHIBITED (Hyperbolic Prose):** Using self-congratulatory adjectives such as *"arquitectura suprema"*, *"blindaje perfecto"*, *"solución magistral"*, *"excelente estado"*, *"cero defectos absolutos"*.
- **REQUIRED (Objective Terminology):** Use standard software engineering vocabulary:
  - `Conforme a la especificación`
  - `No conforme / Deuda técnica identificada`
  - `Implementado y validado mediante [N] pruebas unitarias`
  - `En desarrollo (WIP)`
  - `Deprecado / En proceso de migración`

### Invariant 4: Institutional Neutrality & Identity Hygiene
Documentation belongs to the Petfhans Platform engineering repository:
- **PROHIBITED:** Self-referential AI labels, assistant signatures, or company names (e.g., `Auditor: Antigravity AI (Google DeepMind)`, `Como modelo de lenguaje`, `Generado por asistente`).
- **PROHIBITED:** Meta-references to agent harnesses, prompts, or LLM-specific operational mechanics in production system documentation.
- **REQUIRED:** Attribution must be neutral and institutional: `Equipo de Ingeniería Petfhans` or omitted.

### Invariant 5: Factual Synchronization (Anti-Temporal Drift)
- Do not retain labels like `"Propuesta: [Feature]"` for modules that have already been implemented, merged, and tested in the codebase (e.g. `src/services/owner/consent.service.ts`). Update the status to reflect the active implementation.
- When refactoring code or adding tests, immediately update affected documentation files (e.g., test totals in `plan_de_testing_y_cobertura_pendiente.md`, architectural views in `arquitectura_petfhans.md`).

---

## 2. Formatting & Markdown Guidelines

1. **Mermaid Diagrams:**
   - Always wrap node labels containing parentheses or special characters in double quotes: `A["Node (Description)"]`.
   - Use standard flowchart, sequence, or class diagrams supported by GitHub Flavored Markdown.
2. **File Paths & Links:**
   - Reference source files with exact repository paths (`src/services/...`, `supabase/migrations/...`).
3. **Table of Contents:**
   - If a document contains a `## Tabla de Contenidos`, ensure the anchor links strictly mirror the clean, emoji-free heading texts.

---

## 3. Pre-Commit Documentation Verification Script

When modifying documentation files, run this one-line verification to confirm zero emoji headers:

```bash
python3 -c "
import os, re
docs_dir = 'docs'
emoji = re.compile(r'[𐀀-􏿿☀-➿-]')
errors = []
for root, _, files in os.walk(docs_dir):
    for f in files:
        if f.endswith('.md') and not 'archive' in root:
            with open(os.path.join(root, f), 'r', encoding='utf-8') as fh:
                for idx, line in enumerate(fh, 1):
                    if line.strip().startswith('#') and emoji.search(line):
                        errors.append(f'{f}:{idx}: {line.strip()}')
if errors:
    print('Header emoji violations found:'); [print(e) for e in errors]; exit(1)
print('All markdown headers clean and conforming.')
"
```
