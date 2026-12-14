import { useState, useEffect, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { createAppointment, rescheduleAppointmentAction, cancelAppointmentAction } from '@/app/actions/appointments'
import { bookingPayloadSchema, buildBookingConfirmDTO } from '../booking-schema'
import type { PetOption } from '@/types/appointment-flow'
import type { MedicalService } from '../booking-logic'

export interface UseBookingStateProps {
  ownerPets: PetOption[]
  initialVetId: string | null
  initialServiceId?: string | null
  initialPetId?: string | null
  initialStep?: number
  initialType?: 'programada' | 'inmediata'
  initialReschedule?: string | null
  initialReason?: string
}

export function useBookingState(props: UseBookingStateProps) {
  const router = useRouter()
  const supabase = createClient()
  const [isPending, startTransition] = useTransition()
  const isSubmittingRef = useRef(false)

  const [isVaccineBooking] = useState(() => {
    return props.initialReason?.toLowerCase().startsWith('vacuna') ?? false
  })

  const [step, setStep] = useState<number>(() => {
    if (isVaccineBooking && props.initialPetId) {
      return 6
    }
    return props.initialStep ?? 1
  })

  const [selectedPetId, setSelectedPetId] = useState<string | null>(props.initialPetId ?? null)
  const [vetId, setVetId] = useState<string | null>(props.initialVetId)
  const [appointmentType, setAppointmentType] = useState<'programada' | 'inmediata'>(() => {
    if (isVaccineBooking) return 'programada'
    return props.initialType ?? 'programada'
  })
  const [modality, setModality] = useState<'presencial' | 'videollamada' | null>(() => {
    if (isVaccineBooking) return 'presencial'
    return null
  })

  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [selectedTime, setSelectedTime] = useState<string | null>(null)
  const [paymentConfirmed, setPaymentConfirmed] = useState(false)
  const [paymentMethod, setPaymentMethod] = useState<'stripe' | 'bizum' | 'bypass'>('stripe')
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)
  const [createdAppointmentId, setCreatedAppointmentId] = useState<string | null>(null)
  const [showNetworkVets, setShowNetworkVets] = useState(false)
  const [showManual, setShowManual] = useState(false)

  const [reason, setReason] = useState(props.initialReason ?? '')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [ownerState, setOwnerState] = useState<string | null>(null)
  const [hasMounted, setHasMounted] = useState(false)

  useEffect(() => {
    setHasMounted(true)
  }, [])

  const createdAppointmentIdRef = useRef<string | null>(null)
  useEffect(() => {
    createdAppointmentIdRef.current = createdAppointmentId
  }, [createdAppointmentId])

  const prevParamsRef = useRef({ selectedDate, selectedTime, selectedPetId, vetId })

  // Auto-invalidador y cancelación de cita previa no pagada ante cambios de fecha/hora/mascota/vet
  useEffect(() => {
    if (hasMounted) {
      const prev = prevParamsRef.current
      const hasParamChanged =
        prev.selectedDate !== selectedDate ||
        prev.selectedTime !== selectedTime ||
        prev.selectedPetId !== selectedPetId ||
        prev.vetId !== vetId

      prevParamsRef.current = { selectedDate, selectedTime, selectedPetId, vetId }

      if (hasParamChanged) {
        setPaymentConfirmed(false)
        setErrorMsg(null)
        if (createdAppointmentIdRef.current) {
          const staleId = createdAppointmentIdRef.current
          createdAppointmentIdRef.current = null
          setCreatedAppointmentId(null)
          void cancelAppointmentAction(staleId, 'Reemplazada por cambio de parámetros en el asistente').catch(err => {
            console.error('[useBookingState] Error cancelando cita previa invalidada:', err)
          })
        }
      }
    }
  }, [selectedDate, selectedTime, selectedPetId, vetId, hasMounted])

  // Obtener estado del propietario
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        supabase
          .from('profiles')
          .select('state')
          .eq('user_id', user.id)
          .single()
          .then(({ data }) => {
            if (data && data.state) {
              setOwnerState(data.state)
            }
          })
      }
    })
  }, [supabase])

  // Rehidratación desde sessionStorage
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('bookingWizardState')
      if (saved) {
        const parsed = JSON.parse(saved)
        const savedIsVaccine = parsed.reason?.toLowerCase().startsWith('vacuna') === true
        if (savedIsVaccine !== isVaccineBooking) return

        if (props.initialStep === 1 && parsed.step) {
          if (isVaccineBooking && parsed.step < 5) {
            setStep(6)
          } else if (parsed.step >= 9) {
            setStep(8)
          } else {
            setStep(parsed.step)
          }
        }
        if (!props.initialPetId && parsed.selectedPetId) setSelectedPetId(parsed.selectedPetId)
        if (!props.initialVetId && parsed.vetId) setVetId(parsed.vetId)
        if (parsed.appointmentType) setAppointmentType(parsed.appointmentType)
        if (parsed.modality) setModality(parsed.modality)
        if (!props.initialReason && parsed.reason) setReason(parsed.reason)
        if (parsed.selectedDate) setSelectedDate(parsed.selectedDate)
        if (parsed.selectedTime) setSelectedTime(parsed.selectedTime)
        if (parsed.paymentConfirmed) setPaymentConfirmed(parsed.paymentConfirmed)
      }
    } catch { }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Persistir en sessionStorage
  useEffect(() => {
    sessionStorage.setItem('bookingWizardState', JSON.stringify({
      step, selectedPetId, vetId, appointmentType, modality, reason,
      selectedDate, selectedTime, paymentConfirmed
    }))
  }, [step, selectedPetId, vetId, appointmentType, modality, reason, selectedDate, selectedTime, paymentConfirmed])

  // Cargar vetId por defecto si la mascota tiene vet asignado y no viene vet por URL
  useEffect(() => {
    if (props.initialPetId && !props.initialVetId) {
      const pet = props.ownerPets.find(p => p.id === props.initialPetId)
      if (pet?.assigned_vet_id) {
        setVetId(pet.assigned_vet_id)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleNextStep = () => {
    setErrorMsg(null)
    if (step === 1) return setStep(2)
    if (step === 2) {
      if (!selectedPetId) return setErrorMsg('Debes seleccionar una mascota para continuar.')
      return setStep(3)
    }
    if (step === 3) {
      if (appointmentType === 'inmediata') {
        setModality('videollamada')
        return setStep(5)
      }
      return setStep(4)
    }
    if (step === 4) {
      if (!modality) return setErrorMsg('Debes especificar la modalidad de la cita.')
      return setStep(5)
    }
    if (step === 5) {
      if (!vetId) return setErrorMsg('Debes seleccionar un veterinario para continuar.')
      return setStep(6)
    }
    if (step === 6) {
      if (appointmentType === 'inmediata') {
        const now = new Date()
        const y = now.getFullYear()
        const m = String(now.getMonth() + 1).padStart(2, '0')
        const d = String(now.getDate()).padStart(2, '0')
        setSelectedDate(`${y}-${m}-${d}`)
        setSelectedTime(`${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`)
        return setStep(8)
      }
      return setStep(7)
    }
    if (step === 7) {
      if (!selectedDate || !selectedTime) return setErrorMsg('Debes seleccionar una fecha y hora válidas.')
      return setStep(8)
    }
    if (step === 8) {
      if (!paymentConfirmed) return setErrorMsg('Debes completar el pago para continuar.')
      return setStep(9)
    }
  }

  const handleExecutePayment = (method: 'stripe' | 'bizum' | 'bypass' = 'stripe') => {
    setErrorMsg(null)
    setPaymentMethod(method)
    setIsProcessingPayment(true)
    setTimeout(() => {
      setIsProcessingPayment(false)
      setPaymentConfirmed(true)
      setErrorMsg(null)
      setStep(9)
    }, 450)
  }

  const handleBackStep = () => {
    setErrorMsg(null)
    setPaymentConfirmed(false)
    if (isVaccineBooking && step <= 5) {
      router.push(`/owner/pets/${selectedPetId || props.initialPetId}`)
      return
    }
    if (isVaccineBooking && step === 6) {
      return setStep(5)
    }
    if (step === 9 && appointmentType === 'inmediata') {
      return setStep(8)
    }
    if (step === 8 && appointmentType === 'inmediata') {
      return setStep(6)
    }
    if (step === 5 && appointmentType === 'inmediata') {
      return setStep(3)
    }
    setStep(prev => Math.max(1, prev - 1))
  }

  const handleConfirmBooking = (selectedServices: MedicalService[]) => {
    if (isSubmittingRef.current) return
    if (!selectedPetId) return setErrorMsg('Debes seleccionar una mascota.')
    if (!vetId) return setErrorMsg('Debes seleccionar un veterinario.')
    if (selectedServices.length === 0) return setErrorMsg('Debes seleccionar al menos un servicio médico.')
    if (appointmentType === 'programada' && (!selectedDate || !selectedTime)) {
      return setErrorMsg('Debes seleccionar fecha y hora.')
    }
    if (!reason.trim()) return setErrorMsg('Por favor, indica brevemente el motivo de la consulta.')

    isSubmittingRef.current = true
    setErrorMsg(null)

    startTransition(async () => {
      try {
        const now = new Date()
        const formatterDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', dateStyle: 'short' })
        const formatterTime = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', timeStyle: 'short' })
        const localDateStr = formatterDate.format(now)
        const localTimeStr = formatterTime.format(now).substring(0, 5)

        const finalDate = appointmentType === 'inmediata' ? localDateStr : selectedDate!
        const finalTime = appointmentType === 'inmediata' ? localTimeStr : selectedTime!
        // Reprogramación existente
        if (props.initialReschedule) {
          const res = await rescheduleAppointmentAction(props.initialReschedule, finalDate, finalTime)
          if (res.success) {
            sessionStorage.removeItem('bookingWizardState')
            router.push('/owner/appointments?rescheduled=true')
          } else {
            setErrorMsg(res.error || 'Ocurrió un error al reprogramar la cita.')
          }
          return
        }

        // Cancelar de forma preventiva cualquier cita previa no completada
        if (createdAppointmentId) {
          try {
            await cancelAppointmentAction(createdAppointmentId, 'Reemplazada por reconfiguración en el asistente')
          } catch (cancelErr) {
            console.warn('[handleConfirmBooking] Failed to cancel previous pending appointment:', cancelErr)
          }
          setCreatedAppointmentId(null)
        }

        // Nueva cita utilizando DTO Inmutable
        const dto = buildBookingConfirmDTO({
          petId: selectedPetId,
          vetId: vetId,
          appointmentDate: finalDate,
          appointmentTime: finalTime,
          reason,
          appointmentType,
          modality,
          services: selectedServices
        })

        const parseResult = bookingPayloadSchema.safeParse(dto)
        if (!parseResult.success) {
          const firstError = parseResult.error.issues[0]?.message || 'Datos de la cita inválidos.'
          return setErrorMsg(firstError)
        }

        const res = await createAppointment(parseResult.data)
        const createdApptId = (res as any).appointmentId || (res as any).data?.appointmentId
        if (!res.success || !createdApptId) {
          const rawErr = res.error || 'Ocurrió un error al agendar la cita.'
          return setErrorMsg(rawErr)
        }

        setCreatedAppointmentId(createdApptId)
        setStep(9)
      } catch (err: any) {
        console.error('[handleConfirmBooking] Error:', err)
        setErrorMsg('Ocurrió un error inesperado al procesar la cita. Por favor intenta nuevamente.')
      } finally {
        isSubmittingRef.current = false
      }
    })
  }

  const cancelPendingReservation = async (cancelReason = 'Cancelada por el tutor antes del pago') => {
    if (!createdAppointmentId) return
    const apptId = createdAppointmentId
    setCreatedAppointmentId(null)
    setPaymentConfirmed(false)
    try {
      await cancelAppointmentAction(apptId, cancelReason)
    } catch (err) {
      console.error('[cancelPendingReservation] Error al cancelar reserva:', err)
    }
  }

  const handlePaymentSuccess = () => {
    try {
      sessionStorage.removeItem('bookingWizardState')
    } catch {}
    if (createdAppointmentId) {
      router.push(`/owner/appointments?new=${createdAppointmentId}`)
    } else {
      router.push('/owner/appointments?new=true')
    }
  }

  return {
    state: {
      step,
      selectedPetId,
      vetId,
      appointmentType,
      modality,
      selectedDate,
      selectedTime,
      paymentConfirmed,
      paymentMethod,
      isProcessingPayment,
      createdAppointmentId,
      showNetworkVets,
      showManual,
      reason,
      errorMsg,
      ownerState,
      isVaccineBooking,
      isPending,
      initialReschedule: props.initialReschedule
    },
    actions: {
      setStep,
      setSelectedPetId,
      setVetId,
      setAppointmentType,
      setModality,
      setSelectedDate,
      setSelectedTime,
      setPaymentConfirmed,
      setIsProcessingPayment,
      setCreatedAppointmentId,
      setShowNetworkVets,
      setShowManual,
      setReason,
      setErrorMsg,
      handleNextStep,
      handleBackStep,
      handleConfirmBooking,
      handleExecutePayment,
      handlePaymentSuccess,
      cancelPendingReservation,
    }
  }
}
