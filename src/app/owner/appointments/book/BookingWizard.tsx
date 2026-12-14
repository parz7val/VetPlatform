'use client'

import React from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, Sparkles, X } from 'lucide-react'
import type { PetOption } from '@/types/appointment-flow'

import { useBookingState } from './hooks/useBookingState'
import { useVetData } from './hooks/useVetData'
import { useBookingServices } from './hooks/useBookingServices'
import { useBookingSlots } from './hooks/useBookingSlots'
import { useVetNetwork } from './hooks/useVetNetwork'

import AddPetModal, { type CreatedPet } from '@/components/owner/pets/AddPetModal'

import { Step1Welcome } from './steps/Step1Welcome'
import { Step2Pet } from './steps/Step2Pet'
import { Step3Type } from './steps/Step3Type'
import { Step4Modality } from './steps/Step4Modality'
import { Step5Vet } from './steps/Step5Vet'
import { Step6Services } from './steps/Step6Services'
import { Step7Schedule } from './steps/Step7Schedule'
import { Step8Confirm } from './steps/Step8Confirm'
import { Step9Payment } from './steps/Step9Payment'
import { calculateNextSelectedServices } from './booking-logic'

export interface BookingWizardProps {
  ownerPets: PetOption[]
  tutorProfile?: {
    full_name?: string | null
    avatar_url?: string | null
    is_tester?: boolean
  } | null
  initialVetId: string | null
  initialServiceId?: string | null
  initialPetId?: string | null
  initialStep?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9
  initialType?: 'programada' | 'inmediata'
  initialReschedule?: string | null
  initialReason?: string
}

