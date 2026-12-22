'use client'

import React from 'react'
import {
  Monitor,
  MapPin,
  AlertTriangle,
  Package,
  Sparkles,
  Clock,
  Euro,
  ShieldCheck,
  Palette,
} from 'lucide-react'
import {
  type ClinicalCategory,
  CLINICAL_CATEGORIES,
  isPresencialOnlyCategory,
} from '@/services/vet/services.utils'
import { ServiceSelectField, type CustomSelectOption } from './ServiceSelectField'
import { SectionHeader, ToggleCard } from './ServiceFormPrimitives'
import {
  CANCELLATION_OPTIONS,
  CLINICAL_CATEGORY_ICONS,
  DURATION_OPTIONS,
  MODALITY_OPTIONS,
  REST_OPTIONS,
  SERVICE_COLORS,
} from './serviceFormConstants'

export interface ServiceFormFieldsProps {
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
  formModality: 'presencial' | 'videollamada' | 'ambas'
  setFormModality: (val: 'presencial' | 'videollamada' | 'ambas') => void
  formCancellationPolicy: '2h' | '8h' | '24h' | 'never'
  setFormCancellationPolicy: (val: '2h' | '8h' | '24h' | 'never') => void
  formIsHomeService: boolean
  setFormIsHomeService: (val: boolean) => void
  formIsBundleable: boolean
  setFormIsBundleable: (val: boolean) => void
  isSaving: boolean
}

export function ServiceFormSections({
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
  isSaving,
}: ServiceFormFieldsProps) {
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

  const isPresencialReq = isPresencialOnlyCategory(formClinicalCategory)
  const categoryLabel =
    formClinicalCategory && CLINICAL_CATEGORIES[formClinicalCategory as ClinicalCategory]
      ? CLINICAL_CATEGORIES[formClinicalCategory as ClinicalCategory].label
      : ''

  return (
    <>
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
            <ServiceSelectField
              label="Categoría Clínica"
              required
              value={formClinicalCategory}
              options={categoryOptions}
              onChange={(val) => {
                const cat = val as ClinicalCategory
                setFormClinicalCategory(cat)
                if (isPresencialOnlyCategory(cat)) setFormModality('presencial')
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

          <ServiceSelectField
            label="Duración Consulta"
            icon={<Clock size={12} className="text-slate-400" />}
            value={formDuration}
            options={DURATION_OPTIONS}
            onChange={setFormDuration}
            disabled={isSaving}
          />

          <ServiceSelectField
            label="Tiempo de Descanso"
            icon={<Clock size={12} className="text-slate-400" />}
            value={formRestMinutes}
            options={REST_OPTIONS}
            onChange={setFormRestMinutes}
            disabled={isSaving}
          />

          <ServiceSelectField
            label="Color en Agenda"
            icon={<Palette size={12} className="text-purple-500" />}
            value={formColor}
            options={colorOptions}
            onChange={setFormColor}
            disabled={isSaving}
          />
        </div>
      </div>

      {/* SECCIÓN 3: Modalidad & Políticas de Cancelación */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-slate-50/60 p-4 sm:p-5 rounded-2xl border border-slate-100 space-y-3">
          <SectionHeader
            icon={<Monitor size={16} className="text-teal-500" />}
            title="Modalidad de Atención"
            description={isPresencialReq ? 'Atención presencial requerida' : 'Canal de atención para esta prestación médica'}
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
                  onClick={() => { if (!isBlocked) setFormModality(opt.value) }}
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
                  <span className="text-xs font-bold block truncate" style={{ color: isSelected ? 'var(--vp-coral)' : 'var(--vp-ink)' }}>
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
    </>
  )
}
