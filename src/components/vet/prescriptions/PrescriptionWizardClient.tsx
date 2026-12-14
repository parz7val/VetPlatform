'use client'

import React, { useState, useEffect, useRef } from 'react'
import { AlertCircle, X, Save, RotateCcw } from 'lucide-react'
import { PetSummary, VetProfile, TreatmentData, GeneratedRx } from './types'
import StepperHeader from './StepperHeader'
import TreatmentStep1 from './TreatmentStep1'
import GenerateStep2 from './GenerateStep2'
import ReviewStep3 from './ReviewStep3'
import PublishStep4 from './PublishStep4'

import { useVetPets } from '@/components/vet/providers/VetDataContext'
import { addDaysToDateString, getLocalDateString } from '@/lib/utils/time'

function addDays(isoDate: string, days: number): string {
  return addDaysToDateString(isoDate, days)
}

function generatePrescriptions(treatment: TreatmentData): GeneratedRx[] {
  const totalDays = parseInt(treatment.totalDurationDays, 10) || 30
  const packSizeMatch = treatment.presentation.match(/(\d+)/)
  const packSize = packSizeMatch ? parseInt(packSizeMatch[1], 10) : 28
  const count = Math.ceil(totalDays / packSize)
  const rxList: GeneratedRx[] = []
  for (let i = 0; i < count; i++) {
    const from = addDays(treatment.startDate, i * packSize)
    const pillFrom = i * packSize + 1
    const pillTo = Math.min((i + 1) * packSize, totalDays)
    rxList.push({
      number: i + 1,
      availableFrom: from,
      pillRange: `${pillFrom} de ${pillTo}`,
      dose: `${treatment.dosePerTake} ${treatment.doseUnit}`,
      pauta: `${treatment.frequency} (${treatment.schedulePauta})`,
      status: 'Borrador',
    })
  }
  return rxList
}

