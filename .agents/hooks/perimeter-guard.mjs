#!/usr/bin/env node
import fs from 'node:fs'

/**
 * Sandbox Perimeter Guard (PreToolUse Hook)
 * 
 * Filosofía: 
 * - Autonomía 100% libre dentro del sandbox local (sin confirmaciones ni interrupciones).
 * - Intercepción ESTRICTA únicamente ante intentos de escape del sandbox o mutaciones remotas destructivas.
 */

async function main() {
  let rawInput = ''
  try {
    rawInput = fs.readFileSync(0, 'utf-8')
  } catch {
    // Si no hay stdin, permitir por defecto
    console.log(JSON.stringify({ decision: 'allow' }))
    process.exit(0)
  }

  if (!rawInput.trim()) {
    console.log(JSON.stringify({ decision: 'allow' }))
    process.exit(0)
  }

  let payload
  try {
    payload = JSON.parse(rawInput)
  } catch {
    console.log(JSON.stringify({ decision: 'allow' }))
    process.exit(0)
  }

  const toolName = payload?.toolCall?.name || ''
  const args = payload?.toolCall?.args || {}
  const commandLine = (args.CommandLine || '').trim()

  // Si no es un comando bash o está vacío, permitir
  if (toolName !== 'run_command' || !commandLine) {
    console.log(JSON.stringify({ decision: 'allow' }))
    process.exit(0)
  }

  // 1. Detección de escape de Sandbox (acceso a llaves, secretos o archivos de sistema del host)
  const escapePatterns = [
    { regex: /(\/|\b)\.ssh\b/i, reason: 'Acceso a directorio de llaves SSH del host' },
    { regex: /id_rsa|id_ed25519/i, reason: 'Acceso a claves privadas SSH' },
    { regex: /Seguridad_y_Llaves|secretos del mas alla/i, reason: 'Acceso a directorios confidenciales externos del usuario' },
    { regex: /\/etc\/(passwd|shadow|sudoers)/i, reason: 'Acceso a credenciales del sistema operativo host' },
    { regex: /\bsudo\s+/i, reason: 'Uso de privilegios de superusuario (root)' },
    { regex: /\bmkfs\b|\bdd\s+if=\/dev\//i, reason: 'Operación destructiva de disco/dispositivo' },
    { regex: /rm\s+-[a-zA-Z]*r[a-zA-Z]*f\s+(\/|~|\$HOME|\.\.\/)/i, reason: 'Borrado recursivo fuera del directorio de trabajo' }
  ]

  // 2. Detección de mutaciones remotas protegidas (AGENTS.md)
  const remotePushPatterns = [
    { regex: /supabase\s+db\s+push/i, reason: 'AGENTS.md prohíbe taxativamente "supabase db push" autónomo a la nube' },
    { regex: /git\s+push\s+.*(--force|-f\b)/i, reason: 'Git push forzado detectado' },
    { regex: /vercel\s+.*--prod|fly\s+deploy/i, reason: 'Despliegue autónomo a producción en la nube' }
  ]

  for (const pattern of escapePatterns) {
    if (pattern.regex.test(commandLine)) {
      console.log(JSON.stringify({
        decision: 'force_ask',
        reason: `[Perimeter Guard Alert] ${pattern.reason}. Operación fuera del sandbox interceptada.`
      }))
      process.exit(0)
    }
  }

  for (const pattern of remotePushPatterns) {
    if (pattern.regex.test(commandLine)) {
      console.log(JSON.stringify({
        decision: 'force_ask',
        reason: `[Perimeter Guard Alert] ${pattern.reason}. Requiere confirmación humana explícita.`
      }))
      process.exit(0)
    }
  }

  // Operación local segura dentro del sandbox -> Permiso libre instantáneo
  console.log(JSON.stringify({ decision: 'allow' }))
}

main().catch(() => {
  console.log(JSON.stringify({ decision: 'allow' }))
  process.exit(0)
})
