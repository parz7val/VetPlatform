import { describe, it, expect, beforeEach } from 'vitest'
import { inMemoryShield } from '../token-bucket'
import { isScannerOrMaliciousRequest } from '../scanner-shield'

describe('DDoS & Security Shield', () => {
  beforeEach(() => {
    inMemoryShield.reset()
  })

  describe('InMemoryTokenBucket', () => {
    it('permite peticiones dentro del límite de capacidad', () => {
      const config = { capacity: 5, refillRate: 1, blockDurationMs: 1000 }
      for (let i = 0; i < 5; i++) {
        const check = inMemoryShield.consume('test-ip-1', config)
        expect(check.allowed).toBe(true)
      }
    })

    it('bloquea ráfagas que superan la capacidad', () => {
      const config = { capacity: 3, refillRate: 1, blockDurationMs: 2000 }
      // 3 permitidas
      expect(inMemoryShield.consume('test-ip-2', config).allowed).toBe(true)
      expect(inMemoryShield.consume('test-ip-2', config).allowed).toBe(true)
      expect(inMemoryShield.consume('test-ip-2', config).allowed).toBe(true)

      // 4ta bloqueada con Retry-After
      const check = inMemoryShield.consume('test-ip-2', config)
      expect(check.allowed).toBe(false)
      expect(check.retryAfterSeconds).toBeGreaterThan(0)
    })

    it('aísla buckets por IP', () => {
      const config = { capacity: 2, refillRate: 1, blockDurationMs: 1000 }
      inMemoryShield.consume('ip-a', config)
      inMemoryShield.consume('ip-a', config)
      expect(inMemoryShield.consume('ip-a', config).allowed).toBe(false)

      // ip-b debe seguir teniendo tokens libres
      expect(inMemoryShield.consume('ip-b', config).allowed).toBe(true)
    })
  })

  describe('ScannerShield', () => {
    it('detecta intentos de acceso a .env y .git', () => {
      expect(isScannerOrMaliciousRequest('/.env')).toBe(true)
      expect(isScannerOrMaliciousRequest('/.env.local')).toBe(true)
      expect(isScannerOrMaliciousRequest('/.git/config')).toBe(true)
    })

    it('detecta path traversal', () => {
      expect(isScannerOrMaliciousRequest('/api/files/../../etc/passwd')).toBe(true)
      expect(isScannerOrMaliciousRequest('/api/%2e%2e/secret')).toBe(true)
    })

    it('detecta extensiones vulnerables comunes', () => {
      expect(isScannerOrMaliciousRequest('/index.php')).toBe(true)
      expect(isScannerOrMaliciousRequest('/admin.asp')).toBe(true)
    })

    it('permite rutas legítimas de la plataforma', () => {
      expect(isScannerOrMaliciousRequest('/')).toBe(false)
      expect(isScannerOrMaliciousRequest('/directorio')).toBe(false)
      expect(isScannerOrMaliciousRequest('/api/directorio/vets')).toBe(false)
      expect(isScannerOrMaliciousRequest('/api/webhooks/payments')).toBe(false)
      expect(isScannerOrMaliciousRequest('/auth/login')).toBe(false)
    })
  })
})
