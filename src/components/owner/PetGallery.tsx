'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import FluidImageViewer, { type FluidImageItem } from '@/components/shared/FluidImageViewer'
import { isVideo } from '@/lib/media/mimeSniffer'
import type { GalleryPhoto, PetGalleryProps, ActiveGalleryFolder } from './gallery/types'
import { usePhotoSelection } from './gallery/hooks/usePhotoSelection'
import { usePhotoUpload } from './gallery/hooks/usePhotoUpload'
import FolderNav from './gallery/components/FolderNav'
import GalleryHeader from './gallery/components/GalleryHeader'
import SelectionActionBar from './gallery/components/SelectionActionBar'
import BatchProgressOverlay from './gallery/components/BatchProgressOverlay'
import EmptyGalleryState from './gallery/components/EmptyGalleryState'
import PhotoGrid from './gallery/components/PhotoGrid'
import UploadModal from './gallery/components/UploadModal'

export type { GalleryPhoto, PetGalleryProps }

export default function PetGallery({
  petId,
  initialPhotos,
  isVet: propIsVet,
}: PetGalleryProps) {
  const pathname = usePathname()
  const isVet = propIsVet ?? pathname?.startsWith('/vet')

  const [photos, setPhotos] = useState<GalleryPhoto[]>(initialPhotos)
  const [activeFolder, setActiveFolder] = useState<ActiveGalleryFolder>('shared')
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null)

  // Filter photos: Vets can never see private ones. Owners see selected folder.
  const visiblePhotos = photos.filter((p) => {
    if (isVet) return p.category !== 'private'
    return activeFolder === 'shared' ? p.category !== 'private' : p.category === 'private'
  })

  const fluidImages: FluidImageItem[] = visiblePhotos.map((p) => ({
    id: p.id,
    url: p.publicUrl || '',
    title: p.file_name,
    description: p.notes,
    createdAt: p.created_at,
    category: p.category,
    fileType: (p.file_type === 'video' || isVideo(p.file_name, p.mime_type)) ? 'video' : 'photo',
    mimeType: p.mime_type,
  }))

  const {
    isSelecting,
    selectedIds,
    isBatchDownloading,
    batchProgress,
    toggleSelect,
    toggleSelectMode,
    selectAll,
    handleDownloadSelected,
    handleDownloadAll,
    handleDeleteSelected,
  } = usePhotoSelection({
    visiblePhotos,
    setPhotos,
    activeFolder,
  })

  const {
    showUploadModal,
    uploadFiles,
    uploadPreviews,
    uploadNotes,
    setUploadNotes,
    uploadError,
    uploading,
    currentUploadIndex,
    isDragging,
    setIsDragging,
    openUploadModal,
    closeUploadModal,
    handleFilesSelected,
    removeUploadFile,
    handleUpload,
  } = usePhotoUpload({
    petId,
    isVet,
    activeFolder,
    setPhotos,
  })

  const handleDeletePhoto = async (photoId: string | number) => {
    try {
      const res = await fetch(`/api/files/${photoId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        alert(data.error || 'Error al eliminar la foto')
        return
      }
      setPhotos((prev) => prev.filter((p) => p.id !== String(photoId)))
      setActivePhotoIndex(null)
    } catch (err) {
      console.warn('Network catch during photo delete:', err)
      setPhotos((prev) => prev.filter((p) => p.id !== String(photoId)))
      setActivePhotoIndex(null)
    }
  }

  return (
    <div className="space-y-4">
      {/* Folder Sub-navigation (Only shown to owners) */}
      {!isVet && (
        <FolderNav activeFolder={activeFolder} onFolderChange={setActiveFolder} />
      )}

      {/* Header bar */}
      <GalleryHeader
        isVet={isVet}
        activeFolder={activeFolder}
        photosCount={visiblePhotos.length}
        isSelecting={isSelecting}
        isBatchDownloading={isBatchDownloading}
        onDownloadAll={handleDownloadAll}
        onToggleSelect={toggleSelectMode}
        onOpenUploadModal={openUploadModal}
      />

      {/* Selection Action Bar (when selecting) */}
      {isSelecting && (
        <SelectionActionBar
          selectedCount={selectedIds.size}
          totalCount={visiblePhotos.length}
          isAllSelected={selectedIds.size === visiblePhotos.length}
          isBatchDownloading={isBatchDownloading}
          batchProgress={batchProgress}
          onToggleSelectAll={selectAll}
          onDeleteSelected={handleDeleteSelected}
          onDownloadSelected={handleDownloadSelected}
        />
      )}

      {/* Batch Download Progress Modal / Floating Overlay */}
      {isBatchDownloading && !isSelecting && (
        <BatchProgressOverlay
          batchProgress={batchProgress}
          totalPhotos={visiblePhotos.length}
        />
      )}

      {/* Photo Grid or Empty State */}
      {visiblePhotos.length === 0 ? (
        <EmptyGalleryState
          isVet={isVet}
          activeFolder={activeFolder}
          onOpenUpload={openUploadModal}
        />
      ) : (
        <PhotoGrid
          photos={visiblePhotos}
          selectedIds={selectedIds}
          isSelecting={isSelecting}
          onToggleSelect={toggleSelect}
          onOpenLightbox={setActivePhotoIndex}
        />
      )}

      {/* Premium Upload Modal */}
      <UploadModal
        isOpen={showUploadModal}
        isVet={isVet}
        activeFolder={activeFolder}
        onFolderChange={setActiveFolder}
        uploadFiles={uploadFiles}
        uploadPreviews={uploadPreviews}
        uploadNotes={uploadNotes}
        setUploadNotes={setUploadNotes}
        uploadError={uploadError}
        uploading={uploading}
        currentUploadIndex={currentUploadIndex}
        isDragging={isDragging}
        setIsDragging={setIsDragging}
        onFilesSelected={handleFilesSelected}
        onRemoveFile={removeUploadFile}
        onClose={closeUploadModal}
        onSubmit={handleUpload}
      />

      {/* Ultra-fluid Image Viewer Modal */}
      <FluidImageViewer
        images={fluidImages}
        initialIndex={activePhotoIndex ?? 0}
        isOpen={activePhotoIndex !== null}
        onClose={() => setActivePhotoIndex(null)}
        onIndexChange={setActivePhotoIndex}
        onDelete={handleDeletePhoto}
        canDelete={true}
      />
    </div>
  )
}
