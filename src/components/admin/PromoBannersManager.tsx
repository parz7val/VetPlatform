'use client'

import React, { useState, useEffect } from 'react'
import {
  Megaphone,
  Plus,
  Trash2,
  Edit3,
  X,
  Loader2,
  ArrowRight,
  Shield,
  Eye,
  MousePointer,
  MapPin,
  Palette,
  Link2,
  Image as ImageIcon,
} from 'lucide-react'
import type { PromoBanner } from '@/types'
import { VpSelect, type VpSelectOption } from '@/components/shared/VpSelect'

// ── UBICACIONES DE PUBLICIDAD EN LA APP ────────────────────────
const PLACEMENT_OPTIONS: VpSelectOption[] = [
  {
    value: 'dashboard_owner',
    label: '🏠 Inicio del Tutor (Dashboard Banner)',
    description: 'Rotador publicitario principal en el inicio del dueño de mascota.',
  },
  {
    value: 'store_header',
    label: '🛒 Cabecera de la Tienda de Productos',
    description: 'Banner promocional superior en el catálogo y tienda.',
  },
  {
    value: 'pet_health_card',
    label: '🐾 Ficha Médica & Salud de Mascota',
    description: 'Tarjeta promocional destacada en el perfil de la mascota.',
  },
]

const DESTINATION_OPTIONS: VpSelectOption[] = [
  {
    value: '/owner/plans',
    label: '🛡️ Contratar Plan de Salud',
    description: 'Lleva a la página de planes de salud (/owner/plans).',
  },
  {
    value: '/marketplace?category=antiparasitarios',
    label: '🛍️ Tienda de Antiparasitarios',
    description: 'Filtra la tienda en categoría antiparasitarios.',
  },
  {
    value: '/owner/appointments',
    label: '📅 Agendar Cita Veterinaria',
    description: 'Abre el flujo de reserva de cita médica.',
  },
  {
    value: '/owner/dashboard#tips',
    label: '💡 Consejos & Tips de Salud',
    description: 'Desplaza al bloque de consejos de salud.',
  },
  {
    value: 'custom',
    label: '🔗 Enlace Personalizado...',
    description: 'Escribe una dirección o ruta personalizada.',
  },
]

const IMAGE_OPTIONS: VpSelectOption[] = [
  {
    value: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80',
    label: '🐶 Perros & Gatos (Plan de Salud)',
    description: 'Ilustración fotográfica de perro y gato jugando.',
  },
  {
    value: 'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?auto=format&fit=crop&w=400&q=80',
    label: '💊 Antiparasitarios & Medicina',
    description: 'Imagen de frasco y productos de cuidado veterinario.',
  },
  {
    value: 'https://images.unsplash.com/photo-1537151608828-ea2b11777ee8?auto=format&fit=crop&w=400&q=80',
    label: '🩺 Consulta & Chequeo Vet',
    description: 'Fotografía de revisión médica veterinaria.',
  },
  {
    value: 'custom',
    label: '📷 URL de Imagen Personalizada...',
    description: 'Ingresa un enlace directo a una imagen de internet.',
  },
]

const THEME_OPTIONS = [
  {
    id: 'coral',
    label: 'Rosa Coral (Plan de Salud)',
    bgGradient: 'from-red-50/70 via-red-50/40 to-amber-50/30',
    colorClass: 'bg-red-500',
  },
  {
    id: 'blue',
    label: 'Azul Cobalto (Tienda / Oferta)',
    bgGradient: 'from-blue-50/70 via-blue-50/40 to-indigo-50/30',
    colorClass: 'bg-blue-500',
  },
  {
    id: 'emerald',
    label: 'Verde Esmeralda (Salud & Chequeo)',
    bgGradient: 'from-emerald-50/70 via-emerald-50/40 to-teal-50/30',
    colorClass: 'bg-emerald-500',
  },
  {
    id: 'purple',
    label: 'Púrpura Mágico (Exclusivo)',
    bgGradient: 'from-purple-50/70 via-purple-50/40 to-pink-50/30',
    colorClass: 'bg-purple-500',
  },
]

