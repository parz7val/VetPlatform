'use client'

import React, { useState, useEffect } from 'react'
import { Megaphone, Plus, Loader2 } from 'lucide-react'
import type { PromoBanner } from '@/types'
import { PromoBannerCard } from './promo-banners/PromoBannerCard'
import { PromoBannerModal } from './promo-banners/PromoBannerModal'
import {
  DEFAULT_BANNER_FORM,
  DEFAULT_BANNER_IMAGE,
  bannerToFormData,
  type PromoBannerFormData,
} from './promo-banners/constants'

export default function PromoBannersManager() {
  const [banners, setBanners] = useState<PromoBanner[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formData, setFormData] = useState<PromoBannerFormData>({ ...DEFAULT_BANNER_FORM })

  const fetchBanners = async (signal?: AbortSignal) => {
    setLoading(true)
    try {
      const res = await fetch('/api/admin/promo-banners', { signal })
      const data = await res.json()
      if (res.ok && data.banners) {
        setBanners(data.banners)
      }
    } catch (err: unknown) {
      const error = err as { name?: string; message?: string }
      if (error?.name !== 'AbortError') {
        console.error('[PromoBannersManager] Fetch error:', error?.message || err)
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
    setFormData({ ...DEFAULT_BANNER_FORM })
    setShowModal(true)
  }

  const handleOpenEdit = (banner: PromoBanner) => {
    setEditingBannerId(banner.id)
    setFormData(bannerToFormData(banner))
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

    const finalCtaUrl =
      formData.destinationChoice === 'custom'
        ? formData.customUrl.trim() || '/owner/plans'
        : formData.destinationChoice

    const finalImageUrl =
      formData.imageChoice === 'custom'
        ? formData.customImageUrl.trim() || DEFAULT_BANNER_IMAGE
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
      const res = await fetch('/api/admin/promo-banners', {
        method: editingBannerId ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingBannerId ? { id: editingBannerId, ...payload } : payload),
      })
      const data = await res.json()
      if (res.ok && data.banner) {
        setBanners(prev =>
          editingBannerId
            ? prev.map(b => (b.id === editingBannerId ? data.banner : b))
            : [...prev, data.banner],
        )
        setShowModal(false)
      }
    } catch (err) {
      console.error('[PromoBannersManager] Save error:', err)
    } finally {
      setSaving(false)
    }
  }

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
          <span className="text-xs font-bold text-slate-600">
            Cargando previsualizador de banners...
          </span>
        </div>
      ) : (
        <div className="space-y-5">
          {banners.map((banner, idx) => (
            <PromoBannerCard
              key={banner.id}
              banner={banner}
              index={idx}
              onEdit={handleOpenEdit}
              onToggleStatus={toggleStatus}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {showModal && (
        <PromoBannerModal
          isEditing={Boolean(editingBannerId)}
          saving={saving}
          formData={formData}
          onChange={setFormData}
          onClose={() => setShowModal(false)}
          onSubmit={handleSaveForm}
        />
      )}
    </div>
  )
}
