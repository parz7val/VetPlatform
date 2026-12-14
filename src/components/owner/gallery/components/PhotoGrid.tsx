import type { GalleryPhoto } from '../types'
import PhotoCard from './PhotoCard'

interface PhotoGridProps {
  photos: GalleryPhoto[]
  selectedIds: Set<string>
  isSelecting: boolean
  onToggleSelect: (id: string) => void
  onOpenLightbox: (index: number) => void
}

export default function PhotoGrid({
  photos,
  selectedIds,
  isSelecting,
  onToggleSelect,
  onOpenLightbox,
}: PhotoGridProps) {
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5 rounded-2xl overflow-hidden animate-in fade-in duration-200">
      {photos.map((photo, idx) => (
        <PhotoCard
          key={photo.id}
          photo={photo}
          index={idx}
          isSelected={selectedIds.has(photo.id)}
          isSelecting={isSelecting}
          onToggleSelect={onToggleSelect}
          onOpenLightbox={onOpenLightbox}
        />
      ))}
    </div>
  )
}