export default function BookingWizard(props: BookingWizardProps) {
  const { state, actions } = useBookingState(props)

  const [petsList, setPetsList] = React.useState<PetOption[]>(props.ownerPets)
  const [isAddPetModalOpen, setIsAddPetModalOpen] = React.useState(false)

  React.useEffect(() => {
    setPetsList(props.ownerPets)
  }, [props.ownerPets])

  const handlePetAdded = (newPet: CreatedPet) => {
    const newPetOption: PetOption = {
      id: newPet.id,
      name: newPet.name,
      species: newPet.species,
      photo_url: null,
      clinics: [],
      assigned_vet_id: null,
    }
    setPetsList(prev => [...prev, newPetOption])
    actions.setSelectedPetId(newPet.id)
    setIsAddPetModalOpen(false)
  }

  const { vetProfile, vetSchedules, loadingVet, vetError } = useVetData(state.vetId)
  const {
    services,
    selectedServices,
    setSelectedServices,
    loadingServices,
    isVaccineServiceMissing,
    serviceError
  } = useBookingServices(state.vetId, state.isVaccineBooking, props.initialReason, state.modality, props.initialServiceId)

  const { slots, loadingSlots, slotError } = useBookingSlots(state.vetId, state.selectedDate, state.appointmentType)
  const { vetNetwork, networkError } = useVetNetwork(state.step)

  const selectedPet = petsList.find(p => p.id === state.selectedPetId)
  const totalDuration = selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0)
  const totalPrice = selectedServices.reduce((sum, s) => sum + Number(s.price), 0)

  // Modalities offered by the veterinarian (permissive while loading to avoid flickering)
  const vetHasPresencial = loadingServices || services.some(s => s.is_active !== false && (s.modality === 'presencial' || s.modality === 'ambas'))
  const vetHasVideollamada = loadingServices || services.some(s => s.is_active !== false && (s.modality === 'videollamada' || s.modality === 'ambas'))

  const activeError = state.errorMsg || vetError || serviceError || slotError || networkError

  return (
    <div className="bg-white rounded-3xl border border-slate-100 shadow-md p-6 md:p-8 max-w-2xl mx-auto space-y-6 relative overflow-hidden">
      {/* ── HEADER WIZARD ── */}
      <div className="flex items-center justify-between border-b border-slate-50 pb-5">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400">
            {state.initialReschedule ? 'Reprogramación' : 'Agendamiento Virtual'}
          </span>
          <h1 className="text-xl font-extrabold text-slate-800" style={{ fontFamily: 'var(--vp-font-display)' }}>
            {state.initialReschedule ? 'Reprogramar Cita' : 'Nueva Cita Médica'}
          </h1>
        </div>
        <div className="flex items-center gap-1.5 bg-slate-50 px-3 py-1 rounded-full text-xs font-bold text-slate-500">
          {state.isVaccineBooking ? (
            <>
              <span>Paso {state.step <= 5 ? 1 : state.step === 6 ? 1 : state.step === 7 ? 2 : state.step === 8 ? 3 : 4} de 4</span>
              <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              <span className="text-slate-400 font-semibold">
                {state.step <= 5 ? 'Veterinario' : state.step === 6 ? 'Servicios' : state.step === 7 ? 'Horario' : state.step === 8 ? 'Confirmar' : 'Pago'}
              </span>
            </>
          ) : (
            <>
              <span>Paso {state.step} de 9</span>
              <div className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              <span className="text-slate-400 font-semibold">
                {state.step === 1 ? 'Inicio' : state.step === 2 ? 'Mascota' : state.step === 3 ? 'Atención' : state.step === 4 ? 'Modalidad' : state.step === 5 ? 'Veterinario' : state.step === 6 ? 'Servicios' : state.step === 7 ? 'Horario' : state.step === 8 ? 'Confirmar' : 'Pago'}
              </span>
            </>
          )}
        </div>
      </div>

      {/* ── ERROR DISPLAY ── */}
      {activeError && (
        <div className="bg-rose-50 border border-rose-100 text-rose-800 p-4 rounded-2xl text-xs font-semibold flex items-start gap-2.5 animate-in fade-in slide-in-from-top-2">
          <AlertCircle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <span>{activeError}</span>
        </div>
      )}

      {/* ── STEP CONTENT ── */}
      <div className="min-h-[280px]">
        {state.step === 1 && (
          <Step1Welcome onShowManual={() => actions.setShowManual(true)} />
        )}

        {state.step === 2 && (
          <Step2Pet
            ownerPets={petsList}
            selectedPetId={state.selectedPetId}
            initialVetId={props.initialVetId}
            onSelectPet={(petId, assignedVetId) => {
              actions.setSelectedPetId(petId)
              actions.setVetId(assignedVetId ?? null)
            }}
            onOpenAddPetModal={() => setIsAddPetModalOpen(true)}
          />
        )}

        {state.step === 3 && (
          <Step3Type
            appointmentType={state.appointmentType}
            vetHasVideollamada={vetHasVideollamada}
            onSelectType={actions.setAppointmentType}
          />
        )}

        {state.step === 4 && (
          <Step4Modality
            modality={state.modality}
            vetHasPresencial={vetHasPresencial}
            vetHasVideollamada={vetHasVideollamada}
            onSelectModality={actions.setModality}
          />
        )}

        {state.step === 5 && (
          <Step5Vet
            vetId={state.vetId}
            vetProfile={vetProfile}
            vetNetwork={vetNetwork}
            loadingVet={loadingVet}
            showNetworkVets={state.showNetworkVets}
            selectedPet={selectedPet}
            appointmentType={state.appointmentType}
            reason={state.reason}
            onSelectVet={(id) => actions.setVetId(id)}
            onToggleShowNetwork={actions.setShowNetworkVets}
          />
        )}

        {state.step === 6 && (
          <Step6Services
            services={services}
            selectedServices={selectedServices}
            loadingServices={loadingServices}
            isVaccineServiceMissing={isVaccineServiceMissing}
            vetProfile={vetProfile}
            vetSchedules={vetSchedules}
            vetId={state.vetId}
            selectedPet={selectedPet}
            reason={state.reason}
            ownerState={state.ownerState}
            chosenModality={state.modality}
            onToggleService={(service) => {
              setSelectedServices(prev => calculateNextSelectedServices(service, prev))
            }}
            onSelectServicesDirectly={setSelectedServices}
            onSelectOtherVet={() => {
              actions.setVetId(null)
              actions.setShowNetworkVets(true)
              actions.setStep(5)
            }}
          />
        )}

        {state.step === 7 && (
          <Step7Schedule
            vetProfile={vetProfile}
            vetSchedules={vetSchedules}
            selectedDate={state.selectedDate}
            selectedTime={state.selectedTime}
            slots={slots}
            loadingSlots={loadingSlots}
            totalDuration={totalDuration}
            selectedServices={selectedServices}
            onSelectDate={(d) => {
              actions.setSelectedDate(d)
              actions.setSelectedTime(null)
            }}
            onSelectTime={actions.setSelectedTime}
          />
        )}

        {state.step === 8 && (
          <Step8Confirm
            selectedPet={selectedPet}
            vetProfile={vetProfile}
            appointmentType={state.appointmentType}
            modality={state.modality}
            selectedDate={state.selectedDate}
            selectedTime={state.selectedTime}
            selectedServices={selectedServices}
            reason={state.reason}
            isPending={state.isPending}
            initialReschedule={props.initialReschedule}
            onReasonChange={actions.setReason}
            onConfirmBooking={() => actions.handleConfirmBooking(selectedServices)}
          />
        )}

        {state.step === 9 && (
          <Step9Payment
            appointmentId={state.createdAppointmentId}
            selectedPet={selectedPet ?? null}
            tutorProfile={props.tutorProfile}
            vetProfile={vetProfile}
            selectedDate={state.selectedDate}
            selectedTime={state.selectedTime}
            selectedServices={selectedServices}
            paymentConfirmed={state.paymentConfirmed}
            isProcessingPayment={state.isProcessingPayment}
            totalPrice={totalPrice}
            onConfirmPayment={actions.handleExecutePayment}
            onPaymentSuccess={actions.handlePaymentSuccess}
            onCancelReservation={async () => {
              await actions.cancelPendingReservation('Cancelada por el tutor desde la pasarela de pago')
              actions.setStep(8)
            }}
          />
        )}
      </div>

      {/* ── FOOTER WIZARD NAV ── */}
      <div className="flex items-center justify-between pt-5 border-t border-slate-100">
        <button
          type="button"
          onClick={actions.handleBackStep}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-50 border border-slate-200 transition-all cursor-pointer"
        >
          <ChevronLeft size={14} />
          <span>Atrás</span>
        </button>

        {state.step < 8 && (
          <button
            type="button"
            onClick={actions.handleNextStep}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-vp-coral hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer shadow-xs"
          >
            <span>Siguiente</span>
            <ChevronRight size={14} />
          </button>
        )}
      </div>

      {/* ── MODAL MANUAL DE AGENDAMIENTO ── */}
      {state.showManual && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[85vh]">
            <div className="p-5 border-b border-slate-50 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2 text-vp-coral">
                <Sparkles size={16} />
                <span className="font-extrabold text-sm tracking-wide text-slate-800" style={{ fontFamily: 'var(--vp-font-display)' }}>
                  Manual de Agendamiento
                </span>
              </div>
              <button
                type="button"
                onClick={() => actions.setShowManual(false)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 transition-colors flex items-center justify-center border-none cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto flex-1 p-6 space-y-6 text-xs text-slate-600 leading-relaxed">
              <div className="space-y-2">
                <h3 className="font-bold text-slate-800 text-sm">¡Bienvenido al Manual de Agendamiento!</h3>
                <p>
                  Esta guía te ayudará a comprender los pasos necesarios para agendar de forma exitosa y segura la atención médica de tu mascota en la plataforma VetPlatform.
                </p>
              </div>

              <div className="space-y-4">
                <h4 className="font-extrabold text-slate-700 uppercase tracking-wider text-[10px]">Los 9 Pasos del Asistente</h4>
                <div className="space-y-3">
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">1</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Inicio</span>
                      <p>Pantalla de bienvenida que resume los beneficios y modalidades disponibles.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">2</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Mascota</span>
                      <p>Selecciona a cuál de tus mascotas deseas agendarle la cita.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">3</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Tipo de Cita (Atención)</span>
                      <p>
                        <strong>Programar Cita</strong>: Agenda a futuro con fecha y hora específicas.<br />
                        <strong>Llamada Inmediata (Hoy)</strong>: Consulta virtual rápida de atención inmediata.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">4</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Modalidad</span>
                      <p>Decide si prefieres atención presencial en clínica o videoconsulta virtual.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">5</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Veterinario</span>
                      <p>Elige al profesional. Puedes seleccionar a tu Veterinario de Cabecera o ver otros veterinarios verificados de tu red.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">6</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Servicios</span>
                      <p>Elige una o varias prestaciones médicas del catálogo del veterinario seleccionado.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">7</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Horario</span>
                      <p>Selecciona el día y turno disponible para citas programadas.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">8</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Confirmación y Motivo</span>
                      <p>Revisa el resumen final e indica el motivo de la consulta.</p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <div className="w-5 h-5 bg-vp-coral-soft/50 text-vp-coral rounded-full flex items-center justify-center font-bold shrink-0">9</div>
                    <div>
                      <span className="font-bold text-slate-800 block">Pasarela de Pago</span>
                      <p>Completa el pago del importe total de forma 100% segura.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL AGREGAR NUEVA MASCOTA ── */}
      <AddPetModal
        isOpen={isAddPetModalOpen}
        onClose={() => setIsAddPetModalOpen(false)}
        onSuccess={handlePetAdded}
      />
    </div>
  )
}
