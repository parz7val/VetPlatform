'use client'

import React from 'react'
import { Loader2, X, Stethoscope, Check } from 'lucide-react'
import type { MedicalService, ClinicalCategory } from '@/services/vet/services.utils'
import ServiceGallery from './ServiceGallery'
import { ServiceFormSections } from './form/ServiceFormSections'
import {
  CLINICAL_CATEGORY_ICONS,
  SERVICE_COLORS,
  CANCELLATION_OPTIONS,
  MODALITY_OPTIONS,
} from './form/serviceFormConstants'

export {
  CLINICAL_CATEGORY_ICONS,
  SERVICE_COLORS,
  CANCELLATION_OPTIONS,
  MODALITY_OPTIONS,
}

interface ServiceFormProps {
  isOpen: boolean
  onClose: () => void
  isEditing: boolean
  selectedService: MedicalService | null
  formName: string
  setFormName: (val: string) => void
  formDescription: string
  setFormDescription: (val: string) => void
  formClinicalCategory: ClinicalCategory | ''
  setFormClinicalCategory: (val: ClinicalCategory | '') => void
  formDuration: string
  setFormDuration: (val: string) => void
  formRestMinutes: string
  setFormRestMinutes: (val: string) => void
  formIsEmergency: boolean
  setFormIsEmergency: (val: boolean) => void
  formPrice: string
  setFormPrice: (val: string) => void
  formColor: string
  setFormColor: (val: string) => void
  colorDropdownOpen?: boolean
  setColorDropdownOpen?: (val: boolean) => void
  formModality: 'presencial' | 'videollamada' | 'ambas'
  setFormModality: (val: 'presencial' | 'videollamada' | 'ambas') => void
  formCancellationPolicy: '2h' | '8h' | '24h' | 'never'
  setFormCancellationPolicy: (val: '2h' | '8h' | '24h' | 'never') => void
  formIsHomeService: boolean
  setFormIsHomeService: (val: boolean) => void
  formIsBundleable: boolean
  setFormIsBundleable: (val: boolean) => void
  formImages: string[]
  setFormImages: (val: string[]) => void
  isSaving: boolean
  onSave: (e: React.FormEvent) => Promise<void>
  onReset: () => void
}

export default function ServiceForm(props: ServiceFormProps) {
  const {
    isOpen,
    onClose,
    isEditing,
    selectedService,
    formImages,
    setFormImages,
    isSaving,
    onSave,
    onReset,
    ...fieldProps
  } = props

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[88vh] animate-in slide-in-from-bottom-5 sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        style={{ fontFamily: 'var(--vp-font-body)' }}
      >
        {/* Cabecera del Modal */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-slate-100 flex items-center justify-between bg-slate-50/50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center text-white shadow-xs shrink-0"
              style={{ background: 'linear-gradient(135deg, var(--vp-coral), #f43f5e)' }}
            >
              <Stethoscope size={18} className="sm:w-5 sm:h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 display-font m-0 truncate">
                {isEditing ? `Editar Servicio: ${selectedService?.name || ''}` : 'Nuevo Servicio Médico'}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 m-0 mt-0.5 truncate">
                {isEditing
                  ? 'Modifica las condiciones, tarifas y parámetros clínicos de este tratamiento.'
                  : 'Configura un nuevo servicio en tu catálogo clínico profesional.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border-none bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0 ml-2"
          >
            <X size={16} />
          </button>
        </div>

        {/* Formulario / Cuerpo Scrolleable */}
        <form onSubmit={onSave} className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 sm:space-y-6">
          <ServiceFormSections {...fieldProps} isSaving={isSaving} />

          {/* SECCIÓN 5: Galería de Imágenes */}
          <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100">
            <ServiceGallery
              serviceId={selectedService?.id || 'new'}
              images={formImages}
              onImagesChange={setFormImages}
            />
          </div>
        </form>

        {/* Pie del Modal */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 border-t border-slate-100 bg-slate-50/70 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              onReset()
              onClose()
            }}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-bold transition-all cursor-pointer min-h-[44px] sm:min-h-0 text-center"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={(e) => onSave(e as unknown as React.FormEvent)}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-xl bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] text-white text-xs font-bold transition-all shadow-sm flex items-center justify-center gap-2 cursor-pointer border-none min-h-[44px] sm:min-h-0"
          >
            {isSaving ? (
              <>
                <Loader2 size={15} className="animate-spin" />
                <span>Guardando cambios...</span>
              </>
            ) : (
              <>
                <Check size={15} strokeWidth={2.5} />
                <span>{isEditing ? 'Guardar Cambios' : 'Crear Servicio'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
