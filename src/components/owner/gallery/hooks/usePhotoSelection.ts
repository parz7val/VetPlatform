'use client'

import { useState, type Dispatch, type SetStateAction } from 'react'
import { downloadBatchAsZip, type BatchProgress } from '@/lib/media/batchDownloader'
import type { GalleryPhoto, ActiveGalleryFolder } from '../types'

interface UsePhotoSelectionProps {
  visiblePhotos: GalleryPhoto[]
  setPhotos: Dispatch<SetStateAction<GalleryPhoto[]>>
  activeFolder: ActiveGalleryFolder
}

export function usePhotoSelection({
  visiblePhotos,
  setPhotos,
  activeFolder,
}: UsePhotoSelectionProps) {
  const [isSelecting, setIsSelecting] = useState(false)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())
  const [isBatchDownloading, setIsBatchDownloading] = useState(false)
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null)

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleSelectMode = () => {
    setIsSelecting((prev) => !prev)
    setSelectedIds(new Set())
  }

  const selectAll = () => {
    if (selectedIds.size === visiblePhotos.length) {
      setSelectedIds(new Set())
    } else {
      setSelectedIds(new Set(visiblePhotos.map((p) => p.id)))
    }
  }

  const handleDownloadSelected = async () => {
    const itemsToDownload = visiblePhotos.filter((p) => selectedIds.has(p.id))
    if (itemsToDownload.length === 0) return

    setIsBatchDownloading(true)
    try {
      await downloadBatchAsZip({
        items: itemsToDownload.map((p) => ({
          id: p.id,
          url: p.publicUrl || '',
          title: p.file_name,
          description: p.notes,
          createdAt: p.created_at,
        })),
        zipFilename: `mascota_fotos_seleccionadas_${itemsToDownload.length}`,
        concurrency: 3,
        onProgress: setBatchProgress,
      })
      setIsSelecting(false)
      setSelectedIds(new Set())
    } catch (err) {
      console.error('Error downloading batch:', err)
    } finally {
      setIsBatchDownloading(false)
      setBatchProgress(null)
    }
  }

  const handleDownloadAll = async () => {
    if (visiblePhotos.length === 0) return

    setIsBatchDownloading(true)
    try {
      await downloadBatchAsZip({
        items: visiblePhotos.map((p) => ({
          id: p.id,
          url: p.publicUrl || '',
          title: p.file_name,
          description: p.notes,
          createdAt: p.created_at,
        })),
        zipFilename: `mascota_album_${activeFolder}_${visiblePhotos.length}_fotos`,
        concurrency: 3,
        onProgress: setBatchProgress,
      })
    } catch (err) {
      console.error('Error downloading all:', err)
    } finally {
      setIsBatchDownloading(false)
      setBatchProgress(null)
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0) return
    const count = selectedIds.size
    if (!confirm(`¿Eliminar ${count} foto${count !== 1 ? 's' : ''}? Esta acción no se puede deshacer.`)) {
      return
    }

    const idsToDelete = Array.from(selectedIds)
    try {
      await Promise.allSettled(
        idsToDelete.map((id) =>
          fetch(`/api/files/${id}`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
          })
        )
      )
      setPhotos((prev) => prev.filter((p) => !selectedIds.has(p.id)))
      setSelectedIds(new Set())
      setIsSelecting(false)
    } catch (err) {
      console.warn('Network catch during batch delete:', err)
      setPhotos((prev) => prev.filter((p) => !selectedIds.has(p.id)))
      setSelectedIds(new Set())
      setIsSelecting(false)
    }
  }

  return {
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
  }
}
