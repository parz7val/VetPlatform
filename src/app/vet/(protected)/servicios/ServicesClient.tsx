'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { Plus, AlertCircle, CheckCircle2, X } from 'lucide-react'
import PageHeader from '@/components/shared/PageHeader'
import {
  parseDescriptionAndColor,
  buildDescriptionWithColor,
  type MedicalService
} from '@/services/vet/services.utils'
import {
  upsertServiceAction,
  toggleServiceActiveAction,
  deleteServiceAction,
  autoCategorizeServicesAction
} from '@/app/actions/services'

import ServicesTable from './components/ServicesTable'
import ServiceForm from './components/ServiceForm'

interface ServicesClientProps {
  initialServices: MedicalService[]
}

function ServicesClientContent({ initialServices }: ServicesClientProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const [services, setServices] = useState<MedicalService[]>(initialServices)

  // Banners UX No Bloqueantes
  const [errorBanner, setErrorBanner] = useState<string | null>(null)
  const [successBanner, setSuccessBanner] = useState<string | null>(null)

  // Form state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedService, setSelectedService] = useState<MedicalService | null>(null)
  const [formName, setFormName] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formClinicalCategory, setFormClinicalCategory] = useState<import('@/services/vet/services.utils').ClinicalCategory | ''>('')
  const [formDuration, setFormDuration] = useState('30')
  const [formRestMinutes, setFormRestMinutes] = useState('0')
  const [formIsEmergency, setFormIsEmergency] = useState(false)
  const [formPrice, setFormPrice] = useState('')
  const [formColor, setFormColor] = useState('#3b82f6')
  const [isEditing, setIsEditing] = useState(false)
  const [colorDropdownOpen, setColorDropdownOpen] = useState(false)
  const [formImages, setFormImages] = useState<string[]>([])

  // Form state — policies
  const [formModality, setFormModality] = useState<'presencial' | 'videollamada' | 'ambas'>('presencial')
  const [formCancellationPolicy, setFormCancellationPolicy] = useState<'2h' | '8h' | '24h' | 'never'>('2h')
  const [formIsHomeService, setFormIsHomeService] = useState(false)
  const [formIsBundleable, setFormIsBundleable] = useState(true)

  const [isSaving, setIsSaving] = useState(false)
  const [isAutoCategorizing, setIsAutoCategorizing] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const handleAutoCategorize = async () => {
    setIsAutoCategorizing(true)
    setErrorBanner(null)
    setSuccessBanner(null)
    try {
      const res = await autoCategorizeServicesAction()
      if (res.success) {
        setSuccessBanner(`✨ ¡Se han categorizado y reactivado ${res.count} servicio(s) automáticamente!`)
        router.refresh()
      } else {
        setErrorBanner(res.error || 'Error al categorizar los servicios automáticamente')
      }
    } catch (err: any) {
      setErrorBanner(err.message || 'Error al procesar la categorización inteligente')
    } finally {
      setIsAutoCategorizing(false)
    }
  }

  useEffect(() => { setServices(initialServices) }, [initialServices])

  useEffect(() => {
    const editId = searchParams.get('edit')
    const action = searchParams.get('action')

    if (editId) {
      const s = initialServices.find(srv => srv.id === editId)
      if (s) {
        populateForm(s)
        setIsModalOpen(true)
      }
    } else if (action === 'new') {
      setSelectedService(null)
      setFormName('')
      setFormDescription('')
      setFormClinicalCategory('')
      setFormDuration('30')
      setFormRestMinutes('0')
      setFormIsEmergency(false)
      setFormPrice('')
      setFormColor('#3b82f6')
      setFormModality('presencial')
      setFormCancellationPolicy('2h')
      setFormIsHomeService(false)
      setFormIsBundleable(true)
      setIsEditing(false)
      setColorDropdownOpen(false)
      setFormImages([])
      setIsModalOpen(true)
    }
  }, [searchParams, initialServices])

  function populateForm(s: MedicalService) {
    const { color, cleanDesc } = parseDescriptionAndColor(s.description)
    setSelectedService(s)
    setFormName(s.name)
    setFormDescription(cleanDesc)
    setFormClinicalCategory(s.clinical_category ?? '')
    setFormDuration(s.duration_minutes.toString())
    setFormRestMinutes((s.rest_minutes ?? 0).toString())
    setFormIsEmergency(s.is_emergency ?? false)
    setFormPrice(s.price.toString())
    setFormColor(color)
    setFormModality(s.modality ?? 'presencial')
    setFormCancellationPolicy((s.cancellation_policy as '2h' | '8h' | '24h' | 'never') ?? '2h')
    setFormIsHomeService(s.is_home_service ?? false)
    setFormIsBundleable(s.is_bundleable ?? true)
    setIsEditing(true)

    const savedImages = localStorage.getItem(`service_images_${s.id}`)
    if (savedImages) {
      try { setFormImages(JSON.parse(savedImages)) } catch { setFormImages([]) }
    } else {
      const defaultServiceImages = [
        'https://images.unsplash.com/photo-1584132967334-10e028bd69f7?q=80&w=600&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?q=80&w=600&auto=format&fit=crop',
        'https://images.unsplash.com/photo-1576091160550-2173dba999ef?q=80&w=600&auto=format&fit=crop'
      ]
      setFormImages(defaultServiceImages)
      localStorage.setItem(`service_images_${s.id}`, JSON.stringify(defaultServiceImages))
    }
  }

  const handleEditClick = (service: MedicalService) => {
    populateForm(service)
    setIsModalOpen(true)
    const params = new URLSearchParams(searchParams.toString())
    params.set('edit', service.id)
    params.delete('action')
    router.push(`${pathname}?${params.toString()}`)
  }

  const handleNewClick = () => {
    handleResetToNew(false)
    setIsModalOpen(true)
    const params = new URLSearchParams(searchParams.toString())
    params.set('action', 'new')
    params.delete('edit')
    router.push(`${pathname}?${params.toString()}`)
  }

  function handleResetToNew(updateUrl = true) {
    setSelectedService(null)
    setFormName('')
    setFormDescription('')
    setFormClinicalCategory('')
    setFormDuration('30')
    setFormRestMinutes('0')
    setFormIsEmergency(false)
    setFormPrice('')
    setFormColor('#3b82f6')
    setFormModality('presencial')
    setFormCancellationPolicy('2h')
    setFormIsHomeService(false)
    setFormIsBundleable(true)
    setIsEditing(false)
    setColorDropdownOpen(false)
    setFormImages([])
    setIsModalOpen(false)
    if (updateUrl) {
      router.push(pathname)
    }
  }

  const handleToggleActive = async (service: MedicalService) => {
    if (togglingId) return
    setErrorBanner(null)
    setSuccessBanner(null)
    setTogglingId(service.id)
    const newActive = !service.is_active
    setServices(prev => prev.map(s => s.id === service.id ? { ...s, is_active: newActive } : s))

    const res = await toggleServiceActiveAction(service.id, newActive)
    if (!res.success) {
      setErrorBanner(res.error || 'Error al cambiar la disponibilidad del servicio.')
      setServices(prev => prev.map(s => s.id === service.id ? { ...s, is_active: service.is_active } : s))
    } else {
      setSuccessBanner(`Disponibilidad de "${service.name}" actualizada.`)
      router.refresh()
    }
    setTogglingId(null)
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorBanner(null)
    setSuccessBanner(null)

    if (!formName.trim()) { setErrorBanner('El nombre del servicio es obligatorio.'); return }
    if (!formClinicalCategory) { setErrorBanner('Debe seleccionar una categoría clínica para el servicio.'); return }
    const priceNum = parseFloat(formPrice)
    if (isNaN(priceNum) || priceNum < 0) { setErrorBanner('El precio debe ser un número mayor o igual a 0.'); return }

    setIsSaving(true)
    const finalDescription = buildDescriptionWithColor(formDescription, formColor)

    const payload: Partial<MedicalService> = {
      name:                formName.trim(),
      price:               priceNum,
      duration_minutes:    parseInt(formDuration, 10),
      rest_minutes:        parseInt(formRestMinutes, 10) || 0,
      is_emergency:        formIsEmergency,
      description:         finalDescription,
      modality:            formModality,
      clinical_category:   formClinicalCategory,
      cancellation_policy: formCancellationPolicy,
      is_home_service:     formIsHomeService,
      is_bundleable:       formIsBundleable,
      available_regions:   selectedService?.available_regions ?? [],
    }

    if (selectedService) {
      payload.id = selectedService.id
      payload.is_active = selectedService.is_active
      payload.location_lat = selectedService.location_lat
      payload.location_lng = selectedService.location_lng
      payload.location_address = selectedService.location_address
    } else {
      payload.is_active = true
    }

    const res = await upsertServiceAction(payload)
    if (res.success) {
      setSuccessBanner(`Servicio "${payload.name}" guardado correctamente.`)
      handleResetToNew(true)
      router.refresh()
    } else {
      setErrorBanner(res.error || 'Error al guardar el servicio.')
    }
    setIsSaving(false)
  }

  const handleDeleteService = async (id: string, name: string) => {
    if (!confirm(`¿Estás seguro de eliminar el servicio "${name}"?`)) return
    setErrorBanner(null)
    setSuccessBanner(null)

    const res = await deleteServiceAction(id)
    if (res.success) {
      setSuccessBanner(`Servicio "${name}" eliminado correctamente.`)
      setServices(prev => prev.filter(s => s.id !== id))
      if (selectedService?.id === id) {
        handleResetToNew(true)
      }
      router.refresh()
    } else {
      setErrorBanner(res.error || 'Error al eliminar el servicio.')
    }
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '24px 16px 48px' }}>
      {/* Cabecera */}
      <PageHeader
        title="Catálogo de Servicios"
        subtitle="Gestiona los tratamientos, precios y duraciones de tus consultas médicas."
        actions={
          <button
            onClick={handleNewClick}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] text-white text-xs font-bold transition-colors cursor-pointer border-none shadow-xs"
          >
            <Plus size={15} />
            <span>Nuevo servicio</span>
          </button>
        }
      />

      {/* Banners UX */}
      {errorBanner && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-red-700 text-xs font-medium animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <AlertCircle size={16} className="text-red-500 flex-shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button onClick={() => setErrorBanner(null)} className="text-red-400 hover:text-red-600 bg-transparent border-none cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {successBanner && (
        <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-emerald-800 text-xs font-medium animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={16} className="text-emerald-500 flex-shrink-0" />
            <span>{successBanner}</span>
          </div>
          <button onClick={() => setSuccessBanner(null)} className="text-emerald-400 hover:text-emerald-600 bg-transparent border-none cursor-pointer">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Tabla / Grid de Servicios */}
      <div className="mb-8">
        <ServicesTable
          services={services}
          togglingId={togglingId}
          onNewClick={handleNewClick}
          onEditClick={handleEditClick}
          onToggleActive={handleToggleActive}
          onDeleteService={(s) => handleDeleteService(s.id, s.name)}
          onAutoCategorize={handleAutoCategorize}
          isAutoCategorizing={isAutoCategorizing}
        />
      </div>

      {/* Modal de Creación / Edición de Servicio */}
      <ServiceForm
        isOpen={isModalOpen}
        onClose={() => handleResetToNew(true)}
        isEditing={isEditing}
        selectedService={selectedService}
        formName={formName}
        setFormName={setFormName}
        formDescription={formDescription}
        setFormDescription={setFormDescription}
        formClinicalCategory={formClinicalCategory}
        setFormClinicalCategory={setFormClinicalCategory}
        formDuration={formDuration}
        setFormDuration={setFormDuration}
        formRestMinutes={formRestMinutes}
        setFormRestMinutes={setFormRestMinutes}
        formIsEmergency={formIsEmergency}
        setFormIsEmergency={setFormIsEmergency}
        formPrice={formPrice}
        setFormPrice={setFormPrice}
        formColor={formColor}
        setFormColor={setFormColor}
        colorDropdownOpen={colorDropdownOpen}
        setColorDropdownOpen={setColorDropdownOpen}
        formModality={formModality}
        setFormModality={setFormModality}
        formCancellationPolicy={formCancellationPolicy}
        setFormCancellationPolicy={setFormCancellationPolicy}
        formIsHomeService={formIsHomeService}
        setFormIsHomeService={setFormIsHomeService}
        formIsBundleable={formIsBundleable}
        setFormIsBundleable={setFormIsBundleable}
        formImages={formImages}
        setFormImages={setFormImages}
        isSaving={isSaving}
        onSave={handleSave}
        onReset={() => handleResetToNew(true)}
      />
    </div>
  )
}

export default function ServicesClient(props: ServicesClientProps) {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-400">Cargando catálogo...</div>}>
      <ServicesClientContent {...props} />
    </Suspense>
  )
}
