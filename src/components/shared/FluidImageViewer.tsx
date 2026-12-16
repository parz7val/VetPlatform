'use client'

import React, { useRef } from 'react'
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'
import { isVideo } from '@/lib/media/mimeSniffer'
import { useImageViewerControls } from './image-viewer/useImageViewerControls'
import { useImageViewerMediaActions } from './image-viewer/useImageViewerMediaActions'
import { ImageViewerTopBar } from './image-viewer/ImageViewerTopBar'
import { ImageViewerFilmstrip } from './image-viewer/ImageViewerFilmstrip'
import type { FluidImageItem, FluidImageViewerProps } from './image-viewer/types'

export type { FluidImageItem, FluidImageViewerProps }

export default function FluidImageViewer({
  images,
  initialIndex = 0,
  isOpen,
  onClose,
  onIndexChange,
  onDelete,
  canDelete = false,
  albumTitle,
}: FluidImageViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const controls = useImageViewerControls({
    containerRef,
    images,
    initialIndex,
    isOpen,
    onClose,
    onIndexChange,
  })
  const media = useImageViewerMediaActions(images, albumTitle)

  if (!isOpen || images.length === 0) return null

  const currentImage = images[controls.currentIndex] || images[0]
  const isCurrentVideo =
    currentImage.fileType === 'video' ||
    isVideo(currentImage.title || currentImage.url, currentImage.mimeType)

  const handleDeleteCurrent = async () => {
    if (!onDelete) return
    if (confirm('¿Deseas eliminar esta foto permanentemente?')) {
      media.setIsDeletingSingle(true)
      try {
        await onDelete(currentImage.id)
      } finally {
        media.setIsDeletingSingle(false)
      }
    }
  }

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Visor de fotos"
      className="fixed inset-0 z-[99999] bg-slate-950/92 backdrop-blur-xl flex flex-col justify-between select-none animate-in fade-in duration-200"
      onWheel={controls.handleWheel}
      onMouseUp={controls.handleMouseUp}
    >
      <ImageViewerTopBar
        currentIndex={controls.currentIndex}
        totalCount={images.length}
        currentImage={currentImage}
        isCurrentVideo={isCurrentVideo}
        zoom={controls.zoom}
        isFullscreen={controls.isFullscreen}
        showFilmstrip={controls.showFilmstrip}
        isDownloading={media.isDownloading}
        downloadSuccess={media.downloadSuccess}
        isBatchDownloading={media.isBatchDownloading}
        batchProgress={media.batchProgress}
        batchSuccess={media.batchSuccess}
        canDelete={canDelete && Boolean(onDelete)}
        isDeletingSingle={media.isDeletingSingle}
        copiedLink={media.copiedLink}
        onZoomOut={() => controls.setZoom(z => Math.max(z - 0.5, 1))}
        onZoomIn={() => controls.setZoom(z => Math.min(z + 0.5, 4))}
        onResetTransform={controls.resetTransform}
        onRotate={() => controls.setRotation(r => (r + 90) % 360)}
        onToggleFullscreen={controls.toggleFullscreen}
        onDownload={() => media.handleDownload(currentImage)}
        onBatchDownload={media.handleBatchDownload}
        onCancelBatchDownload={media.cancelBatchDownload}
        onDelete={onDelete ? handleDeleteCurrent : undefined}
        onShare={() => media.handleShare(currentImage)}
        onToggleFilmstrip={() => controls.setShowFilmstrip(s => !s)}
        onClose={onClose}
      />

      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden w-full h-full cursor-grab active:cursor-grabbing"
        onMouseDown={controls.handleMouseDown}
        onMouseMove={controls.handleMouseMove}
        onTouchStart={controls.handleTouchStart}
        onTouchMove={controls.handleTouchMove}
        onTouchEnd={controls.handleTouchEnd}
        onClick={e => {
          if (e.target === e.currentTarget && controls.zoom === 1) onClose()
        }}
      >
        {controls.currentIndex > 0 && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); controls.handlePrev() }}
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-3.5 sm:p-4 rounded-2xl bg-black/40 hover:bg-white/20 text-white backdrop-blur-md transition-all cursor-pointer border border-white/10 z-40 active:scale-90 hover:scale-105 shadow-2xl"
            title="Anterior (Flecha izquierda)"
          >
            <ChevronLeft size={26} strokeWidth={2.5} />
          </button>
        )}

        <div
          className="relative max-w-full max-h-full flex items-center justify-center p-2 sm:p-6 transition-transform duration-75"
          style={{
            transform: isCurrentVideo
              ? 'none'
              : `translate3d(${controls.pan.x}px, ${controls.pan.y}px, 0px) scale(${controls.zoom}) rotate(${controls.rotation}deg)`,
            transformOrigin: 'center center',
          }}
        >
          {!controls.isImageLoaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 size={36} className="text-white/60 animate-spin" />
            </div>
          )}

          {isCurrentVideo ? (
            <video
              key={currentImage.url}
              src={currentImage.url}
              controls
              playsInline
              preload="metadata"
              onLoadedData={() => controls.setIsImageLoaded(true)}
              onCanPlay={() => controls.setIsImageLoaded(true)}
              onError={() => controls.setIsImageLoaded(true)}
              className={`max-w-[92vw] max-h-[72vh] md:max-h-[76vh] rounded-2xl shadow-2xl transition-opacity duration-300 pointer-events-auto bg-black ${
                controls.isImageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)' }}
            />
          ) : (
            <img
              key={currentImage.url}
              src={currentImage.url}
              alt={currentImage.alt || currentImage.title || 'Foto de Mascota'}
              onLoad={() => controls.setIsImageLoaded(true)}
              onError={() => controls.setIsImageLoaded(true)}
              onDoubleClick={controls.handleDoubleClick}
              draggable={false}
              className={`max-w-[92vw] max-h-[72vh] md:max-h-[76vh] object-contain rounded-2xl shadow-2xl transition-opacity duration-300 pointer-events-auto ${
                controls.isImageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)' }}
            />
          )}
        </div>

        {controls.currentIndex < images.length - 1 && (
          <button
            type="button"
            onClick={e => { e.stopPropagation(); controls.handleNext() }}
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-3.5 sm:p-4 rounded-2xl bg-black/40 hover:bg-white/20 text-white backdrop-blur-md transition-all cursor-pointer border border-white/10 z-40 active:scale-90 hover:scale-105 shadow-2xl"
            title="Siguiente (Flecha derecha)"
          >
            <ChevronRight size={26} strokeWidth={2.5} />
          </button>
        )}
      </div>

      <ImageViewerFilmstrip
        images={images}
        currentIndex={controls.currentIndex}
        currentImage={currentImage}
        showFilmstrip={controls.showFilmstrip}
        onSelectIndex={controls.handleIndexChange}
      />
    </div>
  )
}
