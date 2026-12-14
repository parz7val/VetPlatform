'use client'

import React, { useState } from 'react'
import {
  Layers,
  CheckCircle2,
  AlertCircle,
  Plus,
  RotateCcw,
  Eye,
  Table,
} from 'lucide-react'
import type { PlanPermissions, UserPlanData } from '@/services/plans/plan-permissions.service'
import { CANONICAL_PLANS, DEFAULT_BASIC_PERMISSIONS } from '@/services/plans/plan-permissions.service'
import { PlansCardsGrid } from './components/PlansCardsGrid'
import { PlansMatrixTable } from './components/PlansMatrixTable'
import { PlansBillingPreview } from './components/PlansBillingPreview'
import { PlanEditorModal } from './components/PlanEditorModal'

interface UserPlansManagerProps {
  plans: UserPlanData[]
}

export default function UserPlansManager({ plans: initialPlans }: UserPlansManagerProps) {
  const [plans, setPlans] = useState<UserPlanData[]>(initialPlans)
  const [activeView, setActiveView] = useState<'cards' | 'matrix' | 'preview'>('cards')
  const [platformFilter, setPlatformFilter] = useState<'all' | 'web' | 'mobile_apk'>('all')
  const [editingPlan, setEditingPlan] = useState<UserPlanData | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [modalTab, setModalTab] = useState<'general' | 'limits' | 'features'>('general')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [newFeatureText, setNewFeatureText] = useState('')
  const [previewBilling, setPreviewBilling] = useState<'monthly' | 'annual'>('monthly')

  // Estado del Formulario
  const [formData, setFormData] = useState<{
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
  }>({
    name: '',
    price_per_seat: 0,
    features: [],
    permissions: { ...DEFAULT_BASIC_PERMISSIONS },
    is_active: true,
    sort_order: 1,
    platform: 'web',
    product_id: '',
    billing_provider: 'stripe',
    currency: 'EUR',
    interval: 'monthly',
  })

  // Conteo y filtrado segmentado
  const allCount = plans.length
  const webCount = plans.filter(p => p.platform === 'web' || (!p.platform && p.price_per_seat > 0)).length
  const mobileCount = plans.filter(p => p.platform === 'mobile_apk').length

  const filteredPlans = plans.filter(p => {
    if (platformFilter === 'all') return true
    if (platformFilter === 'web') return p.platform === 'web' || p.platform === 'universal' || !p.platform
    if (platformFilter === 'mobile_apk') return p.platform === 'mobile_apk' || p.platform === 'universal'
    return true
  })

  const openCreateModal = () => {
    setIsCreating(true)
    setEditingPlan(null)
    setModalTab('general')
    setFormData({
      name: 'Nuevo Plan Personalizado',
      price_per_seat: 12.99,
      features: ['2 Mascotas registradas', '1 Videoconsulta HD al mes', '5% Dto en Tienda'],
      permissions: {
        max_pets: 2,
        telemedicine_calls: 1,
        ai_assistant: true,
        emergency_24_7: false,
        store_discount_pct: 5,
        export_pdf: true,
        automated_reminders: true,
      },
      is_active: true,
      sort_order: plans.length + 1,
      platform: platformFilter === 'mobile_apk' ? 'mobile_apk' : 'web',
      product_id: '',
      billing_provider: platformFilter === 'mobile_apk' ? 'revenuecat' : 'stripe',
      currency: 'EUR',
      interval: 'monthly',
    })
    setError(null)
    setSuccess(null)
  }

  const openEditModal = (plan: UserPlanData) => {
    setEditingPlan(plan)
    setIsCreating(false)
    setModalTab('general')
    setFormData({
      name: plan.name,
      price_per_seat: plan.price_per_seat,
      features: [...(plan.features || [])],
      permissions: {
        ...DEFAULT_BASIC_PERMISSIONS,
        ...(plan.permissions || {}),
      },
      is_active: plan.is_active,
      sort_order: plan.sort_order || 1,
      platform: plan.platform || 'web',
      product_id: plan.product_id || '',
      billing_provider: plan.billing_provider || (plan.platform === 'mobile_apk' ? 'revenuecat' : 'stripe'),
      currency: plan.currency || 'EUR',
      interval: plan.interval || 'monthly',
    })
    setError(null)
    setSuccess(null)
  }

  const handleCloseModal = () => {
    setEditingPlan(null)
    setIsCreating(false)
    setError(null)
  }

  const handleAddFeature = () => {
    if (!newFeatureText.trim()) return
    setFormData(prev => ({
      ...prev,
      features: [...prev.features, newFeatureText.trim()],
    }))
    setNewFeatureText('')
  }

  const handleRemoveFeature = (index: number) => {
    setFormData(prev => ({
      ...prev,
      features: prev.features.filter((_, i) => i !== index),
    }))
  }

  const handlePermissionToggle = (key: keyof PlanPermissions) => {
    setFormData(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: !prev.permissions[key],
      },
    }))
  }

  const handleNumericPermissionChange = (key: keyof PlanPermissions, value: number) => {
    setFormData(prev => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [key]: Math.max(0, isNaN(value) ? 0 : value),
      },
    }))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setSuccess(null)

    try {
      if (!formData.name.trim()) {
        throw new Error('El nombre del plan no puede estar vacío.')
      }

      const method = isCreating ? 'POST' : 'PUT'
      const payload = isCreating
        ? formData
        : { id: editingPlan?.id, ...formData }

      const res = await fetch('/api/admin/plans', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      const data = await res.json()
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al guardar el plan')
      }

      if (isCreating) {
        setPlans(prev => [...prev, data.plan])
        setSuccess('¡Plan creado y activado en el sistema!')
      } else {
        setPlans(prev => prev.map(p => p.id === editingPlan?.id ? data.plan : p))
        setSuccess('¡Configuración de plan y permisos actualizada!')
      }

      handleCloseModal()
      setTimeout(() => setSuccess(null), 3500)
    } catch (err: any) {
      setError(err.message || 'Error al procesar la solicitud')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar el plan "${name}"? Los tutores asignados pasarán al plan básico.`)) {
      return
    }

    try {
      const res = await fetch(`/api/admin/plans?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al eliminar el plan')
      }

      setPlans(prev => prev.filter(p => p.id !== id))
      setSuccess(`Plan "${name}" eliminado correctamente.`)
      setTimeout(() => setSuccess(null), 3000)
    } catch (err: any) {
      setError(err.message || 'Error al eliminar el plan')
    }
  }

  const handleResetCanonical = async () => {
    if (!confirm('¿Restablecer los 3 planes canónicos por defecto (Básico, Pro, Premium)?')) {
      return
    }

    setSaving(true)
    try {
      for (const p of plans) {
        await fetch(`/api/admin/plans?id=${p.id}`, { method: 'DELETE' })
      }
      for (const cp of CANONICAL_PLANS) {
        await fetch('/api/admin/plans', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(cp),
        })
      }
      const res = await fetch('/api/admin/plans')
      const data = await res.json()
      if (data.plans) {
        setPlans(data.plans)
      }
      setSuccess('Planes restablecidos a la configuración oficial recomendada.')
      setTimeout(() => setSuccess(null), 3500)
    } catch (err: any) {
      setError(err.message || 'Error al restablecer los planes')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6 text-slate-800">
      {/* 1. Header & Controles de Vista */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-vp-coral text-[10px] font-extrabold tracking-wider uppercase">
                Feature Gating & Monetización
              </span>
              <span className="text-xs text-slate-400 font-mono">Totalmente Personalizable</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Studio de Planes & Permisos de Usuario
            </h1>
            <p className="text-xs text-slate-500 mt-1 max-w-2xl">
              Configura de forma libre e intuitiva los límites numéricos de mascotas, videoconsultas, porcentajes de descuento y módulos sanitarios de cada plan.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleResetCanonical}
              disabled={saving}
              className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border-none"
            >
              <RotateCcw size={14} />
              <span>Restablecer Planes Canónicos</span>
            </button>

            <button
              type="button"
              onClick={openCreateModal}
              className="py-2.5 px-4 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer border-none"
            >
              <Plus size={15} />
              <span>Crear Nuevo Plan</span>
            </button>
          </div>
        </div>

        {/* Selector de Modos de Vista */}
        <div className="flex bg-slate-100 p-1 rounded-2xl gap-1 max-w-md">
          <button
            type="button"
            onClick={() => setActiveView('cards')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
              activeView === 'cards' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800 bg-transparent'
            }`}
          >
            <Layers size={14} className={activeView === 'cards' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Tarjetas de Plan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('matrix')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
              activeView === 'matrix' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800 bg-transparent'
            }`}
          >
            <Table size={14} className={activeView === 'matrix' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Matriz Comparativa</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveView('preview')}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer border-none ${
              activeView === 'preview' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-800 bg-transparent'
            }`}
          >
            <Eye size={14} className={activeView === 'preview' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Vista Tutor</span>
          </button>
        </div>

        {/* Filtros Segmentados de Plataforma & Pasarela */}
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
          <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider mr-1">
            Plataforma:
          </span>
          <button
            type="button"
            onClick={() => setPlatformFilter('all')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
              platformFilter === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>Todos</span>
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">{allCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatformFilter('web')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
              platformFilter === 'web'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>🌐 Planes Web (Stripe)</span>
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">{webCount}</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatformFilter('mobile_apk')}
            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer border-none flex items-center gap-1.5 ${
              platformFilter === 'mobile_apk'
                ? 'bg-purple-600 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <span>📱 Planes Móviles APK (Google Play / RevenueCat)</span>
            <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">{mobileCount}</span>
          </button>
        </div>
      </div>

      {/* Feedback Alerts */}
      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200/80 rounded-2xl flex items-center gap-2 text-xs font-bold text-emerald-800 animate-in fade-in">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && !editingPlan && !isCreating && (
        <div className="p-4 bg-rose-50 border border-rose-200/80 rounded-2xl flex items-center gap-2 text-xs font-bold text-rose-800 animate-in fade-in">
          <AlertCircle size={16} className="text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* 2. Vistas Renderizadas por Subcomponente */}
      {activeView === 'cards' && (
        <PlansCardsGrid
          plans={filteredPlans}
          onEditPlan={openEditModal}
          onDeletePlan={handleDelete}
        />
      )}

      {activeView === 'matrix' && (
        <PlansMatrixTable plans={filteredPlans} />
      )}

      {activeView === 'preview' && (
        <PlansBillingPreview
          plans={filteredPlans}
          previewBilling={previewBilling}
          onPreviewBillingChange={setPreviewBilling}
        />
      )}

      {/* 3. Modal CRUD de Edición/Creación */}
      <PlanEditorModal
        isOpen={Boolean(editingPlan || isCreating)}
        isCreating={isCreating}
        planName={formData.name}
        modalTab={modalTab}
        onModalTabChange={setModalTab}
        formData={formData}
        onFormDataChange={setFormData}
        newFeatureText={newFeatureText}
        onNewFeatureTextChange={setNewFeatureText}
        onAddFeature={handleAddFeature}
        onRemoveFeature={handleRemoveFeature}
        onPermissionToggle={handlePermissionToggle}
        onNumericPermissionChange={handleNumericPermissionChange}
        onClose={handleCloseModal}
        onSave={handleSave}
        saving={saving}
      />
    </div>
  )
}
