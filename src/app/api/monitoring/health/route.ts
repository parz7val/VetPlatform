import { NextRequest, NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const memoryMB = Math.round(process.memoryUsage().rss / 1024 / 1024)
  const uptimeSeconds = Math.round(process.uptime())

  // M-2: Telemetría pública segura sin exponer versiones exactas ni entorno a escáneres no autorizados
  const monitoringSecret = process.env.OTP_SECRET
  const isInternal = Boolean(monitoringSecret && req.headers.get('x-monitoring-secret') === monitoringSecret)

  const isDegraded = memoryMB > 700

  const baseStatus = {
    status:    isDegraded ? 'degraded' : 'ok',
    timestamp: new Date().toISOString(),
    uptime_s:  uptimeSeconds,
    ...(isDegraded ? { reason: 'Uso de memoria elevado' } : {}),
  }

  if (isInternal) {
    return NextResponse.json({
      ...baseStatus,
      instance_id:  process.env.pm_id ?? 'local',
      memory_mb:    memoryMB,
      node_version: process.version,
      env:          process.env.NODE_ENV,
    })
  }

  return NextResponse.json(baseStatus)
}
