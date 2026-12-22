'use client'

import React from 'react'
import {
  X,
  Loader2,
  ArrowRight,
  Shield,
  MapPin,
  Palette,
  Link2,
  Image as ImageIcon,
} from 'lucide-react'
import { VpSelect } from '@/components/shared/VpSelect'
import {
  DEFAULT_BANNER_IMAGE,
  DESTINATION_OPTIONS,
  IMAGE_OPTIONS,
  PLACEMENT_OPTIONS,
  THEME_OPTIONS,
  type PromoBannerFormData,
} from './constants'

interface PromoBannerModalProps {
  isEditing: boolean
  saving: boolean
  formData: PromoBannerFormData
  onChange: (next: PromoBannerFormData) => void
  onClose: () => void
  onSubmit: (e: React.FormEvent) => void
}

export function PromoBannerModal({
  isEditing,
  saving,
  formData,
  onChange,
  onClose,
  onSubmit,
}: PromoBannerModalProps) {
  const previewImageUrl =
    formData.imageChoice === 'custom'
      ? formData.customImageUrl || DEFAULT_BANNER_IMAGE
      : formData.imageChoice
  const selectedPlacementLabel =
    PLACEMENT_OPTIONS.find(p => p.value === formData.placementLocation)?.label ||
    '🏠 Inicio del Tutor'

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-6 my-8 max-h-[90vh] overflow-y-auto">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-lg font-black text-slate-900 m-0">
              {isEditing ? 'Editar Banner Publicitario' : 'Crear Nuevo Banner Publicitario'}
            </h3>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Elige la ubicación exacta, textos, imágenes y estilos con vista previa en tiempo real.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 bg-transparent border-none cursor-pointer p-1"
          >
            <X size={22} />
          </button>
        </div>

        {/* LOCATION EXPLANATORY BANNER */}
        <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-xs font-medium flex items-center gap-2.5">
          <MapPin size={18} className="text-[var(--vp-coral)] shrink-0" />
          <div>
            <span className="font-bold">Ubicación Seleccionada: </span>
            <span className="font-extrabold text-[var(--vp-coral)]">{selectedPlacementLabel}</span>
            <p className="text-[11px] text-slate-600 m-0 mt-0.5">
              Este banner rotará inmediatamente en esa sección al guardarse.
            </p>
          </div>
        </div>

        {/* LIVE PREVIEW BOX */}
        <div className="space-y-2">
          <label className="block text-xs font-black uppercase text-slate-400 tracking-wider">
            Previsualización en Vivo para el Tutor
          </label>
          <div
            className={`w-full bg-gradient-to-r ${formData.bgGradient} border border-red-100 rounded-3xl p-5 shadow-xs flex items-center justify-between gap-4 relative overflow-hidden transition-all duration-300`}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <div className="w-6 h-6 rounded-full bg-amber-100/70 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60">
                  <Shield size={13} />
                </div>
                <span className="bg-red-100/80 text-red-600 text-[9px] font-black uppercase px-2 py-0.5 rounded-full">
                  {formData.tag || 'PROMO'}
                </span>
              </div>
              <h4 className="m-0 text-base font-black text-slate-900 leading-snug">
                {formData.title || 'Título de la promoción'}
              </h4>
              <p className="m-0 text-xs text-slate-600 mt-1 line-clamp-2">
                {formData.subtitle || 'Subtítulo descriptivo para los dueños de mascotas...'}
              </p>
              <span className="inline-flex items-center gap-1 bg-[var(--vp-coral)] text-white font-bold text-xs px-4 py-1.5 rounded-full mt-3 shadow-xs">
                <span>{formData.ctaText || 'Ver Más'}</span>
                <ArrowRight size={12} />
              </span>
            </div>
            <div className="shrink-0 w-24 h-20 relative flex items-center justify-center">
              <img
                src={previewImageUrl}
                alt="Preview"
                className="w-18 h-18 rounded-full object-cover border-2 border-white shadow-xs"
              />
            </div>
          </div>
        </div>

        {/* FORM FIELDS WITH VpSelect */}
        <form onSubmit={onSubmit} className="space-y-5">
          {/* 1. Placement Location Selector (VpSelect) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin size={14} className="text-[var(--vp-coral)]" />
              <span>¿En qué área de la app se colocará esta publicidad? *</span>
            </label>
            <VpSelect
              value={formData.placementLocation}
              onChange={val => onChange({ ...formData, placementLocation: val })}
              options={PLACEMENT_OPTIONS}
              placeholder="Selecciona el área de la app..."
            />
          </div>

          {/* Title & Tag */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Título Principal del Banner <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="ej. Plan de Salud Especial"
                value={formData.title}
                onChange={e => onChange({ ...formData, title: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                Etiqueta / Badge <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="ej. NUEVO / OFERTA"
                value={formData.tag}
                onChange={e => onChange({ ...formData, tag: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-bold uppercase"
              />
            </div>
          </div>

          {/* Subtitle */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Subtítulo / Descripción Explicativa <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              placeholder="ej. Cuida de su salud todo el año con ventajas exclusivas."
              value={formData.subtitle}
              onChange={e => onChange({ ...formData, subtitle: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-medium"
            />
          </div>

          {/* 2. Destination Selector (VpSelect) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Link2 size={14} className="text-[var(--vp-coral)]" />
              <span>¿A dónde debe llevar al tutor cuando haga clic en el botón? *</span>
            </label>
            <VpSelect
              value={formData.destinationChoice}
              onChange={val => {
                const preset = DESTINATION_OPTIONS.find(p => p.value === val)
                onChange({
                  ...formData,
                  destinationChoice: val,
                  ctaText:
                    preset && val !== 'custom'
                      ? preset.label.split(' ')[1] || formData.ctaText
                      : formData.ctaText,
                })
              }}
              options={DESTINATION_OPTIONS}
              placeholder="Selecciona el destino del botón..."
            />

            {formData.destinationChoice === 'custom' && (
              <input
                type="text"
                placeholder="Escribe la URL o ruta (ej. /owner/appointments)"
                value={formData.customUrl}
                onChange={e => onChange({ ...formData, customUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-mono mt-2"
              />
            )}
          </div>

          {/* CTA Button Text */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-1">
              Texto del Botón (Acción Principal) <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="ej. Contratar Plan / Ver Oferta"
              value={formData.ctaText}
              onChange={e => onChange({ ...formData, ctaText: e.target.value })}
              className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-bold"
            />
          </div>

          {/* Visual Theme Selector (Color Pills) */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Palette size={14} className="text-[var(--vp-coral)]" />
              <span>Estilo Visual / Tema de Fondo</span>
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {THEME_OPTIONS.map(theme => (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onChange({ ...formData, bgGradient: theme.bgGradient })}
                  className={`p-2.5 rounded-xl border text-left text-[11px] font-bold flex items-center gap-2 transition-all cursor-pointer ${
                    formData.bgGradient === theme.bgGradient
                      ? 'border-[var(--vp-coral)] bg-red-50/50 shadow-xs ring-2 ring-red-500/20'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${theme.colorClass}`} />
                  <span className="truncate">
                    {theme.label.split(' ')[0]} {theme.label.split(' ')[1]}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* 3. Image Preset Selector (VpSelect) */}
          <div className="space-y-1.5">
            <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <ImageIcon size={14} className="text-[var(--vp-coral)]" />
              <span>Imagen Ilustrativa Lateral *</span>
            </label>
            <VpSelect
              value={formData.imageChoice}
              onChange={val => onChange({ ...formData, imageChoice: val })}
              options={IMAGE_OPTIONS}
              placeholder="Selecciona una ilustración precargada..."
            />

            {formData.imageChoice === 'custom' && (
              <input
                type="text"
                placeholder="https://images.unsplash.com/..."
                value={formData.customImageUrl}
                onChange={e => onChange({ ...formData, customImageUrl: e.target.value })}
                className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-mono mt-2"
              />
            )}
          </div>

          {/* Modal Buttons */}
          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl border-none cursor-pointer transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 text-xs font-extrabold text-white bg-[var(--vp-coral)] hover:bg-red-600 rounded-xl border-none cursor-pointer transition-all shadow-md shadow-red-500/20 active:scale-95 inline-flex items-center gap-2"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : null}
              <span>{isEditing ? 'Guardar Cambios' : 'Publicar Banner'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
