/**
 * VetPlatform Platform — Automated Scanner & Exploit Payload Shunt
 * 
 * Filtra de manera instantánea intentos de escaneo y payloads maliciosos
 * en la capa de Middleware antes de que toquen el router o ejecuten SSR.
 */

const BLOCKED_EXTENSIONS = [
  '.php', '.asp', '.aspx', '.jsp', '.cgi', '.env', '.git', '.sql', '.bak', '.tar', '.gz'
]

const SUSPICIOUS_PATHS = [
  '/.env', '/.git', '/wp-login', '/wp-admin', '/phpmyadmin', '/pma',
  '/actuator', '/admin.php', '/console', '/webdav', '/.aws', '/.ssh',
  '/cgi-bin', '/eval-stdin', '/solr', '/vendor/phpunit'
]

export function isScannerOrMaliciousRequest(pathname: string): boolean {
  const lower = pathname.toLowerCase()

  // 1. Path traversal o null-byte poisoning
  if (lower.includes('..') || lower.includes('%00') || lower.includes('%2e%2e') || lower.includes('\\')) {
    return true
  }

  // 2. Rutas clásicas de escaneo de bots
  for (const suspicious of SUSPICIOUS_PATHS) {
    if (lower.startsWith(suspicious) || lower === suspicious) {
      return true
    }
  }

  // 3. Extensiones no soportadas por la plataforma
  for (const ext of BLOCKED_EXTENSIONS) {
    if (lower.endsWith(ext)) {
      return true
    }
  }

  return false
}
