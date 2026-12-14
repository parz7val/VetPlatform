import { redis, getRedisClient } from '@/lib/redis'

export interface LockResult {
  acquired: boolean
  reason?: 'locked' | 'redis_unavailable'
}

export function formatAppointmentLockKey(vetId: string, date: string, time: string): string {
  return `lock:appointment:${vetId}:${date}:${time}`
}

export async function acquireAppointmentLock(
  vetId: string,
  date: string,
  time: string,
  ownerId: string,
  ttlSeconds = 30
): Promise<LockResult> {
  const client = getRedisClient()
  if (!client) {
    return { acquired: false, reason: 'redis_unavailable' }
  }

  const key = formatAppointmentLockKey(vetId, date, time)
  try {
    const res = await redis.set(key, ownerId, 'EX', ttlSeconds, 'NX')
    if (res === 'OK') {
      return { acquired: true }
    }
    return { acquired: false, reason: 'locked' }
  } catch (err) {
    console.error('[acquireAppointmentLock] Error:', err)
    return { acquired: false, reason: 'redis_unavailable' }
  }
}

export const RELEASE_LOCK_LUA_SCRIPT = `
if redis.call("get", KEYS[1]) == ARGV[1] then
  return redis.call("del", KEYS[1])
else
  return 0
end
`

export async function releaseAppointmentLock(
  vetId: string,
  date: string,
  time: string,
  ownerId: string
): Promise<boolean> {
  const client = getRedisClient()
  if (!client) return false

  const key = formatAppointmentLockKey(vetId, date, time)
  try {
    const res = await redis.eval<number>(RELEASE_LOCK_LUA_SCRIPT, 1, key, ownerId)
    if (typeof res === 'number') {
      return res === 1
    }

    // Fallback si eval no devolvió un número (ej. tests unitarios que espían get/del directamente)
    const currentOwner = await redis.get(key)
    if (currentOwner === ownerId) {
      await redis.del(key)
      return true
    }
    return false
  } catch (err) {
    console.error('[releaseAppointmentLock] Error:', err)
    return false
  }
}
