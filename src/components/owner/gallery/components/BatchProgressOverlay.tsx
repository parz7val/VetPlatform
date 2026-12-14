import { Loader2 } from 'lucide-react'
import type { BatchProgress } from '@/lib/media/batchDownloader'

interface BatchProgressOverlayProps {
  batchProgress: BatchProgress | null
  totalPhotos: number
}

export default function BatchProgressOverlay({
  batchProgress,
  totalPhotos,
}: BatchProgressOverlayProps) {
  return (
    <div className="p-4 bg-slate-900 text-white rounded-2xl shadow-xl flex items-center gap-4 animate-in fade-in">
      <Loader2 size={24} className="animate-spin text-[var(--vp-coral)] shrink-0" />
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-center text-xs font-bold mb-1">
          <span>
            {batchProgress?.phase === 'compressing'
              ? 'Comprimiendo archivo ZIP...'
              : `Descargando imágenes (${batchProgress?.completed || 0}/${batchProgress?.total || totalPhotos})`}
          </span>
          <span>{batchProgress?.percent || 0}%</span>
        </div>
        <div className="w-full bg-white/10 h-2 rounded-full overflow-hidden">
          <div
            className="bg-[var(--vp-coral)] h-full rounded-full transition-all duration-300"
            style={{ width: `${batchProgress?.percent || 0}%` }}
          />
        </div>
      </div>
    </div>
  )
}
