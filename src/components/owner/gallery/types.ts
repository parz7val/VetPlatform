export interface GalleryPhoto {
  id: string
  file_name: string
  file_path: string
  notes: string | null
  created_at: string
  category?: string | null
  publicUrl?: string
  file_type?: string
  mime_type?: string
}

export interface PetGalleryProps {
  petId: string
  initialPhotos: GalleryPhoto[]
  isVet?: boolean
}

export type ActiveGalleryFolder = 'shared' | 'private'
