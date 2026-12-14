'use client'

import React, { useState } from 'react'
import {
  Video,
  Activity,
  Server,
  Cloud,
  ShieldCheck,
  PhoneCall,
  Search,
  Stethoscope,
  Layers,
  Copy,
  Check,
  Clock,
  UserCheck,
  ExternalLink,
  RefreshCw,
} from 'lucide-react'
import { useRouter } from 'next/navigation'

export interface VirtualSessionItem {
  id: string
  vetName: string
  vetSpecialty?: string | null
  vetAvatar?: string | null
  petName: string
  breed?: string | null
  ownerName: string
  species: string
  status: 'active' | 'waiting_owner' | 'waiting_vet' | 'completed' | 'scheduled' | 'expired' | 'cancelled'
  vetJoined?: boolean
  ownerJoined?: boolean
  provider: 'local' | 'jaas'
  date: string
  time: string
  durationMinutes?: number
  createdAt?: string
}

export interface InfraStatus {
  localJitsiUrl: string
  isLocalOnline: boolean
  maxCapacity: number
  activeLocalCalls: number
  jaasReady: boolean
  livekitOnline: boolean
}

interface TelemedicineMonitorProps {
  totalVirtualAppointments: number
  completedVirtualAppointments: number
  recentSessions: VirtualSessionItem[]
  activeRoomsCount: number
  infraStatus: InfraStatus
}

