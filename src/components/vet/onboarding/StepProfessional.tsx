'use client'

import { useState } from 'react'

import type { VetOnboardingData } from '@/types'
import { processIdentityStep } from '@/app/actions/vet-onboarding'
import { SPANISH_UNIVERSITIES } from '@/lib/utils/spanish-universities'
import UniversityCombobox from './UniversityCombobox'
import CustomSelect from './CustomSelect'
import InfoCard from './InfoCard'
import { ShieldCheck } from 'lucide-react'
interface Props {
  initialData: Partial<VetOnboardingData>
  onNext: (data: Partial<VetOnboardingData>) => void
  onBack: () => void
  onError: (msg: string) => void
}

const SPECIALTIES = [
  'Medicina General',
  'Cirugía',
  'Dermatología',
  'Oftalmología',
  'Traumatología',
  'Cardiología',
  'Neurología',
  'Oncología',
  'Odontología',
  'Comportamiento / Etología',
  'Medicina Interna',
  'Exóticos'
]

export default function StepProfessional({ initialData, onNext, onBack, onError }: Props) {
  const [formData, setFormData] = useState({
    full_name: initialData.full_name || '',
    phone: initialData.phone || '',
    license_number: initialData.license_number || '',
    university: initialData.university || '',
    specialty: initialData.specialty || 'Medicina General',
    experience_years: initialData.experience_years?.toString() || '0'
  })
  const [loading, setLoading] = useState(false)


  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    
    try {
      const submitData = {
        ...formData,
        experience_years: parseInt(formData.experience_years, 10)
      }
      
      const res = await processIdentityStep(submitData)
      if (!res.success) {
        throw new Error(res.error)
      }
      onNext(submitData)
    } catch (err: any) {
      onError(err.message || 'Error al guardar los datos')
      setLoading(false)
    }
  }


  return (
    <div className="w-full h-full flex flex-col md:flex-row gap-10">
      <div className="flex-1 max-w-lg">
        <div className="mb-8">
          <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Perfil profesional</h2>
          <p className="text-[15px] text-gray-500">Cuéntanos sobre tu formación y experiencia.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Teléfono <span className="text-red-500">*</span></label>
            <input
              type="tel"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              required
              className="vp-input bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
              placeholder="+34 612 345 678"
            />
          </div>

          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Nº de colegiado <span className="text-red-500">*</span></label>
            <input
              type="text"
              name="license_number"
              value={formData.license_number}
              onChange={handleChange}
              required
              className="vp-input bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
              placeholder="12345"
            />
          </div>

          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Universidad de egreso <span className="text-red-500">*</span></label>
            <UniversityCombobox 
              value={formData.university}
              onChange={(val) => setFormData(prev => ({ ...prev, university: val }))}
              options={[...SPANISH_UNIVERSITIES, 'Otra institución']}
              required
            />
          </div>

          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Especialidad principal <span className="text-red-500">*</span></label>
            <CustomSelect
              value={formData.specialty}
              onChange={(val) => setFormData(prev => ({ ...prev, specialty: val }))}
              options={SPECIALTIES}
              placeholder="Selecciona especialidad..."
              required
            />
          </div>
          
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Años de experiencia <span className="text-red-500">*</span></label>
            <CustomSelect
              value={formData.experience_years}
              onChange={(val) => setFormData(prev => ({ ...prev, experience_years: val }))}
              options={[
                { label: 'Menos de 1 año', value: '0' },
                { label: '1 a 5 años', value: '3' },
                { label: '5 a 10 años', value: '8' },
                { label: '10 a 20 años', value: '15' },
                { label: 'Más de 20 años', value: '25' }
              ]}
              placeholder="Selecciona experiencia..."
              required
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
        <InfoCard icon={<ShieldCheck size={24} />} title="Tu información está segura">
          En VetPlatform protegemos tus datos y cumplimos con la normativa vigente.
        </InfoCard>
      </div>
    </div>
  )
}
