'use client'

import { useState, useCallback, useMemo, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { AgendaAppointment, AgendaView, PatientDetail } from '../types'
import { todayIso } from '../utils'

/** Maps AgendaAppointment → PatientDetail for the side panel */
export function toPatientDetail(appt: AgendaAppointment): PatientDetail {
  return {
    id: appt.petId,
    name: appt.petName,
    ownerId: appt.ownerId,
    ownerName: appt.ownerName,
    ownerEmail: appt.ownerEmail,
    ownerAvatarUrl: appt.ownerAvatarUrl,
    species: appt.petSpecies,
    photoUrl: appt.petPhotoUrl,
    status: appt.status,
    appointmentType: appt.appointmentType,
    startTime: appt.startTime,
    durationMinutes: appt.durationMinutes,
    isVirtual: appt.isVirtual,
    modality: appt.modality,
    reason: appt.reason,
    insurance: null,
    appointmentId: appt.id,
    date: appt.date,
  }
}

export function useAgendaState(
  appointments: AgendaAppointment[],
  initialView: AgendaView = 'day',
  initialDate?: string
) {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [view, setView] = useState<AgendaView>(initialView)
  const [currentDate, setCurrentDate] = useState<string>(initialDate ?? '')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string | null>(null)

  useEffect(() => {
    if (!currentDate) {
      setCurrentDate(todayIso())
    }
  }, [currentDate, initialDate])

  const pushParams = useCallback(
    (nextView: AgendaView, nextDate: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('view', nextView)
      params.set('date', nextDate)
      window.history.replaceState(null, '', `/vet/appointments?${params.toString()}`)
    },
    [searchParams]
  )

  const handleViewChange = useCallback(
    (v: AgendaView) => {
      setView(v)
      pushParams(v, currentDate)
    },
    [currentDate, pushParams]
  )

  const handleDateChange = useCallback(
    (d: string) => {
      setCurrentDate(d)
      pushParams(view, d)
    },
    [view, pushParams]
  )

  const selectedAppointment = useMemo(
    () => appointments.find((a) => a.id === selectedId) ?? null,
    [appointments, selectedId]
  )

  const handleSelectAppointment = useCallback((appt: AgendaAppointment) => {
    setSelectedId((prev) => (prev === appt.id ? null : appt.id))
  }, [])

  const handleClosePanel = useCallback(() => setSelectedId(null), [])

  const handleNewAppointmentSuccess = useCallback(() => {
    router.refresh()
  }, [router])

  const applyFilter = useCallback(
    (appts: AgendaAppointment[]) => {
      if (!statusFilter) return appts
      if (statusFilter === 'pasadas')
        return appts.filter((a) => ['cancelled', 'expired'].includes(a.status))
      if (statusFilter === 'completed') return appts.filter((a) => a.status === 'completed')
      if (statusFilter === 'confirmed') return appts.filter((a) => a.status === 'confirmed')
      if (statusFilter === 'pending') return appts.filter((a) => a.status === 'pending')
      return appts
    },
    [statusFilter]
  )

  // 1. Day View filtering
  const dayAppointments = useMemo(
    () => applyFilter(appointments.filter((a) => a.date === currentDate)),
    [appointments, currentDate, applyFilter]
  )

  // 2. Week View filtering (Monday to Sunday around currentDate)
  const weekDays = useMemo(() => {
    if (!currentDate) return []
    const base = new Date(currentDate + 'T12:00:00')
    if (isNaN(base.getTime())) return []
    const dayOfWeek = base.getDay() // 0 = Sun, 1 = Mon, etc.
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
    const monday = new Date(base.getTime() + diffToMonday * 86400000)

    return Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(monday.getTime() + i * 86400000)
      const ry = d.getFullYear()
      const rm = String(d.getMonth() + 1).padStart(2, '0')
      const rd = String(d.getDate()).padStart(2, '0')
      return `${ry}-${rm}-${rd}`
    })
  }, [currentDate])

  const weekAppointments = useMemo(() => {
    return applyFilter(appointments.filter((a) => weekDays.includes(a.date)))
  }, [appointments, weekDays, applyFilter])

  // 3. Month View filtering
  const monthCells = useMemo(() => {
    if (!currentDate) return []
    const baseDate = new Date(currentDate + 'T12:00:00')
    if (isNaN(baseDate.getTime())) return []
    const year = baseDate.getFullYear()
    const month = baseDate.getMonth()

    const firstDayOfWeek = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()

    const cells: (string | null)[] = []
    for (let i = 0; i < firstDayOfWeek; i++) {
      cells.push(null)
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const padDay = String(d).padStart(2, '0')
      const padMonth = String(month + 1).padStart(2, '0')
      cells.push(`${year}-${padMonth}-${padDay}`)
    }
    return cells
  }, [currentDate])

  const monthAppointments = useMemo(() => {
    if (!currentDate) return []
    const baseDate = new Date(currentDate + 'T12:00:00')
    if (isNaN(baseDate.getTime())) return []
    const year = baseDate.getFullYear()
    const month = String(baseDate.getMonth() + 1).padStart(2, '0')
    const prefix = `${year}-${month}`
    return applyFilter(appointments.filter((a) => a.date.startsWith(prefix)))
  }, [appointments, currentDate, applyFilter])

  // 4. Metrics for summary panel
  const unfilteredMonthAppointments = useMemo(() => {
    if (!currentDate) return []
    const baseDate = new Date(currentDate + 'T12:00:00')
    if (isNaN(baseDate.getTime())) return []
    const year = baseDate.getFullYear()
    const month = String(baseDate.getMonth() + 1).padStart(2, '0')
    const prefix = `${year}-${month}`
    return appointments.filter((a) => a.date.startsWith(prefix))
  }, [appointments, currentDate])

  const metrics = useMemo(() => {
    const total = unfilteredMonthAppointments.length
    const pending = unfilteredMonthAppointments.filter((a) => a.status === 'pending').length
    const confirmed = unfilteredMonthAppointments.filter((a) => a.status === 'confirmed').length
    const completed = unfilteredMonthAppointments.filter((a) => a.status === 'completed').length
    const pasadas = unfilteredMonthAppointments.filter((a) =>
      ['cancelled', 'expired'].includes(a.status)
    ).length
    return { total, pending, confirmed, completed, pasadas }
  }, [unfilteredMonthAppointments])

  const handleSelectMonthDay = useCallback(
    (cellDate: string) => {
      setCurrentDate(cellDate)
      pushParams('day', cellDate)
      setView('day')
    },
    [pushParams]
  )

  return {
    view,
    currentDate,
    selectedId,
    showModal,
    setShowModal,
    statusFilter,
    setStatusFilter,
    selectedAppointment,
    dayAppointments,
    weekDays,
    weekAppointments,
    monthCells,
    monthAppointments,
    metrics,
    handleViewChange,
    handleDateChange,
    handleSelectAppointment,
    handleClosePanel,
    handleNewAppointmentSuccess,
    handleSelectMonthDay,
  }
}