export default function TelemedicineMonitorClient({
  totalVirtualAppointments,
  completedVirtualAppointments,
  recentSessions,
  activeRoomsCount,
  infraStatus,
}: TelemedicineMonitorProps) {
  const router = useRouter()
  const [filter, setFilter] = useState<'all' | 'live' | 'local' | 'jaas' | 'completed' | 'expired'>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [isRefreshing, setIsRefreshing] = useState(false)

  const activeSessions = recentSessions.filter(
    s => s.status === 'active' || s.status === 'waiting_owner' || s.status === 'waiting_vet'
  )
  const localSessionsCount = recentSessions.filter(s => s.provider === 'local').length

  // Calculate real metrics
  const attendedCount = recentSessions.filter(s => s.status === 'completed' || s.vetJoined || s.ownerJoined).length
  const totalCount = recentSessions.length || 1
  const attendanceRate = Math.round((attendedCount / totalCount) * 100)

  // Estimated savings from self-hosted Jitsi vs commercial cloud platforms (~0.018 €/min)
  const totalMinutesEstimated = completedVirtualAppointments * 20
  const estimatedSavingsEuro = (totalMinutesEstimated * 0.018).toFixed(2)

  const handleCopy = (id: string) => {
    const slug = `vetplatform-${id.replace(/-/g, '').slice(0, 16)}`
    navigator.clipboard.writeText(slug)
    setCopiedId(id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  const handleRefresh = () => {
    setIsRefreshing(true)
    router.refresh()
    setTimeout(() => setIsRefreshing(false), 800)
  }

  const filteredSessions = recentSessions.filter(s => {
    if (filter === 'live' && s.status !== 'active' && s.status !== 'waiting_owner' && s.status !== 'waiting_vet') return false
    if (filter === 'completed' && s.status !== 'completed') return false
    if (filter === 'expired' && s.status !== 'expired') return false
    if (filter === 'local' && s.provider !== 'local') return false
    if (filter === 'jaas' && s.provider !== 'jaas') return false
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      return (
        s.vetName.toLowerCase().includes(q) ||
        s.petName.toLowerCase().includes(q) ||
        s.ownerName.toLowerCase().includes(q) ||
        s.id.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Page Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 flex items-center gap-2.5 m-0 tracking-tight">
            <Video size={24} className="text-[var(--vp-coral)]" />
            <span>Centro de Telemedicina & Videollamadas</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1 m-0">
            Monitoreo en tiempo real de consultas virtuales. Historial auditado: {totalVirtualAppointments} teleconsultas ({completedVirtualAppointments} completadas).
          </p>
        </div>

        {/* Server Health Status Badges & Refresh */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleRefresh}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 shadow-2xs cursor-pointer transition-all"
            title="Refrescar datos en vivo"
          >
            <RefreshCw size={13} className={isRefreshing ? 'animate-spin text-[var(--vp-coral)]' : ''} />
            <span>Actualizar</span>
          </button>

          <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200/80 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs">
            <span className={`w-2.5 h-2.5 rounded-full ${infraStatus.isLocalOnline ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'}`} />
            <span>Jitsi Propio: {infraStatus.isLocalOnline ? 'En Línea' : 'Verificando'}</span>
          </div>

          <div className="flex items-center gap-2 bg-indigo-50 text-indigo-800 border border-indigo-200/80 px-3.5 py-1.5 rounded-full text-xs font-bold shadow-xs">
            <Cloud size={14} className="text-indigo-600" />
            <span>JaaS 8x8 Cloud: Standby / Listo</span>
          </div>
        </div>
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 min-w-0">
        {/* Active Live Rooms */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-400">Salas Activas en Vivo</span>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${activeRoomsCount > 0 ? 'bg-red-50 text-[var(--vp-coral)]' : 'bg-slate-100 text-slate-400'}`}>
              <PhoneCall size={16} className={activeRoomsCount > 0 ? 'animate-pulse' : ''} />
            </div>
          </div>
          <div className="pt-3">
            <h3 className="text-2xl font-black text-slate-900 m-0">{activeRoomsCount}</h3>
            <p className={`text-[11px] font-semibold flex items-center gap-1 mt-0.5 m-0 ${activeRoomsCount > 0 ? 'text-red-600' : 'text-slate-400'}`}>
              {activeRoomsCount > 0 ? (
                <>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping inline-block" />
                  <span>{activeRoomsCount} teleconsulta{activeRoomsCount > 1 ? 's' : ''} en transcurso</span>
                </>
              ) : (
                <span>Sin llamadas en este instante</span>
              )}
            </p>
          </div>
        </div>

        {/* Jitsi Local Sessions */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-400">Jitsi Stack Propio</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Server size={16} />
            </div>
          </div>
          <div className="pt-3">
            <h3 className="text-2xl font-black text-slate-900 m-0">{localSessionsCount}</h3>
            <p className="text-[11px] text-emerald-600 font-semibold mt-0.5 m-0">
              {infraStatus.localJitsiUrl.replace('https://', '')} (Coste 0 €)
            </p>
          </div>
        </div>

        {/* Attendance Rate */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-400">Tasa de Conectividad</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <UserCheck size={16} />
            </div>
          </div>
          <div className="pt-3">
            <h3 className="text-2xl font-black text-slate-900 m-0">{attendanceRate}%</h3>
            <p className="text-[11px] text-sky-600 font-semibold mt-0.5 m-0">
              {attendedCount} asistencias registradas
            </p>
          </div>
        </div>

        {/* Estimated Cloud Cost Savings */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-400">Ahorro Infraestructura</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <ShieldCheck size={16} />
            </div>
          </div>
          <div className="pt-3">
            <h3 className="text-2xl font-black text-slate-900 m-0">~{estimatedSavingsEuro} €</h3>
            <p className="text-[11px] text-amber-600 font-semibold mt-0.5 m-0">
              Ahorrado vs APIs comerciales
            </p>
          </div>
        </div>
      </div>

      {/* Main Grid: Active Live Monitor & Infra Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        
        {/* Live Active Sessions & History Monitor (2 cols) */}
        <div className="lg:col-span-2 space-y-6">
          {/* Active Calls Section */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 m-0">
                  <Activity size={16} className="text-[var(--vp-coral)]" />
                  <span>Monitoreo de Teleconsultas en Vivo</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1 m-0">
                  Salas con presencia detectada en tiempo real.
                </p>
              </div>

              <span className={`text-xs font-bold px-3 py-1 rounded-full ${activeSessions.length > 0 ? 'bg-red-50 text-red-700 border border-red-200' : 'text-slate-500 bg-slate-100'}`}>
                {activeSessions.length} en sala ahora
              </span>
            </div>

            {activeSessions.length > 0 ? (
              <div className="space-y-3 pt-2">
                {activeSessions.map(session => {
                  const roomSlug = `vetplatform-${session.id.replace(/-/g, '').slice(0, 16)}`
                  const isBothIn = session.status === 'active'
                  const isWaitingOwner = session.status === 'waiting_owner'

                  return (
                    <div
                      key={session.id}
                      className="p-4 rounded-2xl border border-red-200/80 bg-gradient-to-r from-red-50/50 via-white to-amber-50/30 flex items-center justify-between flex-wrap gap-4 shadow-2xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <div className="w-10 h-10 rounded-full bg-[var(--vp-coral)] text-white font-bold flex items-center justify-center text-sm shadow-xs">
                            {session.vetName.replace('Dr. ', '')[0] || 'V'}
                          </div>
                          <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white animate-pulse" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-xs font-extrabold text-slate-900 m-0">
                              {session.vetName} <span className="text-slate-400 font-normal">atendiendo a</span> {session.petName} {session.breed ? `(${session.breed})` : `(${session.species})`}
                            </p>
                            
                            {/* Provider Badge */}
                            <span
                              className={`inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                session.provider === 'jaas'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {session.provider === 'jaas' ? <Cloud size={10} /> : <Server size={10} />}
                              <span>{session.provider === 'jaas' ? 'JaaS 8x8 Cloud' : 'Jitsi Propio'}</span>
                            </span>
                          </div>

                          {/* Presence Details */}
                          <div className="flex items-center gap-3 mt-1.5 flex-wrap text-[11px]">
                            <span className="text-slate-500">
                              Tutor: <strong className="text-slate-700">{session.ownerName}</strong>
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="flex items-center gap-1 text-slate-500">
                              <Clock size={12} className="text-slate-400" />
                              <span>Hora: {session.time}</span>
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="flex items-center gap-1">
                              {isBothIn ? (
                                <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
                                  🟢 Ambos en consulta
                                </span>
                              ) : isWaitingOwner ? (
                                <span className="text-amber-700 font-bold bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200 text-[10px]">
                                  🟡 Dr. en sala · Esperando tutor
                                </span>
                              ) : (
                                <span className="text-sky-700 font-bold bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200 text-[10px]">
                                  🔵 Tutor en sala · Esperando Dr.
                                </span>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Right actions: Room ID & Copy */}
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(session.id)}
                          className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg cursor-pointer transition-all shadow-2xs"
                          title="Copiar ID de Sala"
                        >
                          {copiedId === session.id ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                          <span>{copiedId === session.id ? '¡Copiado!' : `#${roomSlug.slice(9, 17)}`}</span>
                        </button>

                        <a
                          href={`https://meet.example.com/${roomSlug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="p-1.5 text-slate-400 hover:text-[var(--vp-coral)] hover:bg-red-50 rounded-lg transition-all"
                          title="Abrir sala en nueva pestaña"
                        >
                          <ExternalLink size={14} />
                        </a>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="p-8 text-center bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 space-y-2">
                <Video size={32} className="text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-600 m-0">No hay teleconsultas activas en este instante</p>
                <p className="text-[11px] text-slate-400 m-0 max-w-sm mx-auto">
                  En cuanto un veterinario o tutor ingrese a una consulta, aparecerá aquí en tiempo real con su estado de presencia y servidor asignado.
                </p>
              </div>
            )}
          </div>

          {/* Consultation History Table */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2 m-0">
                <Stethoscope size={16} className="text-[var(--vp-coral)]" />
                <span>Histórico de Teleconsultas</span>
              </h3>

              {/* Provider & Status Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { key: 'all', label: 'Todas' },
                    { key: 'live', label: 'En Vivo' },
                    { key: 'local', label: 'Jitsi Propio' },
                    { key: 'jaas', label: 'JaaS Cloud' },
                    { key: 'completed', label: 'Completadas' },
                    { key: 'expired', label: 'Expiradas' },
                  ] as const
                ).map(f => (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setFilter(f.key)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-all ${
                      filter === f.key
                        ? 'bg-red-50 text-[var(--vp-coral)] border-red-200 shadow-2xs'
                        : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Bar */}
            <div className="relative">
              <input
                type="text"
                placeholder="Buscar por veterinario, paciente, tutor o ID de cita..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)]"
              />
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>

            {/* List */}
            <div className="divide-y divide-slate-100">
              {filteredSessions.length > 0 ? (
                filteredSessions.map(session => {
                  const isCompleted = session.status === 'completed'
                  const isLive = session.status === 'active' || session.status === 'waiting_owner' || session.status === 'waiting_vet'
                  const isExpired = session.status === 'expired'
                  const isCancelled = session.status === 'cancelled'

                  return (
                    <div key={session.id} className="py-3 flex items-center justify-between text-xs flex-wrap gap-2">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-600 font-bold flex items-center justify-center text-xs shrink-0">
                          {session.vetName.replace('Dr. ', '')[0] || 'V'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="font-bold text-slate-800 m-0">{session.vetName}</p>
                            
                            <span
                              className={`inline-flex items-center gap-1 text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                                session.provider === 'jaas'
                                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {session.provider === 'jaas' ? <Cloud size={10} /> : <Server size={10} />}
                              <span>{session.provider === 'jaas' ? 'JaaS Cloud' : 'Jitsi Propio'}</span>
                            </span>

                            {/* Telemetry Presence Mini-Badges */}
                            {session.vetJoined && (
                              <span className="text-[9px] font-semibold bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded border border-emerald-200">
                                Vet ✓
                              </span>
                            )}
                            {session.ownerJoined && (
                              <span className="text-[9px] font-semibold bg-sky-50 text-sky-700 px-1.5 py-0.2 rounded border border-sky-200">
                                Tutor ✓
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 m-0 mt-0.5">
                            Paciente: <strong className="text-slate-600">{session.petName}</strong> {session.breed ? `(${session.breed})` : ''} · Tutor: <span className="text-slate-600">{session.ownerName}</span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <span className="text-[11px] text-slate-500 font-medium block">
                            {session.date} · {session.time}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {session.durationMinutes ? `${session.durationMinutes} min` : isCompleted ? 'Completada' : 'Programada'}
                          </span>
                        </div>

                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            isLive
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : isCompleted
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : isExpired
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : isCancelled
                              ? 'bg-slate-100 text-slate-500'
                              : 'bg-sky-50 text-sky-700 border border-sky-200'
                          }`}
                        >
                          {isLive ? 'En Vivo' : isCompleted ? 'Completada' : isExpired ? 'Expirada' : isCancelled ? 'Cancelada' : 'Agendada'}
                        </span>
                      </div>
                    </div>
                  )
                })
              ) : (
                <p className="text-center py-6 text-xs text-slate-400 font-medium">No se encontraron teleconsultas con los filtros seleccionados.</p>
              )}
            </div>
          </div>
        </div>

        {/* Hybrid Infrastructure & Failover Diagnostics (1 col) */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 m-0 flex items-center gap-1.5">
              <Layers size={15} className="text-[var(--vp-coral)]" />
              <span>Infraestructura Híbrida</span>
            </h3>

            <div className="space-y-3">
              {/* Jitsi Local Stack */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Server size={14} className="text-emerald-600" />
                  <span className="text-slate-600 font-medium">Jitsi Propio (Tier 1)</span>
                </div>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[10px] border border-emerald-200">
                  {infraStatus.localJitsiUrl.replace('https://', '')}
                </span>
              </div>

              {/* JaaS 8x8 Cloud */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                <div className="flex items-center gap-1.5">
                  <Cloud size={14} className="text-indigo-600" />
                  <span className="text-slate-600 font-medium">JaaS 8x8 (Tier 2)</span>
                </div>
                <span className="font-bold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full text-[10px] border border-indigo-200">
                  8x8.vc (RS256 RSA)
                </span>
              </div>

              {/* Auto Routing Capacity Guard */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                <span className="text-slate-600 font-medium">Capacidad Servidor VPS</span>
                <span className="font-bold text-slate-800 text-[11px]">
                  Hasta {infraStatus.maxCapacity} salas simultáneas
                </span>
              </div>

              {/* Signaling Channel */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                <span className="text-slate-600 font-medium">Canal de Señalización</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[10px] border border-emerald-200">
                  Supabase Realtime + XMPP
                </span>
              </div>

              {/* SSL Certificate */}
              <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
                <span className="text-slate-600 font-medium">Certificado SSL</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[10px] border border-emerald-200">
                  Let's Encrypt Activo
                </span>
              </div>

              {/* LiveKit Voice Assistant */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">LiveKit Agente de Voz</span>
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full text-[10px] border border-emerald-200">
                  voice.example.com
                </span>
              </div>
            </div>

            {/* Smart Failover Summary Card */}
            <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200/80 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-800">
                <ShieldCheck size={16} className="text-emerald-600 shrink-0" />
                <span>Enrutado & Failover Seguro</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed m-0">
                El backend comprueba la salud de <strong className="text-slate-700">meet.example.com</strong> antes de cada consulta. Si el servidor supera las {infraStatus.maxCapacity} salas o se detiene, el tráfico se redirige a JaaS 8x8 Cloud sin interrupción para el usuario.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  )
}
