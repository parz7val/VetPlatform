'use client'

import React, { useState, useEffect } from 'react'
import { requestTutorAccessAction } from '@/app/actions/patients'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'
import { Calendar, UserCheck, AlertTriangle, UserPlus, CheckCircle, Loader2, User, Clock } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'

interface AppointmentRecord {
  id: string
  appointment_date: string
  appointment_time: string
  reason: string
  appointment_type: string | null
  status: string
  pet_id: string
  owner_id: string
  pets: {
    id: string
    name: string
    species: string
    breed: string | null
  } | null
  profiles: {
    id: string
    full_name: string
    email: string
  } | null
}

export default function RecentAppointmentsWidget() {
  const [appointments, setAppointments] = useState<AppointmentRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Map to track request status for each appointment card by owner_id or appointment ID
  const [actionsStatus, setActionsStatus] = useState<Record<string, 'sending' | 'sent' | 'already_sent' | 'error'>>({})

  const fetchAppointments = async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/vet/appointments/recent-unlinked')
      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Error al cargar las citas')
      }
      setAppointments(data.appointments || [])
    } catch (err: any) {
      console.error('Fetch unlinked appointments error:', err)
      setError(err.message || 'Error al conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchAppointments()
  }, [])

  const handleRequestAccess = async (apptId: string, ownerId: string) => {
    setActionsStatus(prev => ({ ...prev, [apptId]: 'sending' }))

    try {
      const res = await requestTutorAccessAction(ownerId)

      if (!res.success) {
        throw new Error(res.error || 'Error al solicitar acceso')
      }

      if (res.alreadySent) {
        setActionsStatus(prev => ({ ...prev, [apptId]: 'already_sent' }))
        return
      }

      setActionsStatus(prev => ({ ...prev, [apptId]: 'sent' }))
    } catch (err) {
      console.error('Request access from appointment error:', err)
      setActionsStatus(prev => ({ ...prev, [apptId]: 'error' }))
    }
  }

  const getUrgencyStyles = (appt: AppointmentRecord) => {
    const isImmediate = appt.appointment_type === 'inmediata'
    if (isImmediate) {
      return {
        bg: 'bg-red-50/40 border-red-100 hover:bg-red-50/60',
        text: 'text-red-850',
        badge: (
          <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-red-100/60 text-red-700 border border-red-200">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            Emergencia
          </span>
        )
      }
    }
    return {
      bg: 'bg-amber-50/40 border-amber-100 hover:bg-amber-50/60',
      text: 'text-amber-850',
      badge: (
        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100/60 text-amber-700 border border-amber-200">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          Sin vincular
        </span>
      )
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 py-6">
        <div className="flex items-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin text-vp-coral" />
          <p className="text-sm text-gray-500 font-medium">Buscando citas recientes...</p>
        </div>
        <div className="space-y-3">
          {[1, 2].map(n => (
            <Skeleton key={n} className="h-28 rounded-2xl border" style={{ borderColor: 'var(--vp-border)' }} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <Calendar className="w-5 h-5 text-vp-coral" />
          Historial de Vinculación Rápida
        </h2>
        <p className="text-xs text-gray-500 mt-1">Citas de las últimas 24-48 horas con pacientes no vinculados a tu clínica o urgencias.</p>
      </div>

      {error && (
        <div className="text-sm p-3 rounded-lg flex items-center gap-2 bg-red-50 text-red-800 border border-red-100">
          <span>{error}</span>
        </div>
      )}

      {appointments.length === 0 ? (
        <EmptyState
          icon={UserCheck}
          title="Sin citas pendientes de vinculación"
          description="Todas las mascotas de consultas recientes ya están enlazadas a tu clínica."
          variant="dashed"
        />
      ) : (
        <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
          {appointments.map(appt => {
            const styles = getUrgencyStyles(appt)
            const action = actionsStatus[appt.id]
            const petName = appt.pets?.name || 'Mascota'
            const ownerName = appt.profiles?.full_name || 'Tutor Desconocido'

            return (
              <div
                key={appt.id}
                className={`border rounded-2xl p-4 transition ${styles.bg}`}
                style={{ borderColor: 'var(--vp-border)' }}
              >
                <div className="flex justify-between items-start mb-3">
                  {styles.badge}
                  <div className="flex items-center gap-1 text-[11px] text-gray-500 font-medium">
                    <Clock size={12} className="text-gray-400" />
                    {new Date(`${appt.appointment_date}T${appt.appointment_time}`).toLocaleDateString('es-ES', {
                      day: 'numeric',
                      month: 'short',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-gray-900 flex items-center gap-2">
                    <PetSpeciesSVG species={appt.pets?.species || 'other'} size={16} />
                    {petName}
                    <span className="text-xs font-normal text-gray-500">
                      ({appt.pets?.breed || (appt.pets?.species === 'dog' ? 'Perro' : appt.pets?.species === 'cat' ? 'Gato' : 'Mascota')})
                    </span>
                  </p>
                  
                  <p className="text-xs text-gray-600 flex items-center gap-1.5">
                    <User size={13} className="text-gray-400" />
                    Tutor: <span className="font-semibold text-gray-800">{ownerName}</span>
                  </p>
                  
                  <p className="text-xs text-gray-500 line-clamp-2 italic bg-white/40 p-2 rounded-lg border border-gray-100/50 mt-1">
                    Motivo: "{appt.reason}"
                  </p>
                </div>

                <div className="mt-3 pt-3 border-t border-dashed border-gray-200/60">
                  {action === 'sent' ? (
                    <div className="text-[11px] flex items-center gap-1.5 text-emerald-700 font-bold bg-emerald-50/50 p-2 rounded-xl border border-emerald-100">
                      <CheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                      <span>Solicitud enviada al tutor</span>
                    </div>
                  ) : action === 'already_sent' ? (
                    <div className="text-[11px] flex items-center gap-1.5 text-amber-700 font-bold bg-amber-50/50 p-2 rounded-xl border border-amber-100">
                      <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
                      <span>Solicitud ya enviada anteriormente</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRequestAccess(appt.id, appt.owner_id)}
                      disabled={action === 'sending'}
                      className="btn-vp w-full py-2 rounded-xl font-bold flex items-center justify-center gap-2 text-xs text-white bg-vp-coral hover:bg-vp-coral-dark disabled:opacity-50 transition"
                    >
                      {action === 'sending' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <UserPlus className="w-3.5 h-3.5" />
                      )}
                      Vincular a perfil (Solicitar Acceso)
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
