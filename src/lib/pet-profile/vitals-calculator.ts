/**
 * Vitals & Medical Alert Pure Calculations
 *
 * Módulo de funciones puras para calcular constantes vitales, tendencias de peso,
 * estados de temperatura/FC/FR y alertas de vacunas/recetas de una mascota.
 *
 * Completamente aislado de React para permitir pruebas unitarias 100% puras.
 */

import type { VaccineRows } from '@/types'
import type { VitalRecord } from '@/components/vet/pets/VitalsCharts'
import { formatDate as formatUtilDate, parseSafeDate } from '@/lib/utils/date'
import { addDaysToDateString, getLocalDateString } from '@/lib/utils/time'

// Format Helper
export const formatDate = (dateStr: string) => {
  if (!dateStr) return '—'
  const parsed = parseSafeDate(dateStr)
  if (!parsed) return dateStr
  return formatUtilDate(parsed, 'medium', dateStr)
}

export function getAgeLabel(birthDate: string, now: Date | string = new Date()): string {
  const birth = parseSafeDate(birthDate)
  if (!birth) return 'Edad desconocida'
  const nowDate = typeof now === 'string' ? parseSafeDate(now) : now
  if (!nowDate || isNaN(nowDate.getTime())) return 'Edad desconocida'
  const months = (nowDate.getFullYear() - birth.getFullYear()) * 12 + (nowDate.getMonth() - birth.getMonth())
  if (months < 0) return '0 meses'
  if (months < 12) return `${months} meses`
  return `${Math.floor(months / 12)} años`
}

export function calculateVitalsHistory(records: any[]): VitalRecord[] {
  const fromRecords = records.map(r => {
    const exam = (r.physical_exam ?? {}) as any
    return {
      date: r.visit_date,
      weight: exam.weight ? parseFloat(exam.weight) : null,
      temperature: exam.temperature ? parseFloat(exam.temperature) : null,
      heart_rate: exam.heart_rate ? parseInt(exam.heart_rate) : null,
      respiratory_rate: exam.respiratory_rate ? parseInt(exam.respiratory_rate) : null,
      notes: exam.other || r.reason || 'Normal'
    }
  }).filter(v => v.weight || v.temperature || v.heart_rate || v.respiratory_rate) as VitalRecord[]

  if (fromRecords.length === 0) {
    return []
  }
  return fromRecords
}

export function calculateWeightTrend(vitalsHistory: VitalRecord[]) {
  if (vitalsHistory.length < 2) return null
  const cur = vitalsHistory[0].weight
  const prev = vitalsHistory[1].weight
  if (cur === null || prev === null) return null
  const diff = cur - prev
  return {
    value: diff,
    label: diff > 0 ? `+${diff.toFixed(1)} kg` : `${diff.toFixed(1)} kg`,
    isIncrease: diff > 0,
    isDecrease: diff < 0
  }
}

export function evaluateVitalsStatus(currentVitals: Partial<VitalRecord>, species: string) {
  const isCat = species === 'cat'
  const temp = currentVitals.temperature
  const fc = currentVitals.heart_rate
  const fr = currentVitals.respiratory_rate

  let tempStatus = 'Normal'
  let tempColor = 'text-slate-400'
  if (temp !== null && temp !== undefined) {
    const minTemp = isCat ? 38.0 : 37.5
    const maxTemp = 39.2
    if (temp < minTemp) {
      tempStatus = 'Baja'
      tempColor = 'text-blue-500 font-bold'
    } else if (temp > maxTemp) {
      tempStatus = 'Fiebre'
      tempColor = 'text-red-500 font-bold bg-red-50 px-1 py-0.5 rounded'
    } else {
      tempStatus = 'Normal'
      tempColor = 'text-slate-455 font-semibold'
    }
  }

  let fcStatus = 'Normal'
  let fcColor = 'text-slate-400'
  if (fc !== null && fc !== undefined) {
    const minFc = isCat ? 140 : 60
    const maxFc = isCat ? 220 : 140
    if (fc < minFc) {
      fcStatus = 'Bradi.'
      fcColor = 'text-blue-500 font-bold'
    } else if (fc > maxFc) {
      fcStatus = 'Taqui.'
      fcColor = 'text-red-500 font-bold bg-red-50 px-1 py-0.5 rounded'
    } else {
      fcStatus = 'Normal'
      fcColor = 'text-slate-455 font-semibold'
    }
  }

  let frStatus = 'Normal'
  let frColor = 'text-slate-400'
  if (fr !== null && fr !== undefined) {
    const minFr = isCat ? 20 : 10
    const maxFr = 30
    if (fr < minFr) {
      frStatus = 'Baja'
      frColor = 'text-blue-500 font-bold'
    } else if (fr > maxFr) {
      frStatus = 'Alta'
      frColor = 'text-red-500 font-bold bg-red-50 px-1 py-0.5 rounded'
    } else {
      frStatus = 'Normal'
      frColor = 'text-slate-455 font-semibold'
    }
  }

  return {
    temp: { label: tempStatus, style: tempColor },
    fc: { label: fcStatus, style: fcColor },
    fr: { label: frStatus, style: frColor }
  }
}

export function generateDynamicAlerts(
  vaccineRows: VaccineRows,
  activePrescriptions: any[],
  nowTime: number
) {
  const alerts: any[] = []

  // 1. Vaccine alerts
  const allVaccines = [...vaccineRows.obligatory, ...vaccineRows.recommended]
  allVaccines.forEach(v => {
    if (v.status === 'overdue') {
      alerts.push({
        id: `vac-overdue-${v.name}`,
        type: 'vaccine',
        title: `Vacuna de ${v.name} vencida`,
        date: v.nextDate ? formatDate(v.nextDate) : 'Pendiente',
        severity: 'danger',
        icon: 'alert-triangle'
      })
    } else if (v.status === 'upcoming') {
      alerts.push({
        id: `vac-upcoming-${v.name}`,
        type: 'vaccine',
        title: `Vacuna de ${v.name} por vencer`,
        date: v.nextDate ? formatDate(v.nextDate) : '',
        severity: 'warning',
        icon: 'alert-circle'
      })
    } else if (v.status === 'pending') {
      alerts.push({
        id: `vac-pending-${v.name}`,
        type: 'vaccine',
        title: `Vacuna de ${v.name} no registrada`,
        date: 'Pendiente',
        severity: 'info',
        icon: 'alert-circle'
      })
    }
  })

  // 2. Active Prescription Alerts
  activePrescriptions.forEach(p => {
    p.medications?.forEach((m: any) => {
      if (m.duration) {
        const durationMatch = m.duration.match(/(\d+)\s*d/i)
        if (durationMatch) {
          const days = parseInt(durationMatch[1])
          const createdDate = new Date(p.created_at)
          const endDateMs = createdDate.getTime() + days * 24 * 60 * 60 * 1000
          const diffTime = endDateMs - nowTime
          const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
          if (daysRemaining > 0 && daysRemaining <= 7) {
            const endDateStr = addDaysToDateString(
              getLocalDateString(createdDate, 'Europe/Madrid'),
              days
            )
            alerts.push({
              id: `rx-ending-${p.id}-${m.name}`,
              type: 'prescription',
              title: `Finaliza pronto: ${m.name}`,
              date: formatDate(endDateStr),
              severity: 'warning',
              icon: 'activity'
            })
          }
        }
      }
    })
  })

  return alerts
}
