'use client'

import { useState, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import type { VetOnboardingData } from '@/types'
import StepSidebar from './StepSidebar'
import StepAccount from './StepAccount'
import StepProfessional from './StepProfessional'
import StepVerification from './StepVerification'
import StepDocumentation from './StepDocumentation'
import StepSummary from './StepSummary'
import StepPendingReview from './StepPendingReview'
import StepCompleteProfile from './StepCompleteProfile'
import StepSignature from './StepSignature'
import StepWelcome from './StepWelcome'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'

interface Props {
  initialStep: number
  initialData: Partial<VetOnboardingData>
}

function WizardContent({ initialStep, initialData }: Props) {
  const router = useRouter()
  const searchParams = useSearchParams()
  
  // Sincronizar estado inicial con URL (previene saltarse pasos bloqueados)
  const queryStep = parseInt(searchParams.get('step') || '0', 10)
  const startingStep = queryStep > 0 && queryStep <= initialStep ? queryStep : initialStep

  const [currentStep, setCurrentStep] = useState(startingStep)
  const [wizardData, setWizardData] = useState<Partial<VetOnboardingData>>(initialData)
  const [errorToast, setErrorToast] = useState<string | null>(null)

  // Local state governs step transitions after mount (avoid blind URL sync that could allow step bypass)

  const showError = (msg: string) => {
    setErrorToast(msg)
    setTimeout(() => setErrorToast(null), 5000)
  }

  const handleNext = (stepData: Partial<VetOnboardingData> = {}) => {
    setErrorToast(null)
    setWizardData(prev => ({ ...prev, ...stepData }))
    const nextStep = currentStep + 1
    setCurrentStep(nextStep)
    router.push(`?step=${nextStep}`, { scroll: false })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handleBack = () => {
    setErrorToast(null)
    // Clamp back navigation to initialStep so registered users never reach Step 1
    const prevStep = Math.max(initialStep, currentStep - 1)
    setCurrentStep(prevStep)
    router.push(`?step=${prevStep}`, { scroll: false })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const jumpToStep = (stepId: number) => {
    setErrorToast(null)
    setCurrentStep(stepId)
    router.push(`?step=${stepId}`, { scroll: false })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 sm:p-6 lg:p-8">
      {/* ── Main Modal Container ── */}
      <div className="w-full max-w-6xl bg-white rounded-3xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-gray-100 flex flex-col md:flex-row overflow-hidden min-h-[750px] relative">
        
        {/* Botón X superior derecho */}
        <button 
          onClick={() => router.push('/')}
          className="absolute top-6 right-6 text-gray-400 hover:text-gray-600 transition-colors z-20"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {/* ── Left Sidebar (Light / Clean Panel) ── */}
        <aside className="md:w-[320px] lg:w-[360px] shrink-0 border-r border-gray-100 p-8 md:p-10 flex flex-col bg-white z-10 relative">
          <div className="flex items-center gap-2 mb-12">
            <VetPlatformLogo size="sm" align="left" />
            <span className="text-gray-500 text-[13px] border-l border-gray-200 pl-2">Para Veterinarios</span>
          </div>
          
          <div className="flex-1">
            <StepSidebar currentStep={currentStep} />
          </div>
        </aside>

        {/* ── Right Content Form ── */}
        <main className="flex-1 relative flex flex-col bg-white overflow-y-auto">
          {/* Mobile Header */}
          <div className="md:hidden flex items-center justify-between p-6 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <VetPlatformLogo size="sm" align="left" />
            </div>
            <span className="text-sm font-medium text-gray-500">Paso {currentStep} de 9</span>
          </div>

          {/* Global Error Toast */}
          {errorToast && (
            <div className="absolute top-6 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 w-[90%] max-w-md shadow-lg">
              <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-xl flex items-start gap-3">
                <svg className="w-5 h-5 text-red-500 mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <div className="flex-1">
                  <h3 className="text-sm font-semibold text-red-900">Ha ocurrido un error</h3>
                  <p className="text-sm text-red-700 mt-1">{errorToast}</p>
                </div>
                <button onClick={() => setErrorToast(null)} className="text-red-500 hover:text-red-700 transition-colors">✕</button>
              </div>
            </div>
          )}

          <div className="flex-1 flex flex-col px-6 py-10 md:px-12 lg:px-16 w-full mx-auto">
            <div className="animate-in fade-in slide-in-from-bottom-4 duration-500 w-full max-w-[850px] mx-auto h-full flex flex-col">
              {currentStep === 1 && <StepAccount onNext={handleNext} onError={showError} />}
              {currentStep === 2 && <StepProfessional initialData={wizardData} onNext={handleNext} onBack={handleBack} onError={showError} />}
              {currentStep === 3 && <StepVerification initialData={wizardData} onNext={handleNext} onBack={handleBack} onError={showError} />}
              {currentStep === 4 && <StepDocumentation initialData={wizardData} onNext={handleNext} onBack={handleBack} onError={showError} />}
              {currentStep === 5 && <StepSummary initialData={wizardData} onNext={() => handleNext()} onBack={handleBack} onError={showError} onEditSection={jumpToStep} />}
              {currentStep === 6 && <StepPendingReview onNext={() => handleNext()} />}
              {currentStep === 7 && <StepCompleteProfile initialData={wizardData} onNext={handleNext} onError={showError} />}
              {currentStep === 8 && <StepSignature initialData={wizardData} onNext={handleNext} onBack={handleBack} onError={showError} />}
              {currentStep === 9 && <StepWelcome />}
            </div>
          </div>
        </main>
      </div>
    </div>
  )
}

export default function WizardContainer(props: Props) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-white" />}>
      <WizardContent {...props} />
    </Suspense>
  )
}
