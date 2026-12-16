'use client'

import React from 'react'
import {
  X, ZoomIn, ZoomOut, RotateCw, Download, Check,
  Maximize2, Minimize2, Film, Share2, Loader2, Archive, Trash2
} from 'lucide-react'
import type { BatchProgress } from '@/lib/media/batchDownloader'
import type { FluidImageItem } from './types'

interface ImageViewerTopBarProps {
  currentIndex: number
  totalCount: number
  currentImage: FluidImageItem
  isCurrentVideo: boolean
  zoom: number
  isFullscreen: boolean
  showFilmstrip: boolean
  isDownloading: boolean
  downloadSuccess: boolean
  isBatchDownloading: boolean
  batchProgress: BatchProgress | null
  batchSuccess: boolean
  canDelete: boolean
  isDeletingSingle: boolean
  copiedLink: boolean
  onZoomOut: () => void
  onZoomIn: () => void
  onResetTransform: () => void
  onRotate: () => void
  onToggleFullscreen: () => void
  onDownload: () => void
  onBatchDownload: () => void
  onCancelBatchDownload: () => void
  onDelete?: () => Promise<void>
  onShare: () => void
  onToggleFilmstrip: () => void
  onClose: () => void
}

export function ImageViewerTopBar({
  currentIndex,
  totalCount,
  currentImage,
  isCurrentVideo,
  zoom,
  isFullscreen,
  showFilmstrip,
  isDownloading,
  downloadSuccess,
  isBatchDownloading,
  batchProgress,
  batchSuccess,
  canDelete,
  isDeletingSingle,
  copiedLink,
  onZoomOut,
  onZoomIn,
  onResetTransform,
  onRotate,
  onToggleFullscreen,
  onDownload,
  onBatchDownload,
  onCancelBatchDownload,
  onDelete,
  onShare,
  onToggleFilmstrip,
  onClose,
}: ImageViewerTopBarProps) {
  return (
    <>
      <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 bg-gradient-to-b from-black/80 via-black/40 to-transparent z-50">
        <div className="flex items-center gap-3">
          <div className="px-3 py-1 rounded-full bg-white/10 text-white/90 font-mono text-xs font-bold tracking-wide backdrop-blur-md border border-white/10">
            {currentIndex + 1} <span className="text-white/40">/</span> {totalCount}
          </div>
          {currentImage.title && (
            <span className="hidden sm:inline-block text-xs font-semibold text-white/90 truncate max-w-[200px] md:max-w-[340px]">
              {currentImage.title}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={onZoomOut}
            disabled={isCurrentVideo || zoom <= 1}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer border-none bg-transparent"
            title="Alejar (-)"
          >
            <ZoomOut size={18} />
          </button>

          <button
            type="button"
            onClick={onZoomIn}
            disabled={isCurrentVideo || zoom >= 4}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer border-none bg-transparent"
            title="Acercar (+)"
          >
            <ZoomIn size={18} />
          </button>

          {!isCurrentVideo && zoom > 1 && (
            <button
              type="button"
              onClick={onResetTransform}
              className="px-2 py-1 rounded-lg bg-vp-coral text-white text-[11px] font-bold hover:opacity-90 active:scale-95 transition-all cursor-pointer border-none"
              title="Restablecer zoom"
            >
              {Math.round(zoom * 100)}%
            </button>
          )}

          <button
            type="button"
            onClick={onRotate}
            disabled={isCurrentVideo}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 disabled:opacity-30 disabled:pointer-events-none transition-all cursor-pointer border-none bg-transparent"
            title="Rotar 90° (R)"
          >
            <RotateCw size={18} />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            className="hidden sm:inline-flex p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer border-none bg-transparent"
            title="Pantalla completa (F)"
          >
            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
          </button>

          <button
            type="button"
            onClick={onDownload}
            disabled={isDownloading}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border-none shadow-lg active:scale-95 ${
              downloadSuccess ? 'bg-emerald-500 text-white' : 'bg-white text-slate-900 hover:bg-slate-100'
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

          {totalCount > 1 && (
            <button
              type="button"
              onClick={onBatchDownload}
              disabled={isBatchDownloading}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer border border-white/20 active:scale-95 ${
                batchSuccess ? 'bg-emerald-600 text-white' : 'bg-white/10 text-white hover:bg-white/20'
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
                  <span className="hidden sm:inline">Lote ZIP ({totalCount})</span>
                </>
              )}
            </button>
          )}

          {canDelete && onDelete && (
            <button
              type="button"
              disabled={isDeletingSingle}
              onClick={onDelete}
              className="p-2 rounded-xl text-white/70 hover:text-rose-400 hover:bg-rose-500/20 active:scale-95 transition-all cursor-pointer border-none bg-transparent disabled:opacity-40"
              title="Eliminar foto"
            >
              {isDeletingSingle ? <Loader2 size={17} className="animate-spin text-rose-400" /> : <Trash2 size={17} />}
            </button>
          )}

          <button
            type="button"
            onClick={onShare}
            className="p-2 rounded-xl text-white/80 hover:text-white hover:bg-white/15 active:scale-95 transition-all cursor-pointer border-none bg-transparent"
            title="Compartir o copiar enlace"
          >
            {copiedLink ? <Check size={18} className="text-emerald-400" /> : <Share2 size={18} />}
          </button>

          {totalCount > 1 && (
            <button
              type="button"
              onClick={onToggleFilmstrip}
              className={`hidden md:inline-flex p-2 rounded-xl transition-all cursor-pointer border-none ${
                showFilmstrip ? 'text-white bg-white/15' : 'text-white/60 hover:text-white hover:bg-white/10'
              }`}
              title="Alternar tira de miniaturas"
            >
              <Film size={18} />
            </button>
          )}

          <div className="w-[1px] h-5 bg-white/15 mx-1" />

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

      {isBatchDownloading && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 bg-slate-900/95 border border-white/20 px-5 py-3 rounded-2xl shadow-2xl backdrop-blur-md flex items-center gap-4 z-50 animate-in slide-in-from-top-4">
          <Loader2 size={20} className="animate-spin text-vp-coral" />
          <div className="flex flex-col">
            <p className="text-xs font-bold text-white">
              {batchProgress?.phase === 'compressing'
                ? 'Generando archivo comprimido ZIP...'
                : `Descargando fotos (${batchProgress?.completed || 0}/${batchProgress?.total || totalCount})`}
            </p>
            <div className="w-48 bg-white/10 h-1.5 rounded-full mt-1.5 overflow-hidden">
              <div
                className="bg-vp-coral h-full rounded-full transition-all duration-300"
                style={{ width: `${batchProgress?.percent || 0}%` }}
              />
            </div>
          </div>
          <button
            onClick={onCancelBatchDownload}
            className="text-[11px] font-bold text-slate-400 hover:text-white ml-2 bg-transparent border-none cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      )}
    </>
  )
}
