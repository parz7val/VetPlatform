'use client'

import React from 'react'
import {
  X,
  Loader2,
  PawPrint,
  Video,
  Percent,
  Plus,
  Minus,
  Infinity as InfinityIcon,
} from 'lucide-react'
import type { PlanPermissions } from '@/services/plans/plan-permissions.service'

export interface PlanEditorModalProps {
  isOpen: boolean
  isCreating: boolean
  planName: string
  modalTab: 'general' | 'limits' | 'features'
  onModalTabChange: (tab: 'general' | 'limits' | 'features') => void
  formData: {
    name: string
    price_per_seat: number
    features: string[]
    permissions: PlanPermissions
    is_active: boolean
    sort_order: number
    platform?: 'web' | 'mobile_apk' | 'universal'
    product_id?: string
    billing_provider?: 'stripe' | 'revenuecat' | 'google_play' | 'internal'
    currency?: string
    interval?: 'monthly' | 'yearly' | 'lifetime'
  }
  onFormDataChange: React.Dispatch<React.SetStateAction<{
    name: string
    price_per_seat: number
    features: string[]
    permissions: PlanPermissions
    is_active: boolean
    sort_order: number
    platform: 'web' | 'mobile_apk' | 'universal'
    product_id: string
    billing_provider: 'stripe' | 'revenuecat' | 'google_play' | 'internal'
    currency: string
    interval: 'monthly' | 'yearly' | 'lifetime'
  }>>
  newFeatureText: string
  onNewFeatureTextChange: (text: string) => void
  onAddFeature: () => void
  onRemoveFeature: (index: number) => void
  onPermissionToggle: (key: keyof PlanPermissions) => void
  onNumericPermissionChange: (key: keyof PlanPermissions, value: number) => void
  onClose: () => void
  onSave: (e: React.FormEvent) => void
  saving: boolean
}

