import { useState, useEffect } from 'react'
import type { MedicalService } from '../booking-logic'

export function useBookingServices(
  vetId: string | null,
  isVaccineBooking: boolean,
  initialReason?: string,
  chosenModality?: 'presencial' | 'videollamada' | null,
  initialServiceId?: string | null
) {
  const [services, setServices] = useState<MedicalService[]>([])
  const [selectedServices, setSelectedServices] = useState<MedicalService[]>([])
  const [loadingServices, setLoadingServices] = useState(false)
  const [isVaccineServiceMissing, setIsVaccineServiceMissing] = useState(false)
  const [serviceError, setServiceError] = useState<string | null>(null)

  useEffect(() => {
    if (!vetId) {
      setServices([])
      setSelectedServices([])
      setIsVaccineServiceMissing(false)
      setServiceError(null)
      return
    }

    let active = true
    setLoadingServices(true)
    setServices([])
    setServiceError(null)

    fetch(`/api/owner/vet-services?vetId=${vetId}`)
      .then(async r => {
        if (!r.ok) {
          const errJson = await r.json().catch(() => ({}))
          throw new Error(errJson.error || 'Error al cargar servicios')
        }
        return r.json()
      })
      .then(data => {
        if (!active) return
        const list: MedicalService[] = data.services || []
        setServices(list)

        // Si se especificó un servicio por su ID en los parámetros iniciales
        const initialTargetService = initialServiceId ? list.find(s => s.id === initialServiceId) : null

        if (initialTargetService) {
          setSelectedServices([initialTargetService])
          setIsVaccineServiceMissing(false)
        } else if (isVaccineBooking) {
          const matchingService = list.find(s =>
            s.is_active !== false && (
              s.name.toLowerCase().includes('vacuna') ||
              s.name.toLowerCase().includes('inmuniz') ||
              (s.description && (
                s.description.toLowerCase().includes('vacuna') ||
                s.description.toLowerCase().includes('inmuniz')
              ))
            )
          )
          if (matchingService) {
            setSelectedServices([matchingService])
            setIsVaccineServiceMissing(false)
          } else {
            setIsVaccineServiceMissing(true)
          }
        } else {
          setIsVaccineServiceMissing(false)
          // Auto-seleccionar primer servicio activo compatible con la modalidad del agendamiento
          const compatibleService = list.find(s => {
            if (s.is_active === false) return false
            if (chosenModality === 'videollamada') return s.modality === 'videollamada' || s.modality === 'ambas'
            if (chosenModality === 'presencial') return s.modality === 'presencial' || s.modality === 'ambas'
            return true
          }) || list.find(s => s.is_active !== false) || list[0]

          if (compatibleService) {
            setSelectedServices([compatibleService])
          }
        }
      })
      .catch(err => {
        if (active) {
          setServiceError(err.message || 'Error al cargar el catálogo de servicios')
        }
      })
      .finally(() => {
        if (active) setLoadingServices(false)
      })

    return () => {
      active = false
    }
  }, [vetId, isVaccineBooking, initialReason, chosenModality, initialServiceId])

  return {
    services,
    selectedServices,
    setSelectedServices,
    loadingServices,
    isVaccineServiceMissing,
    setIsVaccineServiceMissing,
    serviceError
  }
}
