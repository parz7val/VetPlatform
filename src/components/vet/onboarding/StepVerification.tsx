'use client'

import { useState } from 'react'
import type { VetOnboardingData } from '@/types'
import { processVerificationStep } from '@/app/actions/vet-onboarding'
import FileUploadField from './FileUploadField'
import InfoCard from './InfoCard'
import { Lock } from 'lucide-react'
interface Props {
  initialData: Partial<VetOnboardingData>
  onNext: (data: Partial<VetOnboardingData>) => void
  onBack: () => void
  onError: (msg: string) => void
}

export default function StepVerification({ initialData, onNext, onBack, onError }: Props) {
  const [idNumber, setIdNumber] = useState(initialData.id_number || '')
  const [docFrontUrl, setDocFrontUrl] = useState(initialData.identity_doc_url || '')
  const [docBackUrl, setDocBackUrl] = useState(initialData.identity_doc_back_url || '')
  const [selfieUrl, setSelfieUrl] = useState(initialData.selfie_url || '')
  
  const [loading, setLoading] = useState(false)
  const [dniError, setDniError] = useState<string | null>(null)

  const handleDniChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    // Only allow letters, numbers and hyphens
    const val = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '')
    setIdNumber(val)
    if (val.length > 0 && val.length < 5) {
      setDniError('Debe tener al menos 5 caracteres')
    } else {
      setDniError(null)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (idNumber.length < 5) {
      setDniError('Debe ingresar un documento de identidad válido antes de continuar.')
      return
    }
    
    if (!docFrontUrl || !docBackUrl) {
      onError('Debe subir ambas caras del documento de identidad.')
      return
    }

    setLoading(true)
    
    try {
      const submitData = {
        id_number: idNumber,
        identity_doc_url: docFrontUrl,
        identity_doc_back_url: docBackUrl,
        selfie_url: selfieUrl
      }
      
      const res = await processVerificationStep(submitData)
      if (!res.success) {
        throw new Error(res.error)
      }
      onNext(submitData)
    } catch (err: any) {
      onError(err.message || 'Error al guardar los datos')
    } finally {
      setLoading(false)
    }
  }

  const isDniValid = idNumber.length >= 5 && !dniError


  return (
    <div className="w-full h-full flex flex-col md:flex-row gap-10">
      <div className="flex-1 max-w-lg">
        <div className="mb-8">
          <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Verificación de identidad</h2>
          <p className="text-[15px] text-gray-500">Verificamos tu identidad para garantizar la seguridad.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">DNI / NIE <span className="text-red-500">*</span></label>
            <div className="relative group">
              <input
                type="text"
                value={idNumber}
                onChange={handleDniChange}
                required
                className={`vp-input uppercase pr-10 w-full bg-white transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)] ${dniError ? 'border-red-500 focus:border-red-500 focus:ring-red-200' : isDniValid ? 'border-green-500 focus:border-green-500' : ''}`}
                placeholder="12345678A"
                maxLength={30}
              />
              {isDniValid && (
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-green-500">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                </div>
              )}
            </div>
            {dniError && <p className="mt-1.5 text-sm text-red-600 font-medium">{dniError}</p>}
          </div>

          <div className="space-y-6 pt-2">
            <FileUploadField
              label="Sube el anverso de tu documento"
              accept="image/png, image/jpeg, application/pdf"
              onUploadComplete={setDocFrontUrl}
              currentUrl={docFrontUrl}
              description="PNG, JPG o PDF. Max. 10MB"
            />

            <FileUploadField
              label="Sube el reverso de tu documento"
              accept="image/png, image/jpeg, application/pdf"
              onUploadComplete={setDocBackUrl}
              currentUrl={docBackUrl}
              description="PNG, JPG o PDF. Max. 10MB"
            />
            
            <FileUploadField
              label="Selfie (opcional)"
              accept="image/png, image/jpeg"
              onUploadComplete={setSelfieUrl}
              currentUrl={selfieUrl}
              description="PNG, JPG. Max. 10MB"
            />
          </div>

          <div className="flex items-center justify-between mt-12 pt-6">
            <button type="button" onClick={onBack} className="text-[15px] font-medium text-gray-400 hover:text-gray-600">
              ← Volver
            </button>
            <button type="submit" disabled={loading} className="vp-btn vp-btn-primary py-3 px-8 rounded-lg">
              {loading ? 'Guardando...' : 'Continuar →'}
            </button>
          </div>
        </form>
      </div>

      <div className="hidden md:block w-[300px] pt-12">
        <InfoCard icon={<Lock size={24} />} title="¿Por qué lo pedimos?">
          Necesitamos verificar tu identidad para proteger tu cuenta y la de tus futuros clientes.
        </InfoCard>
      </div>
    </div>
  )
}
