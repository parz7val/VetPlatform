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
