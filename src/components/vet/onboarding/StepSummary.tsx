'use client'

import { useState } from 'react'
import type { VetOnboardingData } from '@/types'
import { submitForReview } from '@/app/actions/vet-onboarding'
import InfoCard from './InfoCard'
import { CheckCircle2, Check } from 'lucide-react'

interface Props {
  initialData: Partial<VetOnboardingData>
  onNext: () => void
  onBack: () => void
  onError: (msg: string) => void
  onEditSection: (stepId: number) => void
}

const Section = ({ title, stepId, onEdit, children }: { title: string, stepId: number, onEdit: (id: number) => void, children: React.ReactNode }) => (
  <div className="border border-gray-200 rounded-xl overflow-hidden mb-5">
    <div className="bg-gray-50 px-5 py-3 border-b border-gray-200 flex justify-between items-center">
      <h3 className="font-semibold text-gray-800">{title}</h3>
      <button 
        onClick={() => onEdit(stepId)}
        className="text-sm font-medium text-[var(--vp-coral)] hover:underline"
      >
        Editar
      </button>
    </div>
    <div className="p-5 bg-white space-y-3">
      {children}
    </div>
  </div>
)

const Row = ({ label, value, isFile = false }: { label: string, value: string | undefined, isFile?: boolean }) => (
  <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center py-1 border-b border-gray-50 last:border-0">
    <span className="text-sm text-gray-500">{label}</span>
    <span className="text-sm font-medium text-gray-900 mt-1 sm:mt-0 text-right">
      {value ? (
        isFile ? (
          <span className="inline-flex items-center justify-end gap-1.5 text-green-600">
            <Check size={16} strokeWidth={3} className="text-green-500" />
            Subido
          </span>
        ) : (
          value
        )
      ) : (
        'No especificado'
      )}
    </span>
  </div>
)

export default function StepSummary({ initialData, onNext, onBack, onError, onEditSection }: Props) {
  const [loading, setLoading] = useState(false)

  const handleSubmit = async () => {
    setLoading(true)
    try {
      const res = await submitForReview()
      if (!res.success) {
        throw new Error(res.error)
      }
      onNext() // Avanza al paso 6
    } catch (err: any) {
      onError(err.message || 'Error al enviar la solicitud')
    } finally {
      setLoading(false)
    }
  }


  return (
    <div className="w-full h-full flex flex-col md:flex-row gap-10">
      <div className="flex-1 max-w-lg">
        <div className="mb-8">
          <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Resumen de registro</h2>
          <p className="text-[15px] text-gray-500">Revisa que toda tu información sea correcta antes de enviarla a validación.</p>
        </div>

        <div className="space-y-6">
          <Section title="Perfil profesional" stepId={2} onEdit={onEditSection}>
            <Row label="Nombre completo" value={initialData.full_name} />
            <Row label="Teléfono" value={initialData.phone} />
            <Row label="Nº de colegiado" value={initialData.license_number} />
            <Row label="Universidad" value={initialData.university} />
            <Row label="Especialidad principal" value={initialData.specialty} />
            <Row label="Años de experiencia" value={initialData.experience_years?.toString()} />
          </Section>

          <Section title="Verificación de identidad" stepId={3} onEdit={onEditSection}>
            <Row label="Nº Documento" value={initialData.id_number} />
            <Row label="Documento (Frontal)" value={initialData.identity_doc_url} isFile />
            <Row label="Documento (Reverso)" value={initialData.identity_doc_back_url} isFile />
            {initialData.selfie_url && <Row label="Selfie de seguridad" value={initialData.selfie_url} isFile />}
          </Section>

          <Section title="Documentación médica" stepId={4} onEdit={onEditSection}>
            <Row label="Título universitario" value={initialData.degree_url} isFile />
            <Row label="Certificado de colegiación" value={initialData.college_cert_url} isFile />
          </Section>

          <div className="flex items-center justify-between mt-12 pt-6">
            <button type="button" onClick={onBack} className="text-[15px] font-medium text-gray-400 hover:text-gray-600">
              ← Volver
            </button>
            <button 
              onClick={handleSubmit} 
              disabled={loading} 
              className="vp-btn vp-btn-primary py-3 px-8 rounded-lg"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                  Enviando...
                </span>
              ) : 'Enviar documentación'}
            </button>
          </div>
        </div>
      </div>

      <div className="hidden md:block w-[300px] pt-12">
        <InfoCard icon={<CheckCircle2 size={24} />} title="Paso Final">
          Al enviar esta información, declaras bajo juramento que los documentos son verídicos. La validación tomará entre 24 y 48 horas laborables.
        </InfoCard>
      </div>
    </div>
  )
}
