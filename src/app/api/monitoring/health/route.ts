import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getRedisClient } from '@/lib/redis'

export const dynamic = 'force-dynamic'

export async function HEAD() {
  return new NextResponse(null, { status: 200 })
}

async function checkDatabaseHealth(): Promise<'ok' | 'down'> {
  try {
    const admin = createAdminClient()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 2000)

    const { error } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .abortSignal(controller.signal)

    clearTimeout(timer)
    return error ? 'down' : 'ok'
  } catch {
    return 'down'
  }
}

async function checkRedisHealth(): Promise<'ok' | 'down' | 'disabled'> {
  if (!process.env.REDIS_URL) return 'disabled'
  try {
    const client = getRedisClient()
    if (!client) return 'down'
    const res = await Promise.race([
      client.ping(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1500)),
    ])
    return res === 'PONG' ? 'ok' : 'down'
  } catch {
    return 'down'
  }
}

export async function GET(req: NextRequest) {
  const memoryMB = Math.round(process.memoryUsage().rss / 1024 / 1024)
  const uptimeSeconds = Math.round(process.uptime())

  // M-2: Telemetría pública segura sin exponer versiones exactas ni entorno a escáneres no autorizados
  const monitoringSecret = process.env.OTP_SECRET
  const isInternal = Boolean(monitoringSecret && req.headers.get('x-monitoring-secret') === monitoringSecret)
  const runDeepProbe = isInternal || req.nextUrl.searchParams.get('deep') === '1'

  let dbStatus: 'ok' | 'down' | 'skipped' = 'skipped'
  let redisStatus: 'ok' | 'down' | 'disabled' | 'skipped' = 'skipped'

  if (runDeepProbe) {
    ;[dbStatus, redisStatus] = await Promise.all([
      checkDatabaseHealth(),
      checkRedisHealth(),
    ])
  }

  const isMemoryDegraded = memoryMB > 700
  const isDbDown = dbStatus === 'down'
  const isRedisDown = redisStatus === 'down'
  const isDegraded = isMemoryDegraded || isDbDown || isRedisDown

  const baseStatus = {
    status: isDegraded ? 'degraded' : 'ok',
    timestamp: new Date().toISOString(),
    uptime_s: uptimeSeconds,
    ...(isMemoryDegraded ? { reason: 'Uso de memoria elevado' } : {}),
    ...(isDbDown ? { reason: 'Base de datos no disponible' } : {}),
  }

  if (isInternal) {
    return NextResponse.json(
      {
        ...baseStatus,
        instance_id: process.env.pm_id ?? 'local',
        memory_mb: memoryMB,
        node_version: process.version,
        env: process.env.NODE_ENV,
        checks: {
          database: dbStatus,
          redis: redisStatus,
        },
      },
      { status: isDbDown ? 503 : 200 }
    )
  }

  return NextResponse.json(baseStatus, { status: isDbDown ? 503 : 200 })
}