export function PlanEditorModal({
  isOpen,
  isCreating,
  planName,
  modalTab,
  onModalTabChange,
  formData,
  onFormDataChange,
  newFeatureText,
  onNewFeatureTextChange,
  onAddFeature,
  onRemoveFeature,
  onPermissionToggle,
  onNumericPermissionChange,
  onClose,
  onSave,
  saving,
}: PlanEditorModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-100 overflow-hidden animate-in zoom-in-95 max-h-[90dvh] flex flex-col">
        {/* Modal Header */}
        <div className="p-6 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-black text-slate-900">
              {isCreating ? 'Crear Nuevo Plan de Suscripción' : `Configurar: ${planName}`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Establece libremente cualquier cantidad de mascotas, consultas o descuentos para este plan.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-100 text-slate-500 hover:text-slate-800 flex items-center justify-center border-none cursor-pointer"
            aria-label="Cerrar modal"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 gap-2">
          <button
            type="button"
            onClick={() => onModalTabChange('general')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer bg-transparent border-none ${
              modalTab === 'general' ? 'border-vp-coral text-vp-coral' : 'border-transparent text-slate-500'
            }`}
          >
            1. General & Tarifas
          </button>
          <button
            type="button"
            onClick={() => onModalTabChange('limits')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer bg-transparent border-none ${
              modalTab === 'limits' ? 'border-vp-coral text-vp-coral' : 'border-transparent text-slate-500'
            }`}
          >
            2. Límites & Permisos
          </button>
          <button
            type="button"
            onClick={() => onModalTabChange('features')}
            className={`py-3 px-3 text-xs font-bold border-b-2 transition-all cursor-pointer bg-transparent border-none ${
              modalTab === 'features' ? 'border-vp-coral text-vp-coral' : 'border-transparent text-slate-500'
            }`}
          >
            3. Beneficios Comerciales
          </button>
        </div>

        {/* Modal Body */}
        <form onSubmit={onSave} className="p-6 overflow-y-auto flex-1 space-y-6 text-xs">
          {/* TAB 1: GENERAL & TARIFAS */}
          {modalTab === 'general' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Nombre del Plan:</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={e => onFormDataChange(prev => ({ ...prev, name: e.target.value }))}
                  placeholder="Ej. Plan Pro / Pet Care Familiar"
                  className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-vp-coral"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Precio / Tarifa:</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price_per_seat}
                    onChange={e => onFormDataChange(prev => ({ ...prev, price_per_seat: parseFloat(e.target.value) || 0 }))}
                    placeholder="0.00 para gratuito"
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-vp-coral"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Orden de Visualización:</label>
                  <input
                    type="number"
                    min="1"
                    value={formData.sort_order}
                    onChange={e => onFormDataChange(prev => ({ ...prev, sort_order: parseInt(e.target.value) || 1 }))}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-vp-coral"
                    required
                  />
                </div>
              </div>

              {/* Plataforma y Pasarela de Pago */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Plataforma Destino:</label>
                  <select
                    value={formData.platform || 'web'}
                    onChange={e => onFormDataChange(prev => ({
                      ...prev,
                      platform: e.target.value as any,
                      billing_provider: e.target.value === 'mobile_apk' ? 'revenuecat' : 'stripe',
                    }))}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-vp-coral bg-white"
                  >
                    <option value="web">🌐 Web (Plataforma Next.js)</option>
                    <option value="mobile_apk">📱 Móvil (APK Android / iOS)</option>
                    <option value="universal">⚡ Universal (Todas las plataformas)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Pasarela / Gateway:</label>
                  <select
                    value={formData.billing_provider || 'stripe'}
                    onChange={e => onFormDataChange(prev => ({ ...prev, billing_provider: e.target.value as any }))}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-vp-coral bg-white"
                  >
                    <option value="stripe">Stripe (Web)</option>
                    <option value="revenuecat">RevenueCat (Google Play / App Store)</option>
                    <option value="google_play">Google Play Billing Directo</option>
                    <option value="internal">Interno / Gratuito</option>
                  </select>
                </div>
              </div>

              {/* SKU de Tienda y Periodicidad */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">
                    ID Producto / SKU (Google Play / Stripe):
                  </label>
                  <input
                    type="text"
                    value={formData.product_id || ''}
                    onChange={e => onFormDataChange(prev => ({ ...prev, product_id: e.target.value }))}
                    placeholder="Ej. vetplatform_tutor_monthly o prod_stripe_..."
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs font-mono font-medium focus:outline-none focus:border-vp-coral"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Intervalo / Facturación:</label>
                  <select
                    value={formData.interval || 'monthly'}
                    onChange={e => onFormDataChange(prev => ({ ...prev, interval: e.target.value as any }))}
                    className="w-full p-3 rounded-xl border border-slate-200 text-xs font-medium focus:outline-none focus:border-vp-coral bg-white"
                  >
                    <option value="monthly">Mensual</option>
                    <option value="yearly">Anual</option>
                    <option value="lifetime">Vitalicio / Pago Único</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={e => onFormDataChange(prev => ({ ...prev, is_active: e.target.checked }))}
                    className="rounded text-vp-coral"
                  />
                  <span className="font-bold text-slate-800">Plan activo y disponible para contratación</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 2: LÍMITES & MATRIZ DE PERMISOS */}
          {modalTab === 'limits' && (
            <div className="space-y-5 animate-in fade-in">
              <div className="p-4 sm:p-5 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-5">
                {/* Control 1: Máximo de Mascotas */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                      <PawPrint size={15} className="text-vp-coral" />
                      <span>Límite de Mascotas Permitidas:</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => onNumericPermissionChange('max_pets', formData.permissions.max_pets >= 999 ? 1 : 999)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border-none ${
                        formData.permissions.max_pets >= 999
                          ? 'bg-vp-coral text-white shadow-xs'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      <InfinityIcon size={13} />
                      <span>Ilimitadas</span>
                    </button>
                  </div>

                  {formData.permissions.max_pets >= 999 ? (
                    <div className="p-3 bg-white border border-slate-200 rounded-xl text-center font-bold text-vp-coral flex items-center justify-center gap-1.5">
                      <InfinityIcon size={16} />
                      <span>Mascotas Ilimitadas (Sin restricción de registro)</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-white rounded-xl border border-slate-200 p-1 flex-1 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => onNumericPermissionChange('max_pets', Math.max(1, formData.permissions.max_pets - 1))}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer border-none"
                        >
                          <Minus size={14} />
                        </button>
                        <input
                          type="number"
                          min="1"
                          max="998"
                          value={formData.permissions.max_pets}
                          onChange={e => onNumericPermissionChange('max_pets', parseInt(e.target.value) || 1)}
                          className="w-full text-center font-black text-sm text-slate-900 outline-none border-none bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => onNumericPermissionChange('max_pets', formData.permissions.max_pets + 1)}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer border-none"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="text-slate-500 font-semibold text-xs whitespace-nowrap">
                        mascota{formData.permissions.max_pets !== 1 ? 's' : ''} por tutor
                      </span>
                    </div>
                  )}
                </div>

                {/* Control 2: Videoconsultas HD / Mes */}
                <div className="space-y-2 pt-3 border-t border-slate-200/70">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                      <Video size={15} className="text-indigo-600" />
                      <span>Videoconsultas HD Incluidas / Mes:</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => onNumericPermissionChange('telemedicine_calls', formData.permissions.telemedicine_calls >= 999 ? 0 : 999)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer border-none ${
                        formData.permissions.telemedicine_calls >= 999
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-slate-200 text-slate-700 hover:bg-slate-300'
                      }`}
                    >
                      <InfinityIcon size={13} />
                      <span>Ilimitadas</span>
                    </button>
                  </div>

                  {formData.permissions.telemedicine_calls >= 999 ? (
                    <div className="p-3 bg-white border border-slate-200 rounded-xl text-center font-bold text-indigo-600 flex items-center justify-center gap-1.5">
                      <InfinityIcon size={16} />
                      <span>Videoconsultas HD Ilimitadas al mes</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-white rounded-xl border border-slate-200 p-1 flex-1 shadow-2xs">
                        <button
                          type="button"
                          onClick={() => onNumericPermissionChange('telemedicine_calls', Math.max(0, formData.permissions.telemedicine_calls - 1))}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer border-none"
                        >
                          <Minus size={14} />
                        </button>
                        <input
                          type="number"
                          min="0"
                          max="998"
                          value={formData.permissions.telemedicine_calls}
                          onChange={e => onNumericPermissionChange('telemedicine_calls', parseInt(e.target.value) || 0)}
                          className="w-full text-center font-black text-sm text-slate-900 outline-none border-none bg-transparent"
                        />
                        <button
                          type="button"
                          onClick={() => onNumericPermissionChange('telemedicine_calls', formData.permissions.telemedicine_calls + 1)}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center justify-center cursor-pointer border-none"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <span className="text-slate-500 font-semibold text-xs whitespace-nowrap">
                        {formData.permissions.telemedicine_calls === 0 ? '(Copago por consulta)' : 'consultas / mes'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Control 3: Descuento en Tienda */}
                <div className="space-y-2 pt-3 border-t border-slate-200/70">
                  <div className="flex items-center justify-between">
                    <label className="font-bold text-slate-800 flex items-center gap-1.5 text-xs">
                      <Percent size={15} className="text-emerald-600" />
                      <span>Descuento en Tienda:</span>
                    </label>
                    <span className="font-black text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md text-xs">
                      {formData.permissions.store_discount_pct}% dto.
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      step="1"
                      value={formData.permissions.store_discount_pct}
                      onChange={e => onNumericPermissionChange('store_discount_pct', parseInt(e.target.value) || 0)}
                      className="flex-1 accent-emerald-600 cursor-pointer"
                    />
                    <div className="flex items-center bg-white rounded-xl border border-slate-200 p-1 w-20 shadow-2xs">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={formData.permissions.store_discount_pct}
                        onChange={e => onNumericPermissionChange('store_discount_pct', parseInt(e.target.value) || 0)}
                        className="w-full text-center font-bold text-xs text-slate-900 outline-none border-none bg-transparent"
                      />
                      <span className="text-slate-400 font-bold pr-1">%</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Switches de Módulos Sanitarios */}
              <div className="space-y-2.5 p-4 bg-slate-50 border border-slate-200/80 rounded-2xl">
                <span className="font-extrabold text-slate-800 block">Módulos Sanitarios & Asistencia:</span>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.permissions.ai_assistant}
                    onChange={() => onPermissionToggle('ai_assistant')}
                    className="rounded text-vp-coral"
                  />
                  <span className="font-medium text-slate-800">Acceso 24/7 al Asistente IA Veterinario</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.permissions.emergency_24_7}
                    onChange={() => onPermissionToggle('emergency_24_7')}
                    className="rounded text-vp-coral"
                  />
                  <span className="font-medium text-slate-800">Línea de Urgencias Médicas Prioritaria 24/7</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.permissions.export_pdf}
                    onChange={() => onPermissionToggle('export_pdf')}
                    className="rounded text-vp-coral"
                  />
                  <span className="font-medium text-slate-800">Descarga de Historial y Pasaporte en PDF</span>
                </label>
              </div>
            </div>
          )}

          {/* TAB 3: BENEFICIOS COMERCIALES */}
          {modalTab === 'features' && (
            <div className="space-y-4 animate-in fade-in">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Añadir Nuevo Beneficio Visible:</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newFeatureText}
                    onChange={e => onNewFeatureTextChange(e.target.value)}
                    placeholder="Ej. Envío gratis sin compra mínima"
                    className="flex-1 p-2.5 rounded-xl border border-slate-200 text-xs"
                  />
                  <button
                    type="button"
                    onClick={onAddFeature}
                    className="px-4 py-2 bg-slate-900 text-white rounded-xl font-bold cursor-pointer border-none"
                  >
                    Añadir
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 pt-2">
                <span className="font-extrabold text-slate-700 block">Lista de Beneficios Configurados:</span>
                <div className="flex flex-wrap gap-2">
                  {formData.features.map((f, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-medium"
                    >
                      <span>{f}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveFeature(idx)}
                        className="text-slate-400 hover:text-rose-600 bg-transparent border-none cursor-pointer p-0"
                      >
                        ✕
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer border-none"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="py-2.5 px-5 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer border-none disabled:opacity-50"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              <span>{isCreating ? 'Crear Plan' : 'Guardar Configuración'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