export default function PromoBannersManager() {
  const [banners, setBanners] = useState<PromoBanner[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Form State with friendly defaults
  const [formData, setFormData] = useState({
    title: 'Plan de Salud',
    subtitle: 'Cuida de su salud todo el año con ventajas exclusivas.',
    tag: 'NUEVO',
    ctaText: 'Contratar Plan',
    placementLocation: 'dashboard_owner',
    destinationChoice: '/owner/plans',
    customUrl: '',
    bgGradient: 'from-red-50/70 via-red-50/40 to-amber-50/30',
    imageChoice: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80',
    customImageUrl: '',
    iconName: 'Shield',
  })

  const fetchBanners = async (signal?: AbortSignal) => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/promo-banners', { signal })
      const data = await res.json()
      if (res.ok && data.banners) {
        setBanners(data.banners)
      }
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('[PromoBannersManager] Fetch error:', err?.message || err)
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    fetchBanners(controller.signal)
    return () => controller.abort()
  }, [])

  const handleOpenCreate = () => {
    setEditingBannerId(null)
    setFormData({
      title: 'Plan de Salud',
      subtitle: 'Cuida de su salud todo el año con ventajas exclusivas.',
      tag: 'NUEVO',
      ctaText: 'Contratar Plan',
      placementLocation: 'dashboard_owner',
      destinationChoice: '/owner/plans',
      customUrl: '',
      bgGradient: 'from-red-50/70 via-red-50/40 to-amber-50/30',
      imageChoice: 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80',
      customImageUrl: '',
      iconName: 'Shield',
    })
    setShowModal(true)
  }

  const handleOpenEdit = (banner: PromoBanner) => {
    setEditingBannerId(banner.id)
    const isPresetDest = DESTINATION_OPTIONS.some(p => p.value === banner.ctaUrl)
    const isPresetImg = IMAGE_OPTIONS.some(p => p.value === banner.imageUrl)

    setFormData({
      title: banner.title,
      subtitle: banner.subtitle,
      tag: banner.tag,
      ctaText: banner.ctaText,
      placementLocation: banner.placementLocation || 'dashboard_owner',
      destinationChoice: isPresetDest ? banner.ctaUrl : 'custom',
      customUrl: isPresetDest ? '' : banner.ctaUrl,
      bgGradient: banner.bgGradient || 'from-red-50/70 via-red-50/40 to-amber-50/30',
      imageChoice: isPresetImg ? (banner.imageUrl || '') : 'custom',
      customImageUrl: isPresetImg ? '' : (banner.imageUrl || ''),
      iconName: banner.iconName || 'Shield',
    })
    setShowModal(true)
  }

  const toggleStatus = async (banner: PromoBanner) => {
    const newStatus = !banner.isActive
    setBanners(prev => prev.map(b => (b.id === banner.id ? { ...b, isActive: newStatus } : b)))

    try {
      await fetch('/api/admin/promo-banners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: banner.id, isActive: newStatus }),
      })
    } catch (err) {
      console.error('[PromoBannersManager] Toggle status error:', err)
      setBanners(prev => prev.map(b => (b.id === banner.id ? { ...b, isActive: banner.isActive } : b)))
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('¿Seguro que deseas eliminar este banner publicitario?')) return
    setBanners(prev => prev.filter(b => b.id !== id))

    try {
      await fetch(`/api/admin/promo-banners?id=${id}`, { method: 'DELETE' })
    } catch (err) {
      console.error('[PromoBannersManager] Delete error:', err)
    }
  }

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formData.title.trim()) return

    const finalCtaUrl = formData.destinationChoice === 'custom'
      ? (formData.customUrl.trim() || '/owner/plans')
      : formData.destinationChoice

    const finalImageUrl = formData.imageChoice === 'custom'
      ? (formData.customImageUrl.trim() || 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80')
      : formData.imageChoice

    const payload = {
      title: formData.title,
      subtitle: formData.subtitle,
      tag: formData.tag,
      ctaText: formData.ctaText,
      ctaUrl: finalCtaUrl,
      imageUrl: finalImageUrl,
      bgGradient: formData.bgGradient,
      iconName: formData.iconName,
      placementLocation: formData.placementLocation,
    }

    setSaving(true)
    try {
      if (editingBannerId) {
        const res = await fetch('/api/admin/promo-banners', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: editingBannerId, ...payload }),
        })
        const data = await res.json()
        if (res.ok && data.banner) {
          setBanners(prev => prev.map(b => (b.id === editingBannerId ? data.banner : b)))
          setShowModal(false)
        }
      } else {
        const res = await fetch('/api/admin/promo-banners', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
        const data = await res.json()
        if (res.ok && data.banner) {
          setBanners(prev => [...prev, data.banner])
          setShowModal(false)
        }
      }
    } catch (err) {
      console.error('[PromoBannersManager] Save error:', err)
    } finally {
      setSaving(false)
    }
  }

  const previewImageUrl = formData.imageChoice === 'custom' ? (formData.customImageUrl || 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80') : formData.imageChoice
  const selectedPlacementLabel = PLACEMENT_OPTIONS.find(p => p.value === formData.placementLocation)?.label || '🏠 Inicio del Tutor'

  return (
    <div className="space-y-6">
      {/* Header Container */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs flex items-center justify-between flex-wrap gap-4">
        <div>
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2 m-0">
            <Megaphone size={18} className="text-[var(--vp-coral)]" />
            <span>Gestor Visual de Banners Publicitarios</span>
          </h3>
          <p className="text-xs text-slate-500 mt-1 m-0">
            Administra las tarjetas promocionales que rotan en el Inicio del Tutor, Tienda y Fichas de Salud.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-2 bg-[var(--vp-coral)] hover:bg-red-600 text-white font-extrabold text-xs px-5 py-2.5 rounded-2xl transition-all cursor-pointer border-none shadow-md shadow-red-500/20 active:scale-95"
        >
          <Plus size={16} />
          <span>Nuevo Banner Publicitario</span>
        </button>
      </div>

      {/* Main List of Banners (Rendered as REAL DIDACTIC CARD PREVIEWS) */}
      {loading ? (
        <div className="flex items-center justify-center py-16 text-slate-400 gap-2 bg-white rounded-3xl border border-slate-100">
          <Loader2 size={24} className="animate-spin text-[var(--vp-coral)]" />
          <span className="text-xs font-bold text-slate-600">Cargando previsualizador de banners...</span>
        </div>
      ) : (
        <div className="space-y-5">
          {banners.map((banner, idx) => {
            const placementText = banner.placementLocation === 'store_header'
              ? '🛒 Cabecera de la Tienda de Productos'
              : banner.placementLocation === 'pet_health_card'
              ? '🐾 Ficha Médica de Mascota'
              : '🏠 Inicio del Tutor (Dashboard Banner)'

            return (
              <div
                key={banner.id}
                className={`rounded-3xl border transition-all duration-300 overflow-hidden ${
                  banner.isActive
                    ? 'bg-white border-slate-200 shadow-sm hover:shadow-md'
                    : 'bg-slate-50/60 border-slate-200 opacity-60'
                }`}
              >
                {/* Card Meta Top Header (Placement Location & Status) */}
                <div className="bg-slate-100/80 px-6 py-2.5 border-b border-slate-200/60 flex items-center justify-between flex-wrap gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-black text-[10px] uppercase bg-slate-900 text-white px-2.5 py-0.5 rounded-full">
                      <MapPin size={10} />
                      <span>Diapositiva #{idx + 1}</span>
                    </span>
                    <span className="text-[11px] font-extrabold text-[var(--vp-coral)] bg-red-50 px-2.5 py-0.5 rounded-full border border-red-100">
                      Área: {placementText}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${banner.isActive ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                    <span className="text-[11px] font-extrabold uppercase text-slate-600">
                      {banner.isActive ? 'Activo en Vivo' : 'Pausado'}
                    </span>
                  </div>
                </div>

                {/* Card Body: REAL MINIATURE REPLICA OF THE OWNER DASHBOARD SLIDE */}
                <div className="p-5 sm:p-6">
                  <div className={`w-full bg-gradient-to-r ${banner.bgGradient || 'from-red-50/70 via-red-50/40 to-amber-50/30'} border border-red-100/80 rounded-3xl p-5 shadow-xs flex items-center justify-between gap-4 relative overflow-hidden`}>
                    
                    {/* Left Content Area */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-7 h-7 rounded-full bg-amber-100/70 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60">
                          <Shield size={14} />
                        </div>
                        <span className="bg-red-100/80 text-red-600 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full tracking-wider">
                          {banner.tag}
                        </span>
                      </div>

                      <h4 className="m-0 text-base sm:text-lg font-black text-slate-900 leading-snug">
                        {banner.title}
                      </h4>

                      <p className="m-0 text-xs text-slate-600 leading-relaxed font-medium mt-1 max-w-md line-clamp-2">
                        {banner.subtitle}
                      </p>

                      <div className="mt-3 flex items-center gap-3 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 bg-[var(--vp-coral)] text-white font-bold text-xs px-4 py-2 rounded-full shadow-xs">
                          <span>{banner.ctaText}</span>
                          <ArrowRight size={13} />
                        </span>
                        <span className="text-[11px] font-bold text-slate-400">
                          Destino: <code className="text-slate-600 font-mono bg-white/80 px-2 py-0.5 rounded-md border border-slate-200">{banner.ctaUrl}</code>
                        </span>
                      </div>
                    </div>

                    {/* Right Pet Photo Replica */}
                    <div className="shrink-0 hidden sm:flex items-center justify-center w-28 h-24 relative">
                      <div className="absolute w-20 h-20 rounded-full bg-red-100/60 right-0 top-1/2 -translate-y-1/2 -z-0" />
                      <img
                        src={banner.imageUrl || 'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80'}
                        alt={banner.title}
                        className="w-20 h-20 rounded-full object-cover relative z-10 border-2 border-white shadow-sm"
                      />
                    </div>
                  </div>

                  {/* Footer Metrics & Real Action Buttons */}
                  <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between flex-wrap gap-3">
                    <div className="flex items-center gap-4 text-xs text-slate-500 font-bold">
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <Eye size={14} className="text-slate-400" />
                        <span>{banner.viewsCount ?? 0} Vistas</span>
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 text-slate-600">
                        <MousePointer size={14} className="text-slate-400" />
                        <span>{banner.clicksCount ?? 0} Clics</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenEdit(banner)}
                        className="inline-flex items-center gap-1 py-1.5 px-3.5 rounded-xl font-extrabold text-xs bg-slate-100 text-slate-700 hover:bg-slate-200 border-none cursor-pointer transition-all"
                      >
                        <Edit3 size={13} />
                        <span>Editar Banner</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleStatus(banner)}
                        className={`py-1.5 px-3.5 rounded-xl font-extrabold text-xs cursor-pointer border-none transition-all ${
                          banner.isActive
                            ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                        }`}
                      >
                        {banner.isActive ? 'Pausar' : 'Activar'}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(banner.id)}
                        className="p-2 text-slate-400 hover:text-red-600 bg-slate-50 hover:bg-red-50 rounded-xl border border-slate-200 cursor-pointer transition-all"
                        title="Eliminar banner"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* DIDACTIC MODAL WITH VpSelect FOR CREATING & EDITING BANNERS */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-2xl p-6 sm:p-8 shadow-2xl space-y-6 my-8 max-h-[90vh] overflow-y-auto">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 m-0">
                  {editingBannerId ? 'Editar Banner Publicitario' : 'Crear Nuevo Banner Publicitario'}
                </h3>
                <p className="text-xs text-slate-500 m-0 mt-0.5">
                  Elige la ubicación exacta, textos, imágenes y estilos con vista previa en tiempo real.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowModal(false)}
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
              <div className={`w-full bg-gradient-to-r ${formData.bgGradient} border border-red-100 rounded-3xl p-5 shadow-xs flex items-center justify-between gap-4 relative overflow-hidden transition-all duration-300`}>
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
            <form onSubmit={handleSaveForm} className="space-y-5">
              
              {/* 1. Placement Location Selector (VpSelect) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin size={14} className="text-[var(--vp-coral)]" />
                  <span>¿En qué área de la app se colocará esta publicidad? *</span>
                </label>
                <VpSelect
                  value={formData.placementLocation}
                  onChange={val => setFormData({ ...formData, placementLocation: val })}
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
                    onChange={e => setFormData({ ...formData, title: e.target.value })}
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
                    onChange={e => setFormData({ ...formData, tag: e.target.value.toUpperCase() })}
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
                  onChange={e => setFormData({ ...formData, subtitle: e.target.value })}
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
                    setFormData({
                      ...formData,
                      destinationChoice: val,
                      ctaText: preset && val !== 'custom' ? (preset.label.split(' ')[1] || formData.ctaText) : formData.ctaText,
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
                    onChange={e => setFormData({ ...formData, customUrl: e.target.value })}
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
                  onChange={e => setFormData({ ...formData, ctaText: e.target.value })}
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
                      onClick={() => setFormData({ ...formData, bgGradient: theme.bgGradient })}
                      className={`p-2.5 rounded-xl border text-left text-[11px] font-bold flex items-center gap-2 transition-all cursor-pointer ${
                        formData.bgGradient === theme.bgGradient
                          ? 'border-[var(--vp-coral)] bg-red-50/50 shadow-xs ring-2 ring-red-500/20'
                          : 'border-slate-200 bg-white hover:bg-slate-50'
                      }`}
                    >
                      <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${theme.colorClass}`} />
                      <span className="truncate">{theme.label.split(' ')[0]} {theme.label.split(' ')[1]}</span>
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
                  onChange={val => setFormData({ ...formData, imageChoice: val })}
                  options={IMAGE_OPTIONS}
                  placeholder="Selecciona una ilustración precargada..."
                />

                {formData.imageChoice === 'custom' && (
                  <input
                    type="text"
                    placeholder="https://images.unsplash.com/..."
                    value={formData.customImageUrl}
                    onChange={e => setFormData({ ...formData, customImageUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 text-xs border border-slate-200 rounded-xl outline-none focus:border-[var(--vp-coral)] font-mono mt-2"
                  />
                )}
              </div>

              {/* Modal Buttons */}
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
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
                  <span>{editingBannerId ? 'Guardar Cambios' : 'Publicar Banner'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
