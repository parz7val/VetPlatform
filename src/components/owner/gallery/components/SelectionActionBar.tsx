import { Square, CheckSquare, Trash2, Download, Loader2 } from 'lucide-react'
import type { BatchProgress } from '@/lib/media/batchDownloader'

interface SelectionActionBarProps {
  selectedCount: number
  totalCount: number
  isAllSelected: boolean
  isBatchDownloading: boolean
  batchProgress: BatchProgress | null
  onToggleSelectAll: () => void
  onDeleteSelected: () => void
  onDownloadSelected: () => void
}

export default function SelectionActionBar({
  selectedCount,
  totalCount,
  isAllSelected,
  isBatchDownloading,
  batchProgress,
  onToggleSelectAll,
  onDeleteSelected,
  onDownloadSelected,
}: SelectionActionBarProps) {
  return (
    <div className="bg-slate-900 text-white p-3 rounded-2xl flex items-center justify-between gap-3 shadow-lg animate-in slide-in-from-top-2">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSelectAll}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 hover:text-white bg-white/10 hover:bg-white/15 px-3 py-1.5 rounded-xl border-none cursor-pointer"
        >
          {isAllSelected ? <Square size={14} /> : <CheckSquare size={14} />}
          <span>{isAllSelected ? 'Deseleccionar todas' : 'Seleccionar todas'}</span>
        </button>
        <span className="text-xs font-semibold text-slate-300">
          {selectedCount} de {totalCount} seleccionadas
        </span>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onDeleteSelected}
          disabled={selectedCount === 0 || isBatchDownloading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-300 hover:text-white bg-rose-500/20 hover:bg-rose-600 transition-all border border-rose-500/30 cursor-pointer active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
          title="Eliminar fotos seleccionadas"
        >
          <Trash2 size={14} />
          <span>Eliminar ({selectedCount})</span>
        </button>

        <button
          type="button"
          onClick={onDownloadSelected}
          disabled={selectedCount === 0 || isBatchDownloading}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white transition-all bg-[var(--vp-coral)] hover:opacity-95 disabled:opacity-40 disabled:pointer-events-none cursor-pointer border-none shadow-sm active:scale-95"
        >
          {isBatchDownloading ? (
            <>
              <Loader2 size={14} className="animate-spin" />
              <span>
                Descargando ({batchProgress?.completed || 0}/{selectedCount})...
              </span>
            </>
          ) : (
            <>
              <Download size={14} />
              <span>Descargar ({selectedCount}) en ZIP</span>
            </>
          )}
        </button>
      </div>
    </div>
  )
}
