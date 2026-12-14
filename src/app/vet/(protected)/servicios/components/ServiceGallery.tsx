'use client'

import React, { useState, useRef, useEffect } from 'react'
import { Trash2, Camera, Image as ImageIcon, X, ChevronLeft, ChevronRight, Maximize2 } from 'lucide-react'

interface ServiceGalleryProps {
  serviceId?: string
  images: string[]
  onImagesChange: (images: string[]) => void
}

export default function ServiceGallery({
  serviceId = 'new',
  images,
  onImagesChange,
}: ServiceGalleryProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [previewIndex, setPreviewIndex] = useState<number | null>(null)

  // Keyboard navigation for image lightbox (Esc to close, Left/Right arrows to navigate)
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (previewIndex === null) return
      if (e.key === 'Escape') {
        setPreviewIndex(null)
      } else if (e.key === 'ArrowLeft') {
        setPreviewIndex((prev) => (prev !== null && prev > 0 ? prev - 1 : images.length - 1))
      } else if (e.key === 'ArrowRight') {
        setPreviewIndex((prev) => (prev !== null && prev < images.length - 1 ? prev + 1 : 0))
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [previewIndex, images.length])

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || [])
    if (files.length === 0) return

    const newImages: string[] = []
    let loadedCount = 0

    files.forEach((file) => {
      if (!file.type.startsWith('image/')) return
      const reader = new FileReader()
      reader.onloadend = () => {
        const base64 = reader.result as string
        newImages.push(base64)
        loadedCount++

        if (loadedCount === files.length) {
          const updated = [...images, ...newImages]
          if (serviceId !== 'new') {
            try {
              localStorage.setItem(`service_images_${serviceId}`, JSON.stringify(updated))
            } catch (err) {
              console.error('Error saving image to local storage:', err)
            }
          }
          onImagesChange(updated)
          if (fileInputRef.current) fileInputRef.current.value = ''
        }
      }
      reader.readAsDataURL(file)
    })
  }

  const handleRemoveImage = (indexToRemove: number, e?: React.MouseEvent) => {
    if (e) e.stopPropagation()
    const updated = images.filter((_, i) => i !== indexToRemove)
    onImagesChange(updated)
    if (serviceId !== 'new') {
      try {
        localStorage.setItem(`service_images_${serviceId}`, JSON.stringify(updated))
      } catch (err) {
        console.error('Error removing image from local storage:', err)
      }
    }
    if (previewIndex !== null) {
      if (updated.length === 0) {
        setPreviewIndex(null)
      } else if (previewIndex >= updated.length) {
        setPreviewIndex(updated.length - 1)
      }
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <ImageIcon size={16} className="text-pink-500 shrink-0" />
        <div>
          <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider m-0">
            Galería de Fotos del Servicio
          </h3>
          <p className="text-[11px] text-slate-500 m-0 mt-0.5">
            Sube fotos desde tu teléfono o computadora. Toca cualquier foto para verla ampliada.
          </p>
        </div>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileUpload}
      />

      <div className="flex flex-wrap items-center gap-3">
        {/* Botón Principal para Subir Fotos desde Teléfono o Galería */}
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-28 h-24 rounded-2xl border-2 border-dashed border-slate-200 hover:border-rose-400 bg-white hover:bg-rose-50/40 text-slate-400 hover:text-rose-500 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer group shrink-0 min-h-[96px]"
        >
          <div className="w-8 h-8 rounded-full bg-slate-100 group-hover:bg-rose-100 flex items-center justify-center text-slate-500 group-hover:text-rose-600 transition-colors">
            <Camera size={18} />
          </div>
          <span className="text-[11px] font-bold text-slate-700 group-hover:text-rose-600 leading-none">
            Añadir foto
          </span>
          <span className="text-[9.5px] font-medium text-slate-400">
            Cámara o Galería
          </span>
        </button>

        {/* Carrusel / Muestra de Fotos subidas */}
        {images.length > 0 && (
          <div className="flex items-center gap-3 overflow-x-auto pb-1 max-w-full">
            {images.map((img, idx) => (
              <div
                key={idx}
                onClick={() => setPreviewIndex(idx)}
                className="relative w-28 h-24 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 shrink-0 group shadow-xs hover:shadow-md transition-all cursor-pointer"
                title="Haz clic para ampliar esta imagen"
              >
                <img
                  src={img}
                  alt={`Foto ${idx + 1}`}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />

                {/* Overlay de Hover para indicación de ampliación */}
                <div className="absolute inset-0 bg-slate-900/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="w-7 h-7 rounded-full bg-white/90 text-slate-700 flex items-center justify-center shadow-xs">
                    <Maximize2 size={13} />
                  </span>
                </div>

                {/* Botón de Borrar */}
                <button
                  type="button"
                  onClick={(e) => handleRemoveImage(idx, e)}
                  className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600 text-white border-2 border-white flex items-center justify-center opacity-90 hover:opacity-100 hover:scale-110 shadow-sm transition-all cursor-pointer z-10"
                  title="Eliminar foto"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── MODAL LIGHTBOX / VISOR DE FOTO A TAMAÑO COMPLETO ── */}
      {previewIndex !== null && images[previewIndex] && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4 animate-in fade-in duration-200"
          onClick={() => setPreviewIndex(null)}
        >
          {/* Contenedor Principal del Visor */}
          <div
            className="relative max-w-5xl w-full flex flex-col items-center justify-center animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Barra de Controles Superior */}
            <div className="w-full flex items-center justify-between mb-3 text-white px-2">
              <span className="text-xs font-bold tracking-wider bg-white/10 px-3 py-1 rounded-full backdrop-blur-sm border border-white/10">
                Foto {previewIndex + 1} de {images.length}
              </span>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleRemoveImage(previewIndex)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white text-xs font-bold transition-all cursor-pointer border-none shadow-sm"
                >
                  <Trash2 size={14} />
                  <span>Eliminar foto</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewIndex(null)}
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer border-none"
                  title="Cerrar visor (Esc)"
                >
                  <X size={20} />
                </button>
              </div>
            </div>

            {/* Imagen Principal en Alta Resolución */}
            <div className="relative max-h-[78vh] flex items-center justify-center overflow-hidden rounded-2xl border border-white/10 shadow-2xl bg-black/40">
              <img
                src={images[previewIndex]}
                alt={`Vista ampliada ${previewIndex + 1}`}
                className="max-h-[78vh] max-w-[90vw] object-contain rounded-2xl select-none"
              />
            </div>

            {/* Botones de Navegación Anterior / Siguiente */}
            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex(previewIndex > 0 ? previewIndex - 1 : images.length - 1)
                  }
                  className="absolute left-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-sm border border-white/15 transition-all cursor-pointer shadow-lg hover:scale-105"
                  title="Anterior (flecha izquierda)"
                >
                  <ChevronLeft size={24} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setPreviewIndex(previewIndex < images.length - 1 ? previewIndex + 1 : 0)
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/50 hover:bg-black/80 text-white flex items-center justify-center backdrop-blur-sm border border-white/15 transition-all cursor-pointer shadow-lg hover:scale-105"
                  title="Siguiente (flecha derecha)"
                >
                  <ChevronRight size={24} />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
