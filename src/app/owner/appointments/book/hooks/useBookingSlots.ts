import { useState, useEffect } from 'react'
import type { Slot } from '../booking-logic'

export function useBookingSlots(
  vetId: string | null,
  selectedDate: string | null,
  appointmentType: 'programada' | 'inmediata'
) {
  const [slots, setSlots] = useState<Slot[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotError, setSlotError] = useState<string | null>(null)

  useEffect(() => {
    if (!vetId || !selectedDate || appointmentType === 'inmediata') {
      setSlots([])
      setSlotError(null)
      return
    }

    let active = true
    setSlots([])
    setLoadingSlots(true)
    setSlotError(null)

    fetch(`/api/appointments/slots?vetId=${vetId}&date=${selectedDate}`)
      .then(async r => {
        if (!r.ok) {
          const errJson = await r.json().catch(() => ({}))
          throw new Error(errJson.error || 'Error al cargar los horarios')
        }
        return r.json()
      })
      .then((data: { slots?: Slot[] }) => {
        if (active) {
          setSlots(data.slots ?? [])
        }
      })
      .catch(err => {
        if (active) {
          setSlotError(err.message || 'Error al cargar los horarios disponibles')
        }
      })
      .finally(() => {
        if (active) setLoadingSlots(false)
      })

    return () => {
      active = false
    }
  }, [vetId, selectedDate, appointmentType])

  return { slots, loadingSlots, slotError }
}