export default function PrescriptionWizardClient({
  initialPet,
  initialVet,
  petsList: serverPetsList,
  requestedPetId,
  petNotFoundWarning,
}: {
  initialPet: PetSummary
  initialVet: VetProfile
  petsList: PetSummary[]
  requestedPetId?: string
  petNotFoundWarning?: boolean
}) {
  const [currentStep, setCurrentStep] = useState(1)
  const [pet, setPet] = useState<PetSummary>(initialPet)
  const [vet] = useState<VetProfile>(initialVet)
  const [petsList, setPetsList] = useState<PetSummary[]>(serverPetsList)
  const [showWarning, setShowWarning] = useState(!!petNotFoundWarning)
  const [draftRestored, setDraftRestored] = useState(false)

  const [t, setT] = useState<TreatmentData>({
    petId: initialPet.id,
    startDate: getLocalDateString(new Date(), 'Europe/Madrid'),
    route: 'Oral',
    medicationName: 'Boltin 2,5 mg comprimidos',
    presentation: 'Caja de 28 comprimidos',
    dosePerTake: '1',
    doseUnit: 'comprimido',
    frequency: 'Cada 24 horas',
    schedulePauta: 'Desayuno',
    totalDurationDays: '365',
    durationUnit: 'días',
    observations: 'Tomar con el desayuno',
  })

  const [rxList, setRxList] = useState<GeneratedRx[]>([])
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const isInitialMountRef = useRef(true)
  const userHasModifiedRef = useRef(false)

  // 1. AUTO-LOAD PERSISTED DRAFT FROM LOCALSTORAGE ON MOUNT
  useEffect(() => {
    if (typeof window !== 'undefined' && initialPet?.id) {
      const draftKey = `vet_rx_draft_${initialPet.id}`
      const saved = localStorage.getItem(draftKey)
      if (saved) {
        try {
          const parsed = JSON.parse(saved)
          // Only restore if draft was modified by user or progressed past step 1
          if (parsed.currentStep && parsed.currentStep >= 1 && parsed.currentStep < 4 && (parsed.isModified || parsed.currentStep > 1)) {
            if (parsed.t) setT(parsed.t)
            setCurrentStep(parsed.currentStep)
            if (parsed.rxList && Array.isArray(parsed.rxList)) setRxList(parsed.rxList)
            setDraftRestored(true)
            userHasModifiedRef.current = true
          } else {
            // Clean up stale or unmodified initial drafts
            localStorage.removeItem(draftKey)
          }
        } catch {
          localStorage.removeItem(draftKey)
        }
      }
    }
  }, [initialPet?.id])

  // 2. AUTO-SAVE DRAFT TO LOCALSTORAGE ON STATE CHANGE (for active edits in wizard)
  useEffect(() => {
    if (isInitialMountRef.current) {
      isInitialMountRef.current = false
      return
    }

    if (typeof window !== 'undefined' && pet?.id && currentStep >= 1 && currentStep < 4) {
      const draftKey = `vet_rx_draft_${pet.id}`
      if (userHasModifiedRef.current || currentStep > 1) {
        localStorage.setItem(
          draftKey,
          JSON.stringify({
            t,
            currentStep,
            rxList,
            isModified: true,
            updatedAt: new Date().toISOString(),
          })
        )
      }
    }
  }, [t, currentStep, rxList, pet?.id])

  // 3. CLEAR DRAFT ON PUBLISH (STEP 4)
  useEffect(() => {
    if (typeof window !== 'undefined' && pet?.id && currentStep === 4) {
      const draftKey = `vet_rx_draft_${pet.id}`
      localStorage.removeItem(draftKey)
    }
  }, [currentStep, pet?.id])

  const prevInitialPetIdRef = useRef(initialPet?.id)

  // Sync initialPet only if server prop actually changes across renders
  useEffect(() => {
    if (initialPet?.id && prevInitialPetIdRef.current !== initialPet.id) {
      prevInitialPetIdRef.current = initialPet.id
      setPet(initialPet)
      setT((prev) => ({ ...prev, petId: initialPet.id }))
    }

    if (petNotFoundWarning) {
      setShowWarning(true)
    }
  }, [initialPet, petNotFoundWarning])

  const { pets: contextPets } = useVetPets()

  useEffect(() => {
    if (contextPets && contextPets.length > 0) {
      setPetsList((prev) => {
        const map = new Map<string, PetSummary>()
        prev.forEach((p) => map.set(p.id, p))
        contextPets.forEach((p: any) => {
          map.set(p.id, {
            id: p.id,
            name: p.name,
            species: p.species,
            breed: p.breed ?? null,
            birth_date: p.birth_date ?? null,
            weight: p.weight ? Number(p.weight) : null,
            sex: p.sex ?? null,
            microchip: p.microchip ?? null,
            photo_url: p.photo_url ?? null,
            owner_id: p.owner_id ?? p.owner?.id ?? null,
            owner: p.owner
              ? {
                  id: p.owner.id ?? p.owner_id ?? null,
                  full_name: p.owner.full_name ?? null,
                  email: p.owner.email ?? null,
                  phone: p.owner.phone ?? null,
                  avatar_url: p.owner.avatar_url ?? null,
                }
              : null,
          })
        })
        return Array.from(map.values())
      })
    }
  }, [contextPets])

  const handleSetT: React.Dispatch<React.SetStateAction<TreatmentData>> = (action) => {
    userHasModifiedRef.current = true
    setT(action)
  }

  const handleDiscardDraft = () => {
    userHasModifiedRef.current = false
    if (typeof window !== 'undefined') {
      if (pet?.id) localStorage.removeItem(`vet_rx_draft_${pet.id}`)
      if (initialPet?.id) localStorage.removeItem(`vet_rx_draft_${initialPet.id}`)
    }
    setDraftRestored(false)
    setCurrentStep(1)
    setT({
      petId: pet.id,
      startDate: getLocalDateString(new Date(), 'Europe/Madrid'),
      route: 'Oral',
      medicationName: 'Boltin 2,5 mg comprimidos',
      presentation: 'Caja de 28 comprimidos',
      dosePerTake: '1',
      doseUnit: 'comprimido',
      frequency: 'Cada 24 horas',
      schedulePauta: 'Desayuno',
      totalDurationDays: '365',
      durationUnit: 'días',
      observations: 'Tomar con el desayuno',
    })
    setRxList([])
  }

  const handlePetChange = (newPet: PetSummary) => {
    userHasModifiedRef.current = true
    setPet(newPet)
    setT((prev) => ({ ...prev, petId: newPet.id }))
    setShowWarning(false)

    if (typeof window !== 'undefined') {
      window.history.replaceState(
        null,
        '',
        `/vet/pets/${newPet.id}/prescriptions/new`
      )
    }
  }

  const handleNextToStep2 = () => {
    const generated = generatePrescriptions(t)
    setRxList(generated)
    setCurrentStep(2)
  }

  const handleNextToStep3 = () => {
    setCurrentStep(3)
  }

  const handleSignAndPublish = async () => {
    if (!pet) return
    setSubmitting(true)
    setError('')

    const medication = {
      name: `${t.medicationName} (${t.presentation})`,
      dose: `${t.dosePerTake} ${t.doseUnit}`,
      frequency: `${t.frequency} (${t.schedulePauta})`,
      duration: `${t.totalDurationDays} ${t.durationUnit}`,
      route: t.route,
    }

    try {
      const res = await fetch('/api/vet/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pet_id: pet.id,
          medications: [medication],
          diet_instructions: null,
          general_notes: t.observations || null,
        }),
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'Error al guardar la receta')
        setSubmitting(false)
        return
      }

      // Clear persisted draft upon successful publishing
      if (typeof window !== 'undefined') {
        if (pet?.id) localStorage.removeItem(`vet_rx_draft_${pet.id}`)
        if (initialPet?.id) localStorage.removeItem(`vet_rx_draft_${initialPet.id}`)
      }

      setCurrentStep(4)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error de conexión'
      setError(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleReset = () => {
    setCurrentStep(1)
    setT({
      petId: pet.id,
      startDate: getLocalDateString(new Date(), 'Europe/Madrid'),
      route: 'Oral',
      medicationName: 'Boltin 2,5 mg comprimidos',
      presentation: 'Caja de 28 comprimidos',
      dosePerTake: '1',
      doseUnit: 'comprimido',
      frequency: 'Cada 24 horas',
      schedulePauta: 'Desayuno',
      totalDurationDays: '365',
      durationUnit: 'días',
      observations: 'Tomar con el desayuno',
    })
    setRxList([])
  }

  return (
    <div className="max-w-7xl mx-auto p-3.5 sm:p-5 md:p-6 space-y-5 sm:space-y-6 animate-in fade-in duration-200">
      {/* Draft Restored Banner */}
      {draftRestored && currentStep < 4 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-center justify-between gap-3 text-emerald-900 shadow-xs">
          <div className="flex items-center gap-2.5">
            <Save size={16} className="text-emerald-600 shrink-0" />
            <p className="text-xs font-bold m-0">
              Borrador restaurado automáticamente de tu sesión anterior.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDiscardDraft}
              className="flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-white border border-emerald-200 hover:bg-emerald-100/60 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw size={12} />
              <span>Reiniciar borrador</span>
            </button>
            <button
              type="button"
              onClick={() => setDraftRestored(false)}
              className="text-emerald-600 hover:text-emerald-800 p-1.5 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
              title="Cerrar aviso"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Warning banner if requested pet ID from URL does not exist */}
      {showWarning && requestedPetId && (
        <div className="bg-rose-50 border border-rose-200/90 rounded-2xl p-4 flex items-start justify-between gap-3 text-rose-800 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertCircle size={18} className="text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-bold text-rose-900 m-0">
                Aviso: Paciente cargado
              </p>
              <p className="text-[11.5px] text-rose-700 font-medium m-0 mt-0.5 leading-relaxed">
                Se ha cargado a <strong>{pet.name}</strong>. Puedes seleccionar cualquier otra mascota en la lista de perfiles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowWarning(false)}
            className="text-rose-500 hover:text-rose-700 p-1 rounded-lg transition-colors cursor-pointer border-none bg-transparent"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Global header */}
      <div className="space-y-4">
        <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
          Nueva receta electrónica veterinaria
        </h1>
        <div className="bg-white border border-slate-200/90 rounded-2xl px-4 py-3 shadow-xs">
          <StepperHeader current={currentStep} />
        </div>
      </div>

      {currentStep === 1 && (
        <TreatmentStep1
          t={t}
          setT={handleSetT}
          pet={pet}
          setPet={handlePetChange}
          petsList={petsList}
          vet={vet}
          onNext={handleNextToStep2}
          loadingPet={false}
        />
      )}

      {currentStep === 2 && (
        <GenerateStep2
          t={t}
          pet={pet}
          rxList={rxList}
          onBack={() => setCurrentStep(1)}
          onNext={handleNextToStep3}
        />
      )}

      {currentStep === 3 && (
        <ReviewStep3
          t={t}
          pet={pet}
          rxList={rxList}
          vet={vet}
          onBack={() => setCurrentStep(2)}
          onSign={handleSignAndPublish}
          submitting={submitting}
          error={error}
        />
      )}

      {currentStep === 4 && (
        <PublishStep4
          t={t}
          pet={pet}
          rxList={rxList}
          vet={vet}
          onReset={handleReset}
        />
      )}
    </div>
  )
}
