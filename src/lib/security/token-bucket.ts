/**
 * VetPlatform Platform — High-Performance In-Memory Token Bucket & Global Concurrency Governor
 * 
 * Blindaje multinivel para absorber ráfagas masivas (1,000 - 10,000 req/s) en < 1 microsegundo:
 *   1. L1 Per-IP Token Bucket (frena abusadores individuales).
 *   2. Global Concurrency Governor / Adaptive Load Shedding (frena botnets de 5,000 IPs spoofeadas).
 */

export interface ShieldConfig {
  /** Máximo número de tokens (capacidad máxima de ráfaga) */
  capacity: number
  /** Tasa de reposición de tokens por segundo */
  refillRate: number
  /** Segundos de penalización si supera el límite en ráfaga extrema */
  blockDurationMs: number
}

export const DEFAULT_GLOBAL_CONFIG: ShieldConfig = {
  capacity: 80,         // Permite ráfagas de hasta 80 req/s por IP
  refillRate: 30,       // Repone 30 tokens cada segundo
  blockDurationMs: 3000 // Bloquea por 3 segundos si agota totalmente el bucket
}

export const DEFAULT_AUTH_CONFIG: ShieldConfig = {
  capacity: 12,         // Máximo 12 intentos de auth en ráfaga
  refillRate: 2,        // 2 intentos nuevos por segundo
  blockDurationMs: 10000// 10s de bloqueo bajo spam
}

// ─── L1 PER-IP BUCKET ────────────────────────────────────────────────────────
interface BucketEntry {
  tokens: number
  lastRefill: number
  blockedUntil: number
}

class InMemoryTokenBucket {
  private buckets = new Map<string, BucketEntry>()
  private lastCleanup = Date.now()
  private readonly cleanupIntervalMs = 60_000
  private readonly maxTrackedIps = 50_000

  // ─── GLOBAL CONCURRENCY GOVERNOR ──────────────────────────────────────────
  // Si hay más de 70 peticiones concurrentes procesándose en un solo hilo de Node,
  // el servidor descarta el excedente en 0.001ms para mantener el Event Loop fluido.
  private inFlightRequests = 0
  private readonly maxInFlight = 70

  public tryAcquireConcurrency(): boolean {
    if (this.inFlightRequests >= this.maxInFlight) {
      return false
    }
    this.inFlightRequests++
    return true
  }

  public releaseConcurrency(): void {
    if (this.inFlightRequests > 0) {
      this.inFlightRequests--
    }
  }

  public getInFlightCount(): number {
    return this.inFlightRequests
  }

  /**
   * Evalúa si una petición de una IP es permitida o debe ser descartada inmediatamente.
   */
  public consume(
    key: string,
    config: ShieldConfig = DEFAULT_GLOBAL_CONFIG
  ): { allowed: boolean; remaining: number; retryAfterSeconds?: number; reason?: string } {
    const now = Date.now()
    this.periodicCleanup(now)

    let entry = this.buckets.get(key)

    if (!entry) {
      if (this.buckets.size >= this.maxTrackedIps) {
        this.evictOldest(1000)
      }
      entry = {
        tokens: config.capacity - 1,
        lastRefill: now,
        blockedUntil: 0,
      }
      this.buckets.set(key, entry)
      return { allowed: true, remaining: entry.tokens }
    }

    // Verificar si la IP está en período de penalización activa
    if (entry.blockedUntil > now) {
      const retryAfter = Math.ceil((entry.blockedUntil - now) / 1000)
      return { allowed: false, remaining: 0, retryAfterSeconds: retryAfter, reason: 'ip_blocked' }
    }

    // Calcular reposición de tokens
    const elapsedSeconds = (now - entry.lastRefill) / 1000
    if (elapsedSeconds > 0) {
      const tokensToAdd = elapsedSeconds * config.refillRate
      entry.tokens = Math.min(config.capacity, entry.tokens + tokensToAdd)
      entry.lastRefill = now
    }

    // Si tiene al menos 1 token, permitir
    if (entry.tokens >= 1) {
      entry.tokens -= 1
      return { allowed: true, remaining: Math.floor(entry.tokens) }
    }

    // Si se quedó sin tokens, activar penalización temporal
    entry.blockedUntil = now + config.blockDurationMs
    const retryAfter = Math.ceil(config.blockDurationMs / 1000)
    return { allowed: false, remaining: 0, retryAfterSeconds: retryAfter, reason: 'ip_rate_limited' }
  }

  private periodicCleanup(now: number): void {
    if (now - this.lastCleanup < this.cleanupIntervalMs) return
    this.lastCleanup = now

    for (const [key, entry] of this.buckets.entries()) {
      if (now - entry.lastRefill > 120_000 && entry.blockedUntil < now) {
        this.buckets.delete(key)
      }
    }
  }

  private evictOldest(count: number): void {
    let evicted = 0
    for (const key of this.buckets.keys()) {
      this.buckets.delete(key)
      evicted++
      if (evicted >= count) break
    }
  }

  public reset(): void {
    this.buckets.clear()
    this.inFlightRequests = 0
    this.lastCleanup = Date.now()
  }
}

export const inMemoryShield = new InMemoryTokenBucket()
