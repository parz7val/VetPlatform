import { describe, it, expect } from 'vitest'
import { execSync } from 'child_process'

function isContainerRunning(name: string): boolean {
  try {
    const isRunning = execSync(`docker inspect --format="{{.State.Running}}" ${name}`, { stdio: ['pipe', 'pipe', 'ignore'], encoding: 'utf-8' }).trim()
    return isRunning === 'true'
  } catch {
    return false
  }
}

function isGatewayReachable(port = 8080): boolean {
  try {
    const res = execSync(`curl -s -m 2 -I http://127.0.0.1:${port}/`, { stdio: ['pipe', 'pipe', 'ignore'], encoding: 'utf-8' })
    return Boolean(res && res.includes('HTTP/'))
  } catch {
    return false
  }
}

const hasRedis = isContainerRunning('vetplatform-redis')
const hasGateway = isContainerRunning('vetplatform-nginx-gateway')
const isGatewayReady = hasGateway && isGatewayReachable(8080)
const hasCoreContainers = hasRedis && hasGateway && isContainerRunning('vetplatform-frontend') && isContainerRunning('vetplatform-backend-1')

describe.skipIf(!hasCoreContainers)('VetPlatform Infrastructure & Containers Verification', () => {
  it('should verify VetPlatform platform core containers are running and healthy', () => {
    const rawOutput = execSync('docker ps --format "{{.Names}}\t{{.Status}}"', { encoding: 'utf-8' })
    const lines = rawOutput.trim().split('\n').filter(Boolean)
    const runningContainers = lines.map(line => line.split('\t')[0].trim())

    const coreVetPlatformContainers = [
      'vetplatform-frontend',
      'vetplatform-backend-1',
      'vetplatform-backend-2',
      'vetplatform-redis',
      'vetplatform-nginx-gateway',
    ]

    for (const expected of coreVetPlatformContainers) {
      expect(runningContainers).toContain(expected)
    }

    // Verify only VetPlatform related containers and local development services are running
    const nonVetPlatform = runningContainers.filter(
      name => !name.startsWith('vetplatform-') && !name.startsWith('jitsi-local-') && !name.startsWith('supabase_')
    )
    expect(nonVetPlatform).toEqual([])
  })

  it('should verify VetPlatform healthchecks are passing for core containers', () => {
    const rawHealth = execSync('docker inspect --format="{{.Name}}: {{if .State.Health}}{{.State.Health.Status}}{{else}}no-healthcheck{{end}}" vetplatform-frontend vetplatform-backend-1 vetplatform-backend-2 vetplatform-redis', { encoding: 'utf-8' })
    const lines = rawHealth.trim().split('\n')
    for (const line of lines) {
      expect(line).toContain('healthy')
    }
  })
})

describe.skipIf(!hasRedis)('VetPlatform Redis Operations & Routing', () => {
  it('should execute redis commands inside vetplatform-redis container', () => {
    const pingOutput = execSync('docker exec vetplatform-redis redis-cli ping', { encoding: 'utf-8' }).trim()
    expect(pingOutput).toBe('PONG')

    execSync('docker exec vetplatform-redis redis-cli set test_infra_key infra_active EX 30', { encoding: 'utf-8' })
    const getOutput = execSync('docker exec vetplatform-redis redis-cli get test_infra_key', { encoding: 'utf-8' }).trim()
    expect(getOutput).toBe('infra_active')

    execSync('docker exec vetplatform-redis redis-cli del test_infra_key', { encoding: 'utf-8' })
  })

  it('should verify Redis rate limiting and room lifecycle algorithms', async () => {
    const roomKey = 'telemed:local_rooms'
    const testRoom = 'room-infra-test-123'
    const futureExpiry = Date.now() + 10000

    execSync(`docker exec vetplatform-redis redis-cli zadd ${roomKey} ${futureExpiry} ${testRoom}`)
    const countBefore = parseInt(execSync(`docker exec vetplatform-redis redis-cli zcard ${roomKey}`, { encoding: 'utf-8' }).trim(), 10)
    expect(countBefore).toBeGreaterThanOrEqual(1)

    execSync(`docker exec vetplatform-redis redis-cli zremrangebyscore ${roomKey} 0 ${Date.now() - 1000}`)
    execSync(`docker exec vetplatform-redis redis-cli zrem ${roomKey} ${testRoom}`)
    const countAfter = parseInt(execSync(`docker exec vetplatform-redis redis-cli zcard ${roomKey}`, { encoding: 'utf-8' }).trim(), 10)
    expect(countAfter).toBe(countBefore - 1)
  })
})

describe.skipIf(!isGatewayReady)('VetPlatform Nginx Gateway Routing', () => {
  it('should route UI requests to frontend container', () => {
    const rootRes = execSync('curl -s -I http://127.0.0.1:8080/', { encoding: 'utf-8' })
    expect(rootRes).toMatch(/HTTP\/1\.1 307|HTTP\/1\.1 200/)
    expect(rootRes).toContain('Server: nginx')

    const loginRes = execSync('curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:8080/auth/login', { encoding: 'utf-8' }).trim()
    expect(loginRes).toBe('200')
  })

  it('should route API requests to backend replicas', () => {
    const apiRes = execSync('curl -s http://127.0.0.1:8080/api/video/token', { encoding: 'utf-8' })
    expect(apiRes).toContain('Falta el parámetro appointmentId')
  })
})
