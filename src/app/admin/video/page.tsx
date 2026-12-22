import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import TelemedicineMonitorClient, { VirtualSessionItem, InfraStatus } from './TelemedicineMonitorClient'
import { redis } from '@/lib/redis'
import https from 'https'
import http from 'http'
import { formatDate, formatTime } from '@/lib/utils/date'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Telemedicina · Admin VetPlatform' }

async function checkServerHealth(urlStr: string): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      const url = new URL(urlStr)
      const isHttps = url.protocol === 'https:'
      const client = isHttps ? https : http
      const req = client.request(
        {
          hostname: url.hostname,
          port: url.port || (isHttps ? 443 : 80),
          path: '/',
          method: 'HEAD',
          rejectUnauthorized: false,
          timeout: 1000,
        },
        (res) => {
          resolve((res.statusCode ?? 500) < 500)
        }
      )
      req.on('error', () => resolve(false))
      req.on('timeout', () => {
        req.destroy()
        resolve(false)
      })
      req.end()
    } catch {
      resolve(false)
    }
  })
}

async function getActiveRedisRooms(): Promise<string[]> {
  try {
    const nowMs = Date.now()
    await redis.zremrangebyscore('telemed:local_rooms', 0, nowMs)
    const rooms = await redis.zrange('telemed:local_rooms', 0, -1)
    return rooms || []
  } catch {
    return []
  }
}

function buildActiveSessionsMap(callSessions: any[]): Map<string, { status: string; started_at?: string | null }> {
  const nowMs = Date.now()
  const activeSessionsMap = new Map<string, { status: string; started_at?: string | null }>()
  for (const cs of (callSessions ?? [])) {
    if (!cs.appointment_id) continue
    const sessionTime = new Date(cs.started_at || cs.created_at).getTime()
    if (nowMs - sessionTime < 2 * 60 * 60 * 1000) {
      activeSessionsMap.set(cs.appointment_id, { status: cs.status, started_at: cs.started_at })
    }
  }
  return activeSessionsMap
}

