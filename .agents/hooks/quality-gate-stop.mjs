#!/usr/bin/env node
import fs from 'node:fs'
import { execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

/**
 * Autonomous Quality Gate (Stop Hook)
 * 
 * Filosofía:
 * - El agente tiene libertad total en el sandbox, pero antes de dar por cerrada
 *   la misión, este hook valida automáticamente los invariantes arquitectónicos.
 * - Si algo falló, devuelve "decision": "continue" para que el agente se auto-repare
 *   de forma autónoma sin molestar al desarrollador.
 * - Cuenta con disyuntor (circuit breaker) tras varios reintentos para evitar bucles infinitos.
 */

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PROJECT_ROOT = path.resolve(__dirname, '..', '..')

async function main() {
  let rawInput = ''
  try {
    rawInput = fs.readFileSync(0, 'utf-8')
  } catch {
    console.log(JSON.stringify({}))
    process.exit(0)
  }

  let payload = {}
  try {
    if (rawInput.trim()) {
      payload = JSON.parse(rawInput)
    }
  } catch {
    // Si falla el parseo, permitir salida
    console.log(JSON.stringify({}))
    process.exit(0)
  }

  const executionNum = payload.executionNum || 1

  // Circuit breaker: Si ya se intentó corregir 3 veces, permitir finalizar
  // para evitar bucle infinito y reportar el estado al usuario
  if (executionNum > 3) {
    console.log(JSON.stringify({}))
    process.exit(0)
  }

  try {
    // 1. Ejecución rápida de la suite de invariantes de AGENTS.md
    execSync('npx vitest run tests/agent-invariants.test.ts', {
      cwd: PROJECT_ROOT,
      stdio: 'pipe',
      timeout: 30000,
    })

    // Todo aprobado -> Permitir finalizar
    console.log(JSON.stringify({}))
  } catch (error) {
    const stdout = error.stdout ? error.stdout.toString() : ''
    const stderr = error.stderr ? error.stderr.toString() : ''
    const fullOutput = (stdout + '\n' + stderr).trim()

    // Extraer las últimas líneas significativas para no saturar el contexto
    const lines = fullOutput.split('\n')
    const summary = lines.slice(-25).join('\n')

    console.log(
      JSON.stringify({
        decision: 'continue',
        reason: `[Autonomous Quality Gate] La suite de invariantes arquitectónicos (tests/agent-invariants.test.ts) detectó violaciones antes de finalizar:\n\n${summary}\n\nPor favor continúa dentro del sandbox y corrige los invariantes antes de concluir la tarea.`,
      })
    )
  }
}

main().catch(() => {
  console.log(JSON.stringify({}))
  process.exit(0)
})
