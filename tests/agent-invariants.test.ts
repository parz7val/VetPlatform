import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'

const ROOT_DIR = path.resolve(__dirname, '..')
const SRC_DIR = path.join(ROOT_DIR, 'src')
const COMPONENTS_DIR = path.join(SRC_DIR, 'components')
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'supabase', 'migrations')

function getAllFiles(dir: string, extensions: string[]): string[] {
  if (!fs.existsSync(dir)) return []
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files: string[] = []

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules' && entry.name !== '.next' && entry.name !== '.git') {
        files.push(...getAllFiles(fullPath, extensions))
      }
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      files.push(fullPath)
    }
  }

  return files
}

describe('Architectural Invariants & Governance (AGENTS.md)', () => {
  describe('1. BFF Layering: Client Isolation from Supabase runtime', () => {
    it('should not import runtime Supabase client in any "use client" components', () => {
      const componentFiles = getAllFiles(COMPONENTS_DIR, ['.tsx', '.ts'])
      const violations: string[] = []

      for (const file of componentFiles) {
        const content = fs.readFileSync(file, 'utf-8')
        const isClientComponent = /^\s*['"]use client['"]/m.test(content)

        if (isClientComponent) {
          const lines = content.split('\n')
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i]
            if (
              line.includes('@supabase/supabase-js') ||
              line.includes('@supabase/ssr')
            ) {
              const isTypeImport =
                /^\s*import\s+type\s+/.test(line) ||
                /^\s*import\s*\{[^}]*\btype\b[^}]*\}\s*from/.test(line)
              if (!isTypeImport && !line.trim().startsWith('//')) {
                const relativePath = path.relative(ROOT_DIR, file)
                violations.push(`${relativePath}:${i + 1} -> ${line.trim()}`)
              }
            }
          }
        }
      }

      expect(
        violations,
        `Found direct Supabase runtime imports in 'use client' components (BFF violation):\n${violations.join('\n')}`
      ).toEqual([])
    })
  })

  describe('2. Anti-Monolith Architecture: Component Line Limits & Legacy Debt Tracking', () => {
    // Known pre-existing monolithic legacy components recorded during ADR 003 audit
    const KNOWN_LEGACY_MONOLITHS = new Set([
      'src/components/admin/PromoBannersManager.tsx',
      'src/components/admin/store/AdminStoreClient.tsx',
      'src/components/admin/store/EditProductForm.tsx',
      'src/components/agents-ui/agent-audio-visualizer-aura.tsx',
      'src/components/agents-ui/agent-control-bar.tsx',
      'src/components/agents-ui/react-shader-toy.tsx',
      'src/components/directorio/PrimaryVetWidget.tsx',
      'src/components/owner/AppointmentConfirmedToast.tsx',
      'src/components/owner/appointments/AppointmentsRightSidebar.tsx',
      'src/components/owner/OwnerConversationThread.tsx',
      'src/components/owner/OwnerPetView.tsx',
      'src/components/owner/OwnerTopHeader.tsx',
      'src/components/owner/PetGallery.tsx',
      'src/components/owner/PrimaryVetSelect.tsx',
      'src/components/owner/appointment-flow/StepImmediateLocator.tsx',
      'src/components/owner/appointments/AppointmentsClientLayout.tsx',
      'src/components/owner/calendar/AppointmentDetail.tsx',
      'src/components/owner/dashboard/PetSummaryWidget.tsx',
      'src/components/owner/pets/LaikaPromoCard.tsx',
      'src/components/owner/pets/PetInfoCard.tsx',
      'src/components/owner/pets/PetVaccinesTracker.tsx',
      'src/components/owner/tabs/PetDocsTab.tsx',
      'src/components/shared/CatalogClient.tsx',
      'src/components/shared/FluidImageViewer.tsx',
      'src/components/shared/VpSelect.tsx',
      'src/components/vet/AiFloatingWidget.tsx',
      'src/components/vet/LocationPicker.tsx',
      'src/components/vet/agenda/AgendaHome.tsx',
      'src/components/vet/agenda/NewAppointmentModal.tsx',
      'src/components/vet/agenda/PatientDetailPanel.tsx',
      'src/components/vet/agenda/TimeGrid.tsx',
      'src/components/vet/dashboard/PatientHealthHubClient.tsx',
      'src/components/vet/dashboard/UpcomingAppointmentsWidget.tsx',
      'src/components/vet/messenger/VetMessengerLayout.tsx',
      'src/components/vet/messenger/components/MessageComposer.tsx',
      'src/components/vet/messenger/components/MessageThread.tsx',
      'src/components/vet/onboarding/StepAccount.tsx',
      'src/components/vet/patients/PatientDetailPanel.tsx',
      'src/components/vet/patients/PatientListPanel.tsx',
      'src/components/vet/pets/ReportShareClient.tsx',
      'src/components/vet/pets/profile-tabs/PetOverviewTab.tsx',
      'src/components/vet/prescriptions/PrescriptionShareClient.tsx',
      'src/components/vet/prescriptions/PrescriptionWizardClient.tsx',
      'src/components/vet/prescriptions/TreatmentStep1.tsx',
      'src/components/vet/team/TeamClientPage.tsx',
      'src/components/video/FloatingVideoOverlay.tsx',
      'src/components/video/JitsiRoom.tsx',
      'src/components/video/TutorVideoCallView.tsx',
      'src/components/video/VideoRoom.tsx',
    ])

    it('should not allow newly introduced components to exceed 350 lines (Anti-Monolith rule)', () => {
      const componentFiles = getAllFiles(COMPONENTS_DIR, ['.tsx'])
      const newlyIntroducedMonoliths: { file: string; lines: number }[] = []

      for (const file of componentFiles) {
        const relPath = path.relative(ROOT_DIR, file)
        if (KNOWN_LEGACY_MONOLITHS.has(relPath)) {
          continue
        }
        const content = fs.readFileSync(file, 'utf-8')
        const lines = content.split('\n').length
        if (lines > 350) {
          newlyIntroducedMonoliths.push({ file: relPath, lines })
        }
      }

      expect(
        newlyIntroducedMonoliths,
        `New components exceeded the 350-line modularity threshold (AGENTS.md Anti-Monolith Protocol):\n${newlyIntroducedMonoliths.map(m => `${m.file} (${m.lines} lines)`).join('\n')}`
      ).toEqual([])
    })
  })

  describe('3. Database Migrations: Anti-Cascade & Destructive DDL Shielding', () => {
    it('should forbid ON DELETE CASCADE on hardened clinical and fiscal tables', () => {
      const migrationFiles = getAllFiles(MIGRATIONS_DIR, ['.sql'])
      const sensitiveTables = [
        'invoices',
        'prescriptions',
        'medical_records',
        'consultations',
        'bookings',
      ]
      const violations: string[] = []

      // Migrations strictly after the hardening migration (20260909150000)
      const postHardeningMigrations = migrationFiles.filter(f => {
        const filename = path.basename(f)
        return filename > '20260909150000' && !filename.includes('cutover')
      })

      for (const file of postHardeningMigrations) {
        const content = fs.readFileSync(file, 'utf-8')
        const lower = content.toLowerCase()

        for (const table of sensitiveTables) {
          const cascadePattern = new RegExp(`references\\s+(public\\.)?${table}[^;]*on\\s+delete\\s+cascade`, 'gi')
          if (cascadePattern.test(lower)) {
            violations.push(`${path.basename(file)}: ON DELETE CASCADE targeting ${table}`)
          }
        }
      }

      expect(
        violations,
        `Violations of Anti-Cascade rule on fiscal/clinical tables post-hardening:\n${violations.join('\n')}`
      ).toEqual([])
    })

    it('should forbid unshielded DROP TABLE on Tier 0 appointments', () => {
      const migrationFiles = getAllFiles(MIGRATIONS_DIR, ['.sql'])
      const violations: string[] = []

      for (const file of migrationFiles) {
        const content = fs.readFileSync(file, 'utf-8')
        if (/drop\s+table\s+(if\s+exists\s+)?(public\.)?appointments(\s|;)/i.test(content)) {
          violations.push(path.basename(file))
        }
      }

      expect(
        violations,
        `Prohibited DROP TABLE appointments found without Strangler Fig cutover approval:\n${violations.join('\n')}`
      ).toEqual([])
    })
  })

  describe('4. Security: No Hardcoded Production Secrets', () => {
    it('should not contain live stripe secret keys or private service roles in source code', () => {
      const sourceFiles = getAllFiles(SRC_DIR, ['.ts', '.tsx', '.js', '.mjs'])
      const violations: string[] = []

      const liveStripePattern = /sk_live_[0-9a-zA-Z]{24,}/
      const privateKeyHeader = /-----BEGIN (RSA|EC|OPENSSH|PRIVATE) KEY-----/

      for (const file of sourceFiles) {
        const content = fs.readFileSync(file, 'utf-8')
        if (liveStripePattern.test(content)) {
          violations.push(`${path.relative(ROOT_DIR, file)}: Hardcoded Stripe Live Secret Key`)
        }
        if (privateKeyHeader.test(content)) {
          violations.push(`${path.relative(ROOT_DIR, file)}: Hardcoded Private Key`)
        }
      }

      expect(
        violations,
        `Hardcoded production credentials detected in source code:\n${violations.join('\n')}`
      ).toEqual([])
    })
  })

  describe('5. Knowledge Graph: Hygiene & Anti-Pollution Governance', () => {
    it('should maintain synchronized ignore policies and architectural ADR records', () => {
      const cbmIgnore = path.join(ROOT_DIR, '.cbmignore')
      const graphifyIgnore = path.join(ROOT_DIR, '.graphifyignore')
      const adrFile = path.join(ROOT_DIR, '.codebase-memory', 'adr.md')

      expect(fs.existsSync(cbmIgnore), 'Missing .cbmignore file in root').toBe(true)
      expect(fs.existsSync(graphifyIgnore), 'Missing .graphifyignore file in root').toBe(true)
      expect(fs.existsSync(adrFile), 'Missing .codebase-memory/adr.md file').toBe(true)

      const cbmContent = fs.readFileSync(cbmIgnore, 'utf-8')
      const graphifyContent = fs.readFileSync(graphifyIgnore, 'utf-8')
      const adrContent = fs.readFileSync(adrFile, 'utf-8')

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
})
