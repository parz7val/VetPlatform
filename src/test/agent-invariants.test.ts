import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'

describe('Agent Harness Mechanical Invariants (Senior Staff Guardrails)', () => {
  const rootDir = path.resolve(__dirname, '../../')

  it('INVARIANT 1 (BFF Ratchet): No new client component ("use client") imports Supabase directly', () => {
    const srcDir = path.resolve(rootDir, 'src')
    const violations: string[] = []

    // Baseline de deuda técnica heredada permitida (AGENTS.md L8).
    // CERO excepciones: Ningún client component puede importar Supabase directamente.
    const LEGACY_BASELINE = new Set<string>([])

    function scanFiles(dir: string) {
      const entries = fs.readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (!['node_modules', '.next', '__tests__'].includes(entry.name)) {
            scanFiles(fullPath)
          }
        } else if (entry.isFile() && (entry.name.endsWith('.tsx') || entry.name.endsWith('.ts'))) {
          // Skip test files themselves
          if (entry.name.includes('.test.') || entry.name.includes('.spec.')) continue

          const content = fs.readFileSync(fullPath, 'utf8')
          const isClientComponent = content.includes("'use client'") || content.includes('"use client"')
          
          if (isClientComponent) {
            // Check for direct Supabase imports
            if (
              content.includes("from '@/lib/supabase") ||
              content.includes('from "@/lib/supabase') ||
              content.includes("from '@supabase/supabase-js'") ||
              content.includes('from "@supabase/supabase-js"')
            ) {
              if (!entry.name.includes('Provider') && !entry.name.includes('Context')) {
                const relPath = path.relative(rootDir, fullPath)
                if (!LEGACY_BASELINE.has(relPath)) {
                  violations.push(relPath)
                }
              }
            }
          }
        }
      }
    }

    scanFiles(srcDir)
    expect(violations, `New Client Components directly importing Supabase detected:\n${violations.join('\n')}`).toEqual([])
  })

  it('INVARIANT 2 (Database): Strangler Fig replication triggers implement recursion shields', () => {
    const migrationsDir = path.resolve(rootDir, 'supabase/migrations')
    const migrationFiles = fs.readdirSync(migrationsDir).filter(f => f.includes('phase') && f.endsWith('.sql'))

    expect(migrationFiles.length).toBeGreaterThan(0)

    for (const file of migrationFiles) {
      const content = fs.readFileSync(path.join(migrationsDir, file), 'utf8')
      if (/CREATE\s+TRIGGER\s+.*trg_sync_/i.test(content)) {
        expect(content, `Migration ${file} must include pg_trigger_depth() recursion guard`).toContain('pg_trigger_depth()')
        expect(content, `Migration ${file} must include IS DISTINCT FROM differential updates`).toContain('IS DISTINCT FROM')
      }
    }
  })

  it('INVARIANT 3 (Database): Referential Integrity shields against ON DELETE CASCADE on Tier 0/1 entities', () => {
    const cascadeMigration = path.resolve(rootDir, 'supabase/migrations/20260909150000_harden_foreign_keys_prevent_accidental_cascades.sql')
    expect(fs.existsSync(cascadeMigration)).toBe(true)

    const content = fs.readFileSync(cascadeMigration, 'utf8')
    expect(content).toContain('ON DELETE RESTRICT')
    expect(content).toContain('invoices')
    expect(content).toContain('prescriptions')
    expect(content).toContain('medical_records')
    expect(content).toContain('bookings')
    expect(content).toContain('consultations')
  })

  it('INVARIANT 4 (Payments): Deterministic UUID idempotency adheres to RFC 4122', async () => {
    const { toDeterministicUuid } = await import('@/lib/stripe')
    
    const sampleInput = 'pi_3PjX9xLkdIwHu7ix28aEE71n'
    const uuid = toDeterministicUuid(sampleInput)
    
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    expect(uuid).toMatch(uuidRegex)

    // Must be deterministic (same input produces identical UUID)
    expect(toDeterministicUuid(sampleInput)).toBe(uuid)

    // Must satisfy strict Zod UUID schema
    const { z } = await import('zod')
    expect(z.string().uuid().safeParse(uuid).success).toBe(true)
  })

  it('INVARIANT 5 (Architecture): Clean DDD Domain Services exist and are decoupled', async () => {
    const bookingsService = await import('@/services/bookings.service')
    const consultationsService = await import('@/services/consultations.service')

    expect(typeof bookingsService.getBookingById).toBe('function')
    expect(typeof bookingsService.getBookingsForOwner).toBe('function')
    expect(typeof consultationsService.getConsultationByBookingId).toBe('function')
    expect(typeof consultationsService.updateConsultationNotes).toBe('function')
  })

  it('INVARIANT 6 (Harness): All required domain skills are present in .agents/skills/', () => {
    const skillsDir = path.resolve(rootDir, '.agents/skills')
    const requiredSkills = [
      'vetplatform-architecture-bff',
      'vetplatform-db-refactor-governance',
      'vetplatform-security-antibola',
      'vetplatform-geo-routing',
      'vetplatform-payments-stripe',
      'vetplatform-temporal-dates',
      'vetplatform-documentation-writer',
    ]

    for (const skill of requiredSkills) {
      const skillPath = path.join(skillsDir, skill, 'SKILL.md')
      expect(fs.existsSync(skillPath), `Missing required skill: ${skill}`).toBe(true)
      
      const content = fs.readFileSync(skillPath, 'utf8')
      expect(content).toContain('name: ' + skill)
    }
  })
  it('INVARIANT 7 (Documentation): Zero decorative emojis in markdown headings across docs/', () => {
    const docsDir = path.resolve(rootDir, 'docs')
    const emojiRegex = /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{27BF}]|[\u{1FA00}-\u{1FAFF}]/u
    const violations: string[] = []

    function scanDocs(dir: string) {
      const entries = fs.readdirSync(dir, { withFileTypes: true })
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          if (entry.name !== 'archive') {
            scanDocs(fullPath)
          }
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
          const lines = fs.readFileSync(fullPath, 'utf8').split('\n')
          lines.forEach((line, idx) => {
            if (line.trim().startsWith('#') && emojiRegex.test(line)) {
              violations.push(`${path.relative(rootDir, fullPath)}:${idx + 1}: ${line.trim()}`)
            }
          })
        }
      }
    }

    scanDocs(docsDir)
    expect(violations, `Decorative emojis found in docs headings:\n${violations.join('\n')}`).toEqual([])
  })

  it('INVARIANT 8 (Knowledge Graph): Knowledge graph ignore rules and ADR memory are synchronized and unpolluted', () => {
    const cbmIgnore = path.resolve(rootDir, '.cbmignore')
    const graphifyIgnore = path.resolve(rootDir, '.graphifyignore')
    const adrFile = path.resolve(rootDir, '.codebase-memory/adr.md')

    expect(fs.existsSync(cbmIgnore), 'Missing .cbmignore file in root').toBe(true)
    expect(fs.existsSync(graphifyIgnore), 'Missing .graphifyignore file in root').toBe(true)
    expect(fs.existsSync(adrFile), 'Missing .codebase-memory/adr.md file').toBe(true)

    const cbmContent = fs.readFileSync(cbmIgnore, 'utf8')
    const graphifyContent = fs.readFileSync(graphifyIgnore, 'utf8')
    const adrContent = fs.readFileSync(adrFile, 'utf8')

    const mandatoryExclusions = [
      'services/jitsi-local/',
      'android/',
      'ios/',
      'migrations_archive_pre_baseline/',
      'scripts/perf-ddos-tests.ts',
    ]

    for (const pattern of mandatoryExclusions) {
      expect(cbmContent, `.cbmignore must exclude ${pattern}`).toContain(pattern)
      expect(graphifyContent, `.graphifyignore must exclude ${pattern}`).toContain(pattern)
    }

    const requiredAdrs = ['ADR 001', 'ADR 002', 'ADR 003', 'ADR 004', 'ADR 005', 'ADR 006']
    for (const adr of requiredAdrs) {
      expect(adrContent, `.codebase-memory/adr.md must document ${adr}`).toContain(adr)
    }
  })
})

