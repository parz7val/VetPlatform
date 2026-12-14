'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  X,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  Check,
  Maximize2,
  Minimize2,
  Film,
  Video,
  Share2,
  Loader2,
  Calendar,
  Archive,
  Trash2
} from 'lucide-react'
import { downloadBatchAsZip, type BatchProgress } from '@/lib/media/batchDownloader'
import { isVideo } from '@/lib/media/mimeSniffer'

export interface FluidImageItem {
  id: string | number
  url: string
  title?: string | null
  description?: string | null
  createdAt?: string | null
  alt?: string
  category?: string | null
  fileType?: 'photo' | 'video' | 'image'
  mimeType?: string
}

export interface FluidImageViewerProps {
  images: FluidImageItem[]
  initialIndex?: number
  isOpen: boolean
  onClose: () => void
  onIndexChange?: (index: number) => void
  onDelete?: (id: string | number) => Promise<void> | void
  canDelete?: boolean
  albumTitle?: string
}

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
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [rotation, setRotation] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [isDeletingSingle, setIsDeletingSingle] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadSuccess, setDownloadSuccess] = useState(false)
  const [showFilmstrip, setShowFilmstrip] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isImageLoaded, setIsImageLoaded] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)

  // Batch download state
  const [isBatchDownloading, setIsBatchDownloading] = useState(false)
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null)
  const [batchSuccess, setBatchSuccess] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  // Touch gesture states
  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null)
  const touchPinchDistRef = useRef<number | null>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const filmstripRef = useRef<HTMLDivElement>(null)
  const activeThumbRef = useRef<HTMLButtonElement>(null)

  // Reset transform when changing photo
  const resetTransform = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setRotation(0)
    setIsImageLoaded(false)
  }, [])

  // Sync index when initialIndex or isOpen changes
  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, images.length - 1)))
      resetTransform()
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen, initialIndex, images.length, resetTransform])

  const handleIndexChange = useCallback((newIdx: number) => {
    if (newIdx < 0 || newIdx >= images.length) return
    setCurrentIndex(newIdx)
    resetTransform()
    onIndexChange?.(newIdx)
  }, [images.length, resetTransform, onIndexChange])

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) {
      handleIndexChange(currentIndex - 1)
    }
  }, [currentIndex, handleIndexChange])

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) {
      handleIndexChange(currentIndex + 1)
    }
  }, [currentIndex, images.length, handleIndexChange])

  // Scroll active thumbnail into view
  useEffect(() => {
    if (activeThumbRef.current && filmstripRef.current) {
      activeThumbRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      })
    }
  }, [currentIndex, showFilmstrip])

  // Preload adjacent images
  useEffect(() => {
    if (!isOpen || images.length <= 1) return
    const indicesToPreload = [currentIndex - 1, currentIndex + 1, currentIndex + 2]
    indicesToPreload.forEach(idx => {
      if (idx >= 0 && idx < images.length && images[idx]?.url) {
        const item = images[idx]
        const isVid = item.fileType === 'video' || isVideo(item.title || item.url, item.mimeType)
        if (!isVid) {
          const img = new Image()
          img.src = item.url
        }
      }
    })
  }, [isOpen, currentIndex, images])

  // Fullscreen toggle
  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {})
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {})
    }
  }, [])

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault()
          handlePrev()
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (zoom === 1) {
            e.preventDefault()
            handleNext()
          }
          break
        case 'Escape':
          e.preventDefault()
          onClose()
          break
        case '+':
        case '=':
          e.preventDefault()
          setZoom(z => Math.min(z + 0.5, 4))
          break
        case '-':
        case '_':
          e.preventDefault()
          setZoom(z => {
            const next = Math.max(z - 0.5, 1)
            if (next === 1) setPan({ x: 0, y: 0 })
            return next
          })
          break
        case '0':
          e.preventDefault()
          resetTransform()
          break
        case 'r':
        case 'R':
          e.preventDefault()
          setRotation(r => (r + 90) % 360)
          break
        case 'f':
        case 'F':
          e.preventDefault()
          toggleFullscreen()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, currentIndex, zoom, handlePrev, handleNext, onClose, resetTransform, toggleFullscreen])

  // Double click / Double tap zoom
  const handleDoubleClick = (e: React.MouseEvent) => {
    if (zoom > 1) {
      resetTransform()
    } else {
      setZoom(2.5)
      const rect = e.currentTarget.getBoundingClientRect()
      const offsetX = e.clientX - rect.left - rect.width / 2
      const offsetY = e.clientY - rect.top - rect.height / 2
      setPan({ x: -offsetX * 0.8, y: -offsetY * 0.8 })
    }
  }

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const zoomFactor = e.deltaY < 0 ? 1.2 : 0.8
    setZoom(prevZoom => {
      const nextZoom = Math.min(Math.max(prevZoom * zoomFactor, 1), 4)
      if (nextZoom === 1) setPan({ x: 0, y: 0 })
      return nextZoom
    })
  }

  // Dragging to Pan when Zoomed In
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return
    setIsDragging(true)
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || zoom <= 1) return
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    })
  }

  const handleMouseUp = () => {
    setIsDragging(false)
  }

  // Touch handlers for mobile
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const t = e.touches[0]
      touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() }
      if (zoom > 1) {
        setIsDragging(true)
        setDragStart({ x: t.clientX - pan.x, y: t.clientY - pan.y })
      }
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      touchPinchDistRef.current = Math.hypot(dx, dy)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && zoom > 1 && isDragging) {
      const t = e.touches[0]
      setPan({
        x: t.clientX - dragStart.x,
        y: t.clientY - dragStart.y,
      })
    } else if (e.touches.length === 2 && touchPinchDistRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const currentDist = Math.hypot(dx, dy)
      const ratio = currentDist / touchPinchDistRef.current
      setZoom(z => Math.min(Math.max(z * (ratio > 1 ? 1.05 : 0.95), 1), 4))
      touchPinchDistRef.current = currentDist
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsDragging(false)
    touchPinchDistRef.current = null

    if (!touchStartRef.current || zoom > 1) return
    const touch = e.changedTouches[0]
    const deltaX = touch.clientX - touchStartRef.current.x
    const deltaY = touch.clientY - touchStartRef.current.y
    const duration = Date.now() - touchStartRef.current.time

    if (deltaY > 100 && Math.abs(deltaX) < 80 && duration < 400) {
      onClose()
      return
    }

    if (Math.abs(deltaX) > 50 && duration < 500) {
      if (deltaX < 0) handleNext()
      else handlePrev()
    }
    touchStartRef.current = null
  }

  // Single file download
  const handleDownload = async (item: FluidImageItem) => {
    if (!item?.url) return
    setIsDownloading(true)
    try {
      const response = await fetch(item.url, { mode: 'cors' })
      if (!response.ok) throw new Error('Fetch failed')
      const blob = await response.blob()
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl

      const mimeType = blob.type || 'image/jpeg'
      const ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
      const sanitizedName = (item.title || item.alt || `foto-${item.id}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/gi, '_')
        .slice(0, 40)

      link.download = `${sanitizedName || 'vetplatform-foto'}.${ext}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(blobUrl)

      setDownloadSuccess(true)
      setTimeout(() => setDownloadSuccess(false), 2200)
    } catch {
      const a = document.createElement('a')
      a.href = item.url
      a.download = `foto-${item.id}.jpg`
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setDownloadSuccess(true)
      setTimeout(() => setDownloadSuccess(false), 2200)
    } finally {
      setIsDownloading(false)
    }
  }

  // Batch download of entire album
  const handleBatchDownload = async () => {
    if (isBatchDownloading || images.length === 0) return
    const controller = new AbortController()
    abortControllerRef.current = controller
    setIsBatchDownloading(true)
    setBatchProgress({ completed: 0, total: images.length, percent: 0, phase: 'fetching' })

    try {
      await downloadBatchAsZip({
        items: images,
        zipFilename: albumTitle ? `${albumTitle.replace(/[^a-z0-9_-]/gi, '_')}_fotos` : `vetplatform_fotos_lote_${images.length}`,
        concurrency: 3,
        onProgress: setBatchProgress,
        signal: controller.signal,
      })
      setBatchSuccess(true)
      setTimeout(() => setBatchSuccess(false), 2500)
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Batch download error:', err)
      }
    } finally {
      setIsBatchDownloading(false)
      setBatchProgress(null)
      abortControllerRef.current = null
    }
  }

  const cancelBatchDownload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      setIsBatchDownloading(false)
      setBatchProgress(null)
    }
  }

  // Share / Copy Link
  const handleShare = async (item: FluidImageItem) => {
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: item.title || 'Foto de Mascota - VetPlatform',
          text: item.description || 'Mira esta foto en VetPlatform',
          url: item.url,
        })
        return
      } catch {
        // Fallback to clipboard
      }
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(item.url)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  if (!isOpen || images.length === 0) return null

  const currentImage = images[currentIndex] || images[0]
  const isCurrentVideo = currentImage.fileType === 'video' || isVideo(currentImage.title || currentImage.url, currentImage.mimeType)

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label="Visor de fotos"
      className="fixed inset-0 z-[99999] bg-slate-950/92 backdrop-blur-xl flex flex-col justify-between select-none animate-in fade-in duration-200"
      onWheel={handleWheel}
      onMouseUp={handleMouseUp}
    >
      {/* ── Top Bar / Header Controls ── */}
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-50">
        {/* Left: Counter & Title */}
        <div className="flex items-center gap-3">
          <div className="px-3 py-1 rounded-full bg-white/10 text-white/90 font-mono text-xs font-bold tracking-wide backdrop-blur-md border border-white/10">
            {currentIndex + 1} <span className="text-white/40">/</span> {images.length}
          </div>
          {currentImage.title && (
            <span className="hidden sm:inline-block text-xs font-semibold text-white/90 truncate max-w-[200px] md:max-w-[340px]">
              {currentImage.title}
            </span>
          )}
        </div>

        {/* Right: Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Zoom Out */}
          <button
            type="button"
            onClick={() => setZoom(z => Math.max(z - 0.5, 1))}
            disabled={isCurrentVideo || zoom <= 1}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer border-none bg-transparent"
            title="Alejar (-)"
          >
            <ZoomOut size={18} />
          </button>

          {/* Zoom In */}
          <button
            type="button"
            onClick={() => setZoom(z => Math.min(z + 0.5, 4))}
            disabled={isCurrentVideo || zoom >= 4}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer border-none bg-transparent"
            title="Acercar (+)"
          >
            <ZoomIn size={18} />
          </button>

          {/* Reset Zoom indicator if zoomed */}
          {!isCurrentVideo && zoom > 1 && (
            <button
              type="button"
              onClick={resetTransform}
              className="px-2 py-1 rounded-lg bg-vp-coral text-white text-[11px] font-bold hover:opacity-90 active:scale-95 transition-all cursor-pointer border-none"
              title="Restablecer zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
          )}

          {/* Rotate */}
          <button
            type="button"
            onClick={() => setRotation(r => (r + 90) % 360)}
            disabled={isCurrentVideo}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer border-none bg-transparent"
            title="Rotar 90° (R)"
          >
            <RotateCw size={18} />
          </button>

          {/* Toggle Fullscreen */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="hidden sm:inline-flex p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer border-none bg-transparent"
            title="Pantalla completa (F)"
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>

          {/* Single Download Button */}
          <button
            type="button"
            onClick={() => handleDownload(currentImage)}
            disabled={isDownloading}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border-none shadow-lg active:scale-95 ${
              downloadSuccess
                ? 'bg-emerald-500 text-white'
                : 'bg-white text-slate-900 hover:bg-slate-100'
            }`}
            title="Descargar foto en alta calidad"
          >
            {isDownloading ? (
              <Loader2 size={15} className="animate-spin text-slate-800" />
            ) : downloadSuccess ? (
              <>
                <Check size={15} strokeWidth={2.5} />
                <span className="hidden sm:inline">Descargado</span>
              </>
            ) : (
              <>
                <Download size={15} strokeWidth={2} />
                <span className="hidden sm:inline">Descargar</span>
              </>
            )}
          </button>

          {/* Batch Download Button (.ZIP) */}
          {images.length > 1 && (
            <button
              type="button"
              onClick={handleBatchDownload}
              disabled={isBatchDownloading}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border border-white/20 active:scale-95 ${
                batchSuccess
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
              title="Descargar todas las fotos en ZIP"
            >
              {isBatchDownloading ? (
                <Loader2 size={15} className="animate-spin text-white" />
              ) : batchSuccess ? (
                <>
                  <Check size={15} strokeWidth={2.5} />
                  <span className="hidden sm:inline">ZIP Listo</span>
                </>
              ) : (
                <>
                  <Archive size={15} strokeWidth={2} />
                  <span className="hidden sm:inline">Lote ZIP ({images.length})</span>
                </>
              )}
            </button>
          )}

          {/* Delete Option if Allowed */}
          {canDelete && onDelete && (
            <button
              type="button"
              disabled={isDeletingSingle}
              onClick={async () => {
                if (confirm('¿Deseas eliminar esta foto permanentemente?')) {
                  setIsDeletingSingle(true)
                  try {
                    await onDelete(currentImage.id)
                  } finally {
                    setIsDeletingSingle(false)
                  }
                }
              }}
              className="p-2 rounded-xl text-white/70 hover:text-rose-400 hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer border-none bg-transparent disabled:opacity-40"
              title="Eliminar foto"
            >
              {isDeletingSingle ? <Loader2 size={17} className="animate-spin text-rose-400" /> : <Trash2 size={17} />}
            </button>
          )}

          {/* Share / Copy link */}
          <button
            type="button"
            onClick={() => handleShare(currentImage)}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer border-none bg-transparent"
            title="Compartir o copiar enlace"
          >
            {copiedLink ? <Check size={18} className="text-emerald-400" /> : <Share2 size={18} />}
          </button>

          {/* Filmstrip toggle */}
          {images.length > 1 && (
            <button
              type="button"
              onClick={() => setShowFilmstrip(s => !s)}
              className={`hidden md:inline-flex p-2 rounded-xl transition-all cursor-pointer border-none ${
                showFilmstrip ? 'text-white bg-white/15' : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
              title="Alternar tira de miniaturas"
            >
              <Film size={18} />
            </button>
          )}

          <div className="w-[1px] h-5 bg-white/15 mx-1" />

          {/* Close Button */}
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-rose-500 text-white transition-all cursor-pointer border-none shadow-sm active:scale-95"
            title="Cerrar (Esc)"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* ── Batch Download Progress Floating Banner ── */}
      {isBatchDownloading && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-slate-900/95 border border-white/20 px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-md flex items-center gap-4 z-50 animate-in slide-in-from-top-4">
          <Loader2 size={20} className="animate-spin text-vp-coral" />
          <div className="flex flex-col">
            <p className="text-xs font-bold text-white">
              {batchProgress?.phase === 'compressing'
                ? 'Generando archivo comprimido ZIP...'
                : `Descargando fotos (${batchProgress?.completed || 0}/${batchProgress?.total || images.length})`}
            </p>
            <div className="w-48 bg-white/10 h-1.5 rounded-full mt-1.5 overflow-hidden">
              <div
                className="bg-vp-coral h-full rounded-full transition-all duration-300"
                style={{ width: `${batchProgress?.percent || 0}%` }}
              />
            </div>
          </div>
          <button
            onClick={cancelBatchDownload}
            className="text-[11px] font-bold text-slate-400 hover:text-white ml-2 bg-transparent border-none cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* ── Main Photo Canvas Area ── */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden w-full h-full cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onClick={e => {
          if (e.target === e.currentTarget && zoom === 1) {
            onClose()
          }
        }}
      >
        {/* Navigation Arrow Left */}
        {currentIndex > 0 && (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation()
              handlePrev()
            }}
            className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 p-3.5 sm:p-4 rounded-2xl bg-black/40 hover:bg-white/20 text-white backdrop-blur-md transition-all cursor-pointer border border-white/10 z-40 active:scale-90 hover:scale-105 shadow-2xl"
            title="Anterior (Flecha izquierda)"
          >
            <ChevronLeft size={26} strokeWidth={2.5} />
          </button>
        )}

        {/* Media Display Wrapper */}
        <div
          className="relative max-w-full max-h-full flex items-center justify-center p-2 sm:p-6 transition-transform duration-75"
          style={{
            transform: isCurrentVideo ? 'none' : `translate3d(${pan.x}px, ${pan.y}px, 0px) scale(${zoom}) rotate(${rotation}deg)`,
            transformOrigin: 'center center',
          }}
        >
          {!isImageLoaded && (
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
              onLoadedData={() => setIsImageLoaded(true)}
              onCanPlay={() => setIsImageLoaded(true)}
              onError={() => setIsImageLoaded(true)}
              className={`max-w-[92vw] max-h-[72vh] md:max-h-[76vh] rounded-2xl shadow-2xl transition-opacity duration-300 pointer-events-auto bg-black ${
                isImageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              }}
            />
          ) : (
            <img
              key={currentImage.url}
              src={currentImage.url}
              alt={currentImage.alt || currentImage.title || 'Foto de Mascota'}
              onLoad={() => setIsImageLoaded(true)}
              onError={() => setIsImageLoaded(true)}
              onDoubleClick={handleDoubleClick}
              draggable={false}
              className={`max-w-[92vw] max-h-[72vh] md:max-h-[76vh] object-contain rounded-2xl shadow-2xl transition-opacity duration-300 pointer-events-auto ${
                isImageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
              style={{
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.7)',
              }}
            />
          )}
        </div>

        {/* Navigation Arrow Right */}
        {currentIndex < images.length - 1 && (
          <button
            type="button"
            onClick={e => {
              e.stopPropagation()
              handleNext()
            }}
            className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 p-3.5 sm:p-4 rounded-2xl bg-black/40 hover:bg-white/20 text-white backdrop-blur-md transition-all cursor-pointer border border-white/10 z-40 active:scale-90 hover:scale-105 shadow-2xl"
            title="Siguiente (Flecha derecha)"
          >
            <ChevronRight size={26} strokeWidth={2.5} />
          </button>
        )}
      </div>

      {/* ── Bottom Section: Info Bar & Thumbnails ── */}
      <div className="flex flex-col bg-gradient-to-t from-black/90 via-black/60 to-transparent z-50 pt-2 pb-3 px-4">
        {/* Caption & Metadata */}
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

        {/* Thumbnail Filmstrip Carousel */}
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
                  onClick={() => handleIndexChange(idx)}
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
    </div>
  )
}
