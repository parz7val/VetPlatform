import type { Medication } from '@/types'
import { parseSafeDate } from '@/lib/utils/date'

/**
 * Calculates the expiration date of a prescription based on its creation date
 * and the maximum duration of its prescribed medications.
 * Falls back to 30 days if no medications exist or their durations cannot be parsed.
 */
export function getPrescriptionExpiryDate(createdAtStr: string, medications: Medication[]): Date {
  const createdDate = parseSafeDate(createdAtStr) || new Date()
  let maxDays = 30 // Default fallback duration (30 days)
  
  if (medications && medications.length > 0) {
    let foundDuration = false
    let calculatedMaxDays = 0
    
    for (const med of medications) {
      if (!med.duration) continue
      const cleaned = med.duration.toLowerCase().trim()
      // Extract numbers
      const match = cleaned.match(/(\d+)/)
      if (match) {
        const num = parseInt(match[1], 10)
        let days = num
        if (/\b(mes|meses|month|months)\b/.test(cleaned)) {
          days = num * 30
        } else if (/\b(semana|semanas|sem|week|weeks)\b/.test(cleaned)) {
          days = num * 7
        } else if (/\b(a[ñn]o|a[ñn]os|year|years)\b/.test(cleaned)) {
          days = num * 365
        } else if (/\b(d[ií]a|d[ií]as|day|days)\b/.test(cleaned)) {
          days = num
        }
        calculatedMaxDays = Math.max(calculatedMaxDays, days)
        foundDuration = true
      }
    }
    
    if (foundDuration && calculatedMaxDays > 0) {
      maxDays = calculatedMaxDays
    }
  }
  
  const expiryDate = new Date(createdDate.getTime())
  expiryDate.setDate(expiryDate.getDate() + maxDays)
  expiryDate.setHours(23, 59, 59, 999)
  return expiryDate
}
