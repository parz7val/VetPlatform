import { Camera, Check, Play } from 'lucide-react'
import type { GalleryPhoto } from '../types'
import { isVideo } from '@/lib/media/mimeSniffer'

interface PhotoCardProps {
  photo: GalleryPhoto
  index: number
  isSelected: boolean
  isSelecting: boolean
  onToggleSelect: (id: string) => void
  onOpenLightbox: (index: number) => void
}

export default function PhotoCard({
  photo,
  index,
  isSelected,
  isSelecting,
  onToggleSelect,
  onOpenLightbox,
}: PhotoCardProps) {
  const handleClick = () => {
    if (isSelecting) {
      onToggleSelect(photo.id)
    } else {
      onOpenLightbox(index)
    }
  }

  const isVid = photo.file_type === 'video' || isVideo(photo.file_name, photo.mime_type)

  return (
    <div
      onClick={handleClick}
      className={`aspect-square bg-slate-100 hover:opacity-95 transition-all cursor-pointer overflow-hidden relative group rounded-xl border ${
        isSelected
          ? 'ring-2 ring-[var(--vp-coral)] border-[var(--vp-coral)] shadow-md scale-[0.97]'
          : 'border-slate-100'
      }`}
    >
      {photo.publicUrl ? (
        isVid ? (
          <div className="w-full h-full relative bg-slate-900 flex items-center justify-center">
            <video
              src={photo.publicUrl}
              preload="metadata"
              muted
              playsInline
              className="w-full h-full object-cover group-hover:scale-105 transition-all pointer-events-none"
            />
            <div className="absolute inset-0 bg-black/25 flex items-center justify-center group-hover:bg-black/10 transition-colors pointer-events-none">
              <span className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                <Play size={14} className="ml-0.5" fill="currentColor" />
              </span>
            </div>
          </div>
        ) : (
          <img
            src={photo.publicUrl}
            alt={photo.notes || photo.file_name}
            className="w-full h-full object-cover group-hover:scale-105 transition-all"
          />
        )
      ) : (
        <div className="flex items-center justify-center h-full text-slate-400">
          <Camera size={24} />
        </div>
      )}

      {/* Selection Checkbox Badge */}
      {isSelecting && (
        <div className="absolute top-2 left-2 z-10">
          <div
            className={`w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
              isSelected
                ? 'bg-[var(--vp-coral)] text-white shadow-md'
                : 'bg-black/50 border border-white/50 text-transparent hover:bg-black/70'
            }`}
          >
            <Check size={14} strokeWidth={3} />
          </div>
        </div>
      )}

      {photo.notes && !isSelecting && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent p-2 text-[10px] text-white truncate opacity-0 group-hover:opacity-100 transition-opacity">
          {photo.notes}
        </div>
      )}
    </div>
  )
}
