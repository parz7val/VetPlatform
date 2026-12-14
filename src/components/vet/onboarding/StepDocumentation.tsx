'use client'

import { useState } from 'react'
import type { VetOnboardingData } from '@/types'
import { processDocumentationStep } from '@/app/actions/vet-onboarding'
import FileUploadField from './FileUploadField'
import InfoCard from './InfoCard'
import { FileBadge2 } from 'lucide-react'
interface Props {
  initialData: Partial<VetOnboardingData>
  onNext: (data: Partial<VetOnboardingData>) => void
  onBack: () => void
  onError: (msg: string) => void
}

export default function StepDocumentation({ initialData, onNext, onBack, onError }: Props) {
  const [degreeUrl, setDegreeUrl] = useState(initialData.degree_url || '')
  const [certUrl, setCertUrl] = useState(initialData.college_cert_url || '')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!degreeUrl || !certUrl) {
      onError('Debe subir el título universitario y el certificado de colegiación.')
      return
    }

    setLoading(true)
    
    try {
      const submitData = {
        degree_url: degreeUrl,
        college_cert_url: certUrl
      }
      
      const res = await processDocumentationStep(submitData)
      if (!res.success) {
        throw new Error(res.error)
      }
      onNext(submitData)
    } catch (err: any) {
      onError(err.message || 'Error al guardar los documentos')
    } finally {
      setLoading(false)
    }
  }


  return (
    <div className="w-full h-full flex flex-col md:flex-row gap-10">
      <div className="flex-1 max-w-lg">
        <div className="mb-8">
          <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Documentación profesional</h2>
          <p className="text-[15px] text-gray-500">Necesitamos verificar tus credenciales médicas para habilitar tu perfil.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-6 pt-2">
            <FileUploadField
              label="Título Universitario *"
              accept="image/png, image/jpeg, application/pdf"
              maxSizeMB={15}
              onUploadComplete={setDegreeUrl}
              currentUrl={degreeUrl}
              description="Escaneo legible de tu título o diploma original. Formatos: PDF, JPG, PNG."
            />

            <FileUploadField
              label="Certificado de Colegiación *"
              accept="image/png, image/jpeg, application/pdf"
              maxSizeMB={15}
              onUploadComplete={setCertUrl}
              currentUrl={certUrl}
              description="Certificado oficial emitido por tu colegio veterinario (vigente)."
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
        <InfoCard icon={<FileBadge2 size={24} />} title="Privacidad y Seguridad">
          Estos documentos son estrictamente confidenciales y solo serán revisados por el equipo de validación de VetPlatform. Nunca serán públicos en tu perfil.
        </InfoCard>
      </div>
    </div>
  )
}
