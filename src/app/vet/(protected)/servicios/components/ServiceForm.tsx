'use client'

import React, { useState, useRef, useEffect } from 'react'
import {
  Loader2,
  Monitor,
  Video,
  MapPin,
  AlertTriangle,
  Package,
  X,
  Stethoscope,
  Sparkles,
  Clock,
  Euro,
  ShieldCheck,
  Check,
  ChevronDown,
  Palette,
  Syringe,
  Scissors,
  Microscope,
  Flame,
  HeartPulse
} from 'lucide-react'
import { type MedicalService, type ClinicalCategory, CLINICAL_CATEGORIES, isPresencialOnlyCategory } from '@/services/vet/services.utils'
import ServiceGallery from './ServiceGallery'

export const CLINICAL_CATEGORY_ICONS: Record<ClinicalCategory, React.ReactNode> = {
  consulta: <Stethoscope size={15} className="text-sky-500 shrink-0" />,
  preventiva: <Syringe size={15} className="text-emerald-500 shrink-0" />,
  cirugia: <Scissors size={15} className="text-rose-500 shrink-0" />,
  diagnostico: <Microscope size={15} className="text-blue-500 shrink-0" />,
  emergencia: <Flame size={15} className="text-red-500 shrink-0" />,
  odontologia: <Sparkles size={15} className="text-teal-500 shrink-0" />,
  rehabilitacion: <HeartPulse size={15} className="text-indigo-500 shrink-0" />,
}

export const SERVICE_COLORS = [
  { value: '#3b82f6', label: 'Azul' },
  { value: '#ef4444', label: 'Rojo' },
  { value: '#eab308', label: 'Amarillo' },
  { value: '#10b981', label: 'Verde' },
  { value: '#8b5cf6', label: 'Morado' },
]

export const CANCELLATION_OPTIONS: { value: '2h' | '8h' | '24h' | 'never'; label: string; sublabel: string }[] = [
  { value: '2h',    label: '2 horas',   sublabel: 'Hasta 2h antes' },
  { value: '8h',    label: '8 horas',   sublabel: 'Hasta 8h antes' },
  { value: '24h',   label: '24 horas',  sublabel: 'Hasta 24h antes' },
  { value: 'never', label: 'No aplica', sublabel: 'Sin cancelación' },
]

export const MODALITY_OPTIONS: { value: 'presencial' | 'videollamada' | 'ambas'; label: string; icon: React.ReactNode }[] = [
  { value: 'presencial',   label: 'Presencial',    icon: <Monitor size={14} /> },
  { value: 'videollamada', label: 'Videollamada',  icon: <Video size={14} /> },
  { value: 'ambas',        label: 'Ambas',          icon: <><Monitor size={13} /><Video size={13} /></> },
]

const DURATION_OPTIONS = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min (1 hora)' },
  { value: '90', label: '90 min (1.5 horas)' },
  { value: '120', label: '120 min (2 horas)' },
]

const REST_OPTIONS = [
  { value: '0', label: '0 min (Sin descanso)' },
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15', label: '15 min' },
  { value: '20', label: '20 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min' },
]

interface CustomSelectOption<T extends string = string> {
  value: T
  label: string
  icon?: React.ReactNode
  description?: string
}

