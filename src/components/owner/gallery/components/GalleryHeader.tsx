import { Archive, CheckSquare, X, Plus } from 'lucide-react'
import type { ActiveGalleryFolder } from '../types'

interface GalleryHeaderProps {
  isVet: boolean
  activeFolder: ActiveGalleryFolder
  photosCount: number
  isSelecting: boolean
  isBatchDownloading: boolean
  onDownloadAll: () => void
  onToggleSelect: () => void
  onOpenUploadModal: () => void
}

export default function GalleryHeader({
  isVet,
  activeFolder,
  photosCount,
  isSelecting,
  isBatchDownloading,
  onDownloadAll,
  onToggleSelect,
  onOpenUploadModal,
}: GalleryHeaderProps) {
  const titleText = isVet
    ? `Galería Compartida · ${photosCount} fotos`
    : activeFolder === 'shared'
    ? `Historial Compartido · ${photosCount} fotos`
    : `Fotos Privadas · ${photosCount} fotos`

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
      <div className="flex items-center gap-2">
        <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
          {titleText}
        </p>
      </div>

      <div className="flex items-center gap-2">
        {/* Batch Download All button */}
        {photosCount > 1 && !isSelecting && (
          <button
            type="button"
            onClick={onDownloadAll}
            disabled={isBatchDownloading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/70 transition-all border border-slate-200/50 cursor-pointer disabled:opacity-50"
            title="Descargar todas las fotos de este álbum en un archivo ZIP"
          >
            <Archive size={13} className="text-slate-500" />
            <span>Descargar Todo (.ZIP)</span>
          </button>
        )}

        {/* Toggle Multi-Select */}
        {photosCount > 0 && (
          <button
            type="button"
            onClick={onToggleSelect}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
              isSelecting
                ? 'bg-slate-800 text-white border-slate-800 shadow-sm'
                : 'bg-white text-slate-600 hover:text-slate-800 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {isSelecting ? <X size={13} /> : <CheckSquare size={13} />}
            <span>{isSelecting ? 'Cancelar' : 'Seleccionar'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenUploadModal}
          className="vp-btn vp-btn-primary !py-1.5 !px-3.5 !text-xs gap-1.5 font-bold shadow-sm"
        >
          <Plus size={13} strokeWidth={2.5} />
          Añadir foto
        </button>
      </div>
    </div>
  )
}