export default async function AdminVideoPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('full_name, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'superadmin') {
    redirect('/auth/login')
  }

  const { data: videoSettings } = await admin
    .from('video_provider_settings')
    .select('provider, jitsi_server_url')
    .limit(1)
    .maybeSingle()

  const activeVideoProvider = videoSettings?.provider || 'webrtc'
  const localServerUrl =
    process.env.JITSI_SELF_HOSTED_URL ||
    process.env.JITSI_LOCAL_SERVER_URL ||
    videoSettings?.jitsi_server_url ||
    ''

  // Fetch real appointments data, active Redis rooms, active call sessions, and server health concurrently
  const [
    { count: totalVirtualCount },
    { count: completedVirtualCount },
    { data: virtualAppts },
    { data: activeCallSessions },
    isLocalHealthy,
    activeRedisRooms,
  ] = await Promise.all([
    admin
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .or('is_virtual.eq.true,modality.eq.videollamada'),
    admin
      .from('appointments')
      .select('*', { count: 'exact', head: true })
      .or('is_virtual.eq.true,modality.eq.videollamada')
      .eq('status', 'completed'),
    admin
      .from('appointments')
      .select('id, appointment_date, appointment_time, status, reason, duration, is_virtual, modality, vet_joined, owner_joined, created_at, updated_at, vet_id, pet_id, owner_id, pets(id, name, species, breed, owner_id)')
      .or('is_virtual.eq.true,modality.eq.videollamada')
      .order('created_at', { ascending: false })
      .limit(30),
    admin
      .from('call_sessions')
      .select('id, appointment_id, status, started_at, created_at')
      .in('status', ['ringing', 'active'])
      .order('created_at', { ascending: false }),
    activeVideoProvider === 'jitsi' && localServerUrl
      ? checkServerHealth(localServerUrl)
      : Promise.resolve(false),
    getActiveRedisRooms(),
  ])

  // Extract relevant profile IDs scoped strictly to the 30 recent appointments
  const profileIdSet = new Set<string>()
  for (const a of (virtualAppts ?? [])) {
    const pet = Array.isArray(a.pets) ? a.pets[0] : a.pets
    if (a.vet_id) profileIdSet.add(a.vet_id)
    if (a.owner_id) profileIdSet.add(a.owner_id)
    if (pet?.owner_id) profileIdSet.add(pet.owner_id)
  }

  const relevantProfileIds = Array.from(profileIdSet)
  const { data: profilesList } = relevantProfileIds.length > 0
    ? await admin
        .from('profiles')
        .select('id, user_id, full_name, specialty, avatar_url')
        .or(`id.in.(${relevantProfileIds.join(',')}),user_id.in.(${relevantProfileIds.join(',')})`)
    : { data: [] }

  // Build active sessions map (only sessions within the last 2 hours to avoid stale records)
  const activeSessionsMap = buildActiveSessionsMap(activeCallSessions ?? [])

  // Build profile lookup map
  const profileMap = new Map<string, { name: string; specialty?: string | null; avatar?: string | null }>()
  for (const p of (profilesList ?? [])) {
    const info = { name: p.full_name || 'Usuario', specialty: p.specialty, avatar: p.avatar_url }
    if (p.id) profileMap.set(p.id, info)
    if (p.user_id) profileMap.set(p.user_id, info)
  }

  // Map to VirtualSessionItem DTO with REAL telemetry and presence status
  const recentSessions: VirtualSessionItem[] = (virtualAppts ?? []).map((a) => {
    const pet = Array.isArray(a.pets) ? a.pets[0] : a.pets
    const vetInfo = a.vet_id ? profileMap.get(a.vet_id) : undefined
    const ownerId = a.owner_id || pet?.owner_id
    const ownerInfo = ownerId ? profileMap.get(ownerId) : undefined

    const vetName = vetInfo ? `Dr. ${vetInfo.name}` : 'Dr. Veterinario'
    const ownerName = ownerInfo ? ownerInfo.name : 'Tutor Registrado'

    // Determine exact presence status: ONLY active if there is an active session or redis room
    const roomSlug = `vetplatform-${a.id.replace(/-/g, '').slice(0, 16)}`
    const isRedisActive = activeRedisRooms.includes(roomSlug)
    const activeSession = activeSessionsMap.get(a.id)
    const isLiveNow = Boolean(activeSession || isRedisActive)

    const vetIn = isLiveNow ? !!a.vet_joined : false
    const ownerIn = isLiveNow ? !!a.owner_joined : false
    const isCompleted = a.status === 'completed'
    const isCancelled = a.status === 'cancelled'
    const isExpired = a.status === 'expired'

    let sessionStatus: VirtualSessionItem['status'] = 'scheduled'
    if (isLiveNow) {
      if (vetIn && ownerIn) {
        sessionStatus = 'active'
      } else if (vetIn && !ownerIn) {
        sessionStatus = 'waiting_owner'
      } else if (!vetIn && ownerIn) {
        sessionStatus = 'waiting_vet'
      } else {
        sessionStatus = 'active'
      }
    } else {
      if (isCompleted) {
        sessionStatus = 'completed'
      } else if (isCancelled) {
        sessionStatus = 'cancelled'
      } else if (isExpired) {
        sessionStatus = 'expired'
      } else {
        sessionStatus = 'scheduled'
      }
    }

    // Determine provider
    const isLocalRoom = isRedisActive || !process.env.FORCE_JAAS_FALLBACK
    const provider: 'local' | 'jaas' = isLocalRoom ? 'local' : 'jaas'

    // Calculate real duration
    let durationMinutes = a.duration || undefined
    if (isCompleted && a.created_at && a.updated_at) {
      const startMs = new Date(a.created_at).getTime()
      const endMs = new Date(a.updated_at).getTime()
      const diffMins = Math.round((endMs - startMs) / (60 * 1000))
      if (diffMins > 0 && diffMins < 180) {
        durationMinutes = diffMins
      }
    }

    return {
      id: a.id,
      vetName,
      vetSpecialty: vetInfo?.specialty,
      petName: pet?.name || 'Mascota',
      breed: pet?.breed,
      ownerName,
      species: pet?.species || 'Canino',
      status: sessionStatus,
      vetJoined: vetIn,
      ownerJoined: ownerIn,
      provider,
      date: formatDate(a.appointment_date || a.created_at, 'short'),
      time: a.appointment_time || (a.created_at ? formatTime(a.created_at, { timeZone: 'Europe/Madrid' }) : '10:00'),
      durationMinutes,
      createdAt: a.created_at,
    }
  })

  const activeRoomsCount = recentSessions.filter(
    s => s.status === 'active' || s.status === 'waiting_owner' || s.status === 'waiting_vet'
  ).length

  const infraStatus: InfraStatus = {
    localJitsiUrl: localServerUrl || 'Deshabilitado (WebRTC activo)',
    isLocalOnline: isLocalHealthy,
    maxCapacity: parseInt(process.env.MAX_LOCAL_JITSI_ROOMS || '150', 10),
    activeLocalCalls: activeRoomsCount,
    jaasReady: !!process.env.JITSI_JAAS_APP_ID,
    livekitOnline: Boolean(
      process.env.VOICE_ASSISTANT_ENABLED === 'true' &&
      process.env.LIVEKIT_URL &&
      process.env.LIVEKIT_API_KEY &&
      process.env.LIVEKIT_API_SECRET
    ),
  }

  return (
    <AdminLayout userName={profile.full_name || 'Super Admin'}>
      <div className="adm-pg min-h-[calc(100vh-60px)] py-6 px-4 sm:px-8 bg-slate-50/50">
        <TelemedicineMonitorClient
          totalVirtualAppointments={totalVirtualCount ?? 0}
          completedVirtualAppointments={completedVirtualCount ?? 0}
          recentSessions={recentSessions}
          activeRoomsCount={activeRoomsCount}
          infraStatus={infraStatus}
        />
      </div>
    </AdminLayout>
  )
}
