'use client'

import React, { useEffect, useRef } from 'react'
import { Calendar, Video } from 'lucide-react'
import { isVideo } from '@/lib/media/mimeSniffer'
import type { FluidImageItem } from './types'

interface ImageViewerFilmstripProps {
  images: FluidImageItem[]
  currentIndex: number
  currentImage: FluidImageItem
  showFilmstrip: boolean
  onSelectIndex: (idx: number) => void
}

export function ImageViewerFilmstrip({
  images,
  currentIndex,
  currentImage,
  showFilmstrip,
  onSelectIndex,
}: ImageViewerFilmstripProps) {
  const filmstripRef = useRef<HTMLDivElement>(null)
  const activeThumbRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (activeThumbRef.current && filmstripRef.current) {
      activeThumbRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      })
    }
  }, [currentIndex, showFilmstrip])

  return (
    <div className="flex flex-col bg-gradient-to-t from-black/90 via-black/60 to-transparent z-50 pt-2 pb-3 px-4">
      {(currentImage.description || currentImage.title || currentImage.createdAt) && (
        <div className="max-w-2xl mx-auto w-full text-center px-4 mb-2 animate-in fade-in duration-200">
          {currentImage.description && (
            <p className="text-sm font-medium text-white/95 leading-snug drop-shadow-sm mb-1">
              {currentImage.description}
            </p>
          )}
          <div className="flex items-center justify-center gap-3 text-[11px] text-white/60">
            {currentImage.createdAt && (
              <span className="inline-flex items-center gap-1">
                <Calendar size={12} />
                {new Date(currentImage.createdAt).toLocaleDateString('es-ES', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            )}
            {currentImage.category && (
              <span className="capitalize px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                {currentImage.category === 'shared' ? 'Compartido' : 'Privado'}
              </span>
            )}
          </div>
        </div>
      )}

      {showFilmstrip && images.length > 1 && (
        <div
          ref={filmstripRef}
          className="flex items-center justify-center gap-2 overflow-x-auto py-1 px-4 scrollbar-none max-w-full mx-auto"
        >
          {images.map((img, idx) => {
            const isActive = idx === currentIndex
            const isThumbVid = img.fileType === 'video' || isVideo(img.title || img.url, img.mimeType)
            return (
              <button
                key={`${img.id}-${idx}`}
                ref={isActive ? activeThumbRef : null}
                type="button"
                onClick={() => onSelectIndex(idx)}
                className={`relative flex-shrink-0 w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border-2 transition-all cursor-pointer p-0 bg-slate-900 ${
                  isActive
                    ? 'border-vp-coral ring-2 ring-vp-coral/40 scale-105 opacity-100 z-10 shadow-lg'
                    : 'border-white/20 opacity-50 hover:opacity-80 hover:border-white/50 scale-95'
                }`}
                title={img.title || (isThumbVid ? `Vídeo ${idx + 1}` : `Foto ${idx + 1}`)}
              >
                {isThumbVid ? (
                  <div className="w-full h-full relative flex items-center justify-center bg-slate-950">
                    <video
                      src={img.url}
                      preload="metadata"
                      muted
                      className="w-full h-full object-cover pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-black/35 flex items-center justify-center pointer-events-none">
                      <Video size={13} className="text-white drop-shadow" />
                    </div>
                  </div>
                ) : (
                  <img
                    src={img.url}
                    alt={img.alt || `Miniatura ${idx + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