function CustomSelect<T extends string = string>({
  label,
  value,
  options,
  onChange,
  placeholder = 'Seleccionar...',
  disabled = false,
  required = false,
  icon,
}: {
  label?: string
  value: T
  options: CustomSelectOption<T>[]
  onChange: (val: T) => void
  placeholder?: string
  disabled?: boolean
  required?: boolean
  icon?: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const selectedOpt = options.find((o) => o.value === value)

  return (
    <div className="relative w-full" ref={containerRef}>
      {label && (
        <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            {icon}
            <span>{label}</span>
            {required && <span className="text-rose-500">*</span>}
          </span>
        </label>
      )}

      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium text-slate-800 outline-none transition-all cursor-pointer min-h-[44px] ${
          open
            ? 'border-rose-400 ring-2 ring-rose-400/10 shadow-xs'
            : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
        } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
      >
        {selectedOpt ? (
          <div className="flex items-center gap-2 truncate">
            {selectedOpt.icon}
            <span className="font-semibold text-slate-800 truncate">{selectedOpt.label}</span>
          </div>
        ) : (
          <span className="text-slate-400 font-normal">{placeholder}</span>
        )}
        <ChevronDown
          size={16}
          className={`text-slate-400 shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180 text-rose-500' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-150 rounded-2xl shadow-xl z-50 overflow-hidden max-h-60 overflow-y-auto divide-y divide-slate-50 animate-in fade-in zoom-in-95 duration-100 p-1">
          {options.map((opt) => {
            const isSelected = opt.value === value
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value)
                  setOpen(false)
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-semibold transition-all cursor-pointer border-none ${
                  isSelected
                    ? 'bg-rose-50 text-[var(--vp-coral)] font-bold'
                    : 'bg-transparent text-slate-700 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                  <div className="min-w-0">
                    <div className="truncate">{opt.label}</div>
                    {opt.description && (
                      <div className="text-[10px] text-slate-400 font-normal truncate mt-0.5">
                        {opt.description}
                      </div>
                    )}
                  </div>
                </div>
                {isSelected && <Check size={14} className="text-rose-500 shrink-0 ml-2" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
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

function SectionHeader({ icon, title, description }: { icon: React.ReactNode; title: string; description?: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <div className="text-slate-500 shrink-0">{icon}</div>
      <div className="min-w-0">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider m-0 truncate">
          {title}
        </h3>
        {description && <p className="text-[11px] text-slate-500 m-0 mt-0.5 truncate">{description}</p>}
      </div>
    </div>
  )
}

function ToggleCard({
  icon, title, description, checked, onChange, disabled, accentColor, softColor,
}: {
  icon: React.ReactNode
  title: string
  description: string
  checked: boolean
  onChange: (v: boolean) => void
  disabled: boolean
  accentColor: string
  softColor: string
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      disabled={disabled}
      className={`flex items-start sm:items-center gap-2.5 p-3 sm:p-3.5 rounded-2xl text-left transition-all cursor-pointer border w-full min-h-[56px] ${
        checked ? 'shadow-xs' : 'bg-white hover:bg-slate-50 border-slate-200'
      }`}
      style={{
        borderColor: checked ? accentColor : undefined,
        backgroundColor: checked ? softColor : undefined,
      }}
    >
      <span
        className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors mt-0.5 sm:mt-0"
        style={{
          backgroundColor: checked ? accentColor : 'var(--vp-surface, #f8fafc)',
          color: checked ? '#fff' : 'var(--vp-muted, #64748b)',
        }}
      >
        {icon}
      </span>
      <div className="flex-1 min-w-0 pr-1">
        <p
          className="text-xs font-bold m-0 leading-tight"
          style={{ color: checked ? accentColor : 'var(--vp-ink, #0f172a)' }}
        >
          {title}
        </p>
        <p className="text-[11px] text-slate-500 m-0 mt-1 leading-snug">
          {description}
        </p>
      </div>
      <div
        className="w-9 h-5 rounded-full relative transition-colors shrink-0 mt-0.5 sm:mt-0"
        style={{ backgroundColor: checked ? accentColor : '#cbd5e1' }}
      >
        <span
          className="w-3.5 h-3.5 rounded-full bg-white shadow-sm absolute top-0.75 transition-all"
          style={{ left: checked ? '18px' : '3px' }}
        />
      </div>
    </button>
  )
}

export default function ServiceForm({
  isOpen,
  onClose,
  isEditing,
  selectedService,
  formName,
  setFormName,
  formDescription,
  setFormDescription,
  formClinicalCategory,
  setFormClinicalCategory,
  formDuration,
  setFormDuration,
  formRestMinutes,
  setFormRestMinutes,
  formIsEmergency,
  setFormIsEmergency,
  formPrice,
  setFormPrice,
  formColor,
  setFormColor,
  formModality,
  setFormModality,
  formCancellationPolicy,
  setFormCancellationPolicy,
  formIsHomeService,
  setFormIsHomeService,
  formIsBundleable,
  setFormIsBundleable,
  formImages,
  setFormImages,
  isSaving,
  onSave,
  onReset,
}: ServiceFormProps) {
  if (!isOpen) return null

  const categoryOptions: CustomSelectOption<ClinicalCategory>[] = Object.values(CLINICAL_CATEGORIES).map((c) => ({
    value: c.id,
    label: c.label,
    icon: CLINICAL_CATEGORY_ICONS[c.id],
  }))

  const colorOptions: CustomSelectOption[] = SERVICE_COLORS.map((c) => ({
    value: c.value,
    label: c.label,
    icon: <span className="w-3.5 h-3.5 rounded-full inline-block border border-black/10" style={{ backgroundColor: c.value }} />,
  }))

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
          {/* SECCIÓN 1: Identificación Principal & Categorización */}
          <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100 space-y-4">
            <SectionHeader
              icon={<Sparkles size={16} className="text-amber-500" />}
              title="Información Básica & Clasificación Clínica"
              description="Define el nombre y la categoría clínica obligatoria del tratamiento"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-12 gap-3 sm:gap-4">
              <div className="md:col-span-6">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Nombre del Servicio <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  disabled={isSaving}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-800 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-400/10 transition-all min-h-[44px]"
                  placeholder="Ej: Consulta Médica General, Limpieza Dental..."
                />
              </div>

              <div className="md:col-span-6">
                <CustomSelect
                  label="Categoría Clínica"
                  required
                  value={formClinicalCategory}
                  options={categoryOptions}
                  onChange={(val) => {
                    const cat = val as ClinicalCategory
                    setFormClinicalCategory(cat)
                    if (isPresencialOnlyCategory(cat)) {
                      setFormModality('presencial')
                    }
                  }}
                  disabled={isSaving}
                  placeholder="-- Seleccionar categoría médica --"
                />
              </div>

              <div className="sm:col-span-2 md:col-span-12">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Descripción (Opcional)
                </label>
                <textarea
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  disabled={isSaving}
                  rows={2}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-800 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-400/10 transition-all resize-none"
                  placeholder="Detalla en qué consiste la consulta o tratamiento para orientar al tutor..."
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 2: Tarifas, Tiempos & Agenda */}
          <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100 space-y-4">
            <SectionHeader
              icon={<Clock size={16} className="text-indigo-500" />}
              title="Tarifas, Tiempos & Color de Agenda"
              description="Gestiona la duración del turno, tiempos de descanso y precio"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Euro size={12} className="text-emerald-500" />
                    <span>Precio (€)</span>
                    <span className="text-rose-500">*</span>
                  </span>
                </label>
                <input
                  type="number"
                  required
                  step="0.01"
                  min="0"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  disabled={isSaving}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-800 outline-none focus:border-rose-400 focus:ring-2 focus:ring-rose-400/10 transition-all min-h-[44px]"
                  placeholder="60.00"
                />
              </div>

              <div>
                <CustomSelect
                  label="Duración Consulta"
                  icon={<Clock size={12} className="text-slate-400" />}
                  value={formDuration}
                  options={DURATION_OPTIONS}
                  onChange={setFormDuration}
                  disabled={isSaving}
                />
              </div>

              <div>
                <CustomSelect
                  label="Tiempo de Descanso"
                  icon={<Clock size={12} className="text-slate-400" />}
                  value={formRestMinutes}
                  options={REST_OPTIONS}
                  onChange={setFormRestMinutes}
                  disabled={isSaving}
                />
              </div>

              <div>
                <CustomSelect
                  label="Color en Agenda"
                  icon={<Palette size={12} className="text-purple-500" />}
                  value={formColor}
                  options={colorOptions}
                  onChange={setFormColor}
                  disabled={isSaving}
                />
              </div>
            </div>
          </div>

          {/* SECCIÓN 3: Modalidad & Políticas de Cancelación */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100 space-y-3">
              {(() => {
                const isPresencialReq = isPresencialOnlyCategory(formClinicalCategory)
                const categoryLabel = formClinicalCategory && CLINICAL_CATEGORIES[formClinicalCategory as ClinicalCategory]
                  ? CLINICAL_CATEGORIES[formClinicalCategory as ClinicalCategory].label
                  : ''
                return (
                  <>
                    <SectionHeader
                      icon={<Monitor size={16} className="text-teal-500" />}
                      title="Modalidad de Atención"
                      description={
                        isPresencialReq
                          ? `Atención presencial requerida`
                          : 'Canal de atención para esta prestación médica'
                      }
                    />
                    {isPresencialReq && (
                      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-[11px] font-semibold text-amber-900 flex items-start gap-2 shadow-2xs">
                        <AlertTriangle size={15} className="text-amber-600 shrink-0 mt-0.5" />
                        <span className="leading-relaxed">
                          <strong>Incompatibilidad de canal:</strong> Las prestaciones de la categoría <strong>{categoryLabel}</strong> requieren evaluación e intervención física presencial. La opción de videollamada ha sido deshabilitada por normatividad clínica.
                        </span>
                      </div>
                    )}
                    <div className="grid grid-cols-3 gap-2">
                      {MODALITY_OPTIONS.map((opt) => {
                        const isSelected = formModality === opt.value
                        const isBlocked = isPresencialReq && opt.value !== 'presencial'
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              if (isBlocked) return
                              setFormModality(opt.value)
                            }}
                            disabled={isSaving || isBlocked}
                            title={isBlocked ? `La categoría ${categoryLabel} requiere atención presencial obligatoria` : undefined}
                            className={`py-2.5 px-2 sm:px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border min-h-[44px] ${
                              isSelected
                                ? 'bg-rose-50 text-[var(--vp-coral)] border-[var(--vp-coral)] shadow-xs'
                                : isBlocked
                                ? 'bg-slate-100/80 text-slate-400 border-slate-200/80 cursor-not-allowed opacity-60'
                                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            {opt.icon}
                            <span className="truncate">{opt.label}</span>
                          </button>
                        )
                      })}
                    </div>
                  </>
                )
              })()}
            </div>

            <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100 space-y-3">
              <SectionHeader
                icon={<ShieldCheck size={16} className="text-cyan-500" />}
                title="Política de Cancelación"
                description="Anticipación mínima exigida para cancelaciones"
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {CANCELLATION_OPTIONS.map((opt) => {
                  const isSelected = formCancellationPolicy === opt.value
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setFormCancellationPolicy(opt.value)}
                      disabled={isSaving}
                      className={`p-2.5 rounded-xl text-left transition-all cursor-pointer border flex flex-col justify-center min-h-[44px] ${
                        isSelected
                          ? 'bg-rose-50 border-[var(--vp-coral)] shadow-xs'
                          : 'bg-white border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="text-xs font-bold block truncate"
                        style={{ color: isSelected ? 'var(--vp-coral)' : 'var(--vp-ink)' }}
                      >
                        {opt.label}
                      </span>
                      <span className="text-[10px] text-slate-500 block mt-0.5 leading-tight truncate">
                        {opt.sublabel}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {/* SECCIÓN 4: Opciones Adicionales */}
          <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100 space-y-4">
            <SectionHeader
              icon={<Package size={16} className="text-purple-500" />}
              title="Condiciones Especiales & Bonos"
              description="Habilita desplazamientos a domicilio, urgencias 24/7 o empaquetado"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <ToggleCard
                icon={<MapPin size={16} />}
                title="Servicio a Domicilio"
                description="El veterinario puede desplazarse al hogar del tutor"
                checked={formIsHomeService}
                onChange={setFormIsHomeService}
                disabled={isSaving}
                accentColor="#059669"
                softColor="#ecfdf5"
              />
              <ToggleCard
                icon={<AlertTriangle size={16} />}
                title="Urgencias 24/7"
                description="Exime la restricción de 12h máximas de jornada"
                checked={formIsEmergency}
                onChange={setFormIsEmergency}
                disabled={isSaving}
                accentColor="#dc2626"
                softColor="#fef2f2"
              />
              <ToggleCard
                icon={<Package size={16} />}
                title="Incluir en Packs"
                description="Permite agrupar este servicio en bonos o paquetes"
                checked={formIsBundleable}
                onChange={setFormIsBundleable}
                disabled={isSaving}
                accentColor="#6d28d9"
                softColor="#f5f3ff"
              />
            </div>
          </div>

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
            onClick={(e) => onSave(e as any)}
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
