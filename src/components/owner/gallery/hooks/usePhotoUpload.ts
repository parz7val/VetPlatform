'use client'

import { useState, type Dispatch, type SetStateAction, type FormEvent } from 'react'
import type { GalleryPhoto, ActiveGalleryFolder } from '../types'
import { compressImage } from '../imageCompressor'
import { isVideo, isImage, isSupportedMedia } from '@/lib/media/mimeSniffer'

interface UsePhotoUploadProps {
  petId: string
  isVet: boolean
  activeFolder: ActiveGalleryFolder
  setPhotos: Dispatch<SetStateAction<GalleryPhoto[]>>
}

export function usePhotoUpload({
  petId,
  isVet,
  activeFolder,
  setPhotos,
}: UsePhotoUploadProps) {
  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadFiles, setUploadFiles] = useState<File[]>([])
  const [uploadPreviews, setUploadPreviews] = useState<string[]>([])
  const [uploadNotes, setUploadNotes] = useState('')
  const [uploadError, setUploadError] = useState('')
  const [uploading, setUploading] = useState(false)
  const [currentUploadIndex, setCurrentUploadIndex] = useState<number | null>(null)
  const [isDragging, setIsDragging] = useState(false)

  const openUploadModal = () => {
    setUploadFiles([])
    setUploadPreviews([])
    setUploadNotes('')
    setUploadError('')
    setShowUploadModal(true)
  }

  const closeUploadModal = () => {
    setShowUploadModal(false)
  }

  const handleFilesSelected = (files: FileList) => {
    const valid = Array.from(files).filter(
      (f) => isSupportedMedia(f.name, f.type) || f.type.startsWith('image/') || f.type.startsWith('video/')
    )
    if (valid.length > 0) {
      setUploadFiles((prev) => [...prev, ...valid])
      const newPreviews = valid.map((f) =>
        (isImage(f.name, f.type) || isVideo(f.name, f.type) || f.type.startsWith('image/') || f.type.startsWith('video/'))
          ? URL.createObjectURL(f)
          : ''
      )
      setUploadPreviews((prev) => [...prev, ...newPreviews])
      setUploadError('')
    }
  }

  const removeUploadFile = (idx: number) => {
    if (uploadPreviews[idx]) {
      URL.revokeObjectURL(uploadPreviews[idx])
    }
    setUploadFiles((prev) => prev.filter((_, i) => i !== idx))
    setUploadPreviews((prev) => prev.filter((_, i) => i !== idx))
  }

  const handleUpload = async (e: FormEvent) => {
    e.preventDefault()
    if (uploadFiles.length === 0) {
      setUploadError('Selecciona al menos una foto o vídeo')
      return
    }
    setUploading(true)
    setUploadError('')

    const remainingFiles = [...uploadFiles]
    const uploadedItems: GalleryPhoto[] = []
    let lastError = ''

    const uploadFolder = isVet ? 'shared' : activeFolder

    for (let i = 0; i < uploadFiles.length; i++) {
      setCurrentUploadIndex(i)
      const rawFile = uploadFiles[i]

      try {
        const isVideoFile = isVideo(rawFile.name, rawFile.type) || rawFile.type.startsWith('video/')
        const fileToUpload = isVideoFile ? rawFile : await compressImage(rawFile)

        const fd = new FormData()
        fd.append('file', fileToUpload)
        fd.append('pet_id', petId)
        fd.append('file_type', isVideoFile ? 'video' : 'photo')
        fd.append('notes', uploadNotes.trim() || rawFile.name.split('.')[0])
        fd.append('category', uploadFolder)

        const res = await fetch('/api/files/upload', {
          method: 'POST',
          body: fd,
          credentials: 'include',
        })

        let data: any = null
        const isJson = res.headers.get('content-type')?.includes('application/json')
        if (isJson) {
          try {
            data = await res.json()
          } catch {
            // ignore parse failure
          }
        }

        if (!res.ok) {
          const errMsg = data?.error || (res.status === 413
            ? `El archivo excede el tamaño máximo permitido por el servidor (HTTP 413)`
            : `Error en el servidor al subir ${rawFile.name} (HTTP ${res.status})`)
          throw new Error(errMsg)
        }

        const newFileRecord = data?.file
        if (!newFileRecord) {
          throw new Error(`Respuesta inesperada del servidor al subir ${rawFile.name}`)
        }

        // Obtener la URL firmada inmediatamente para mostrar la foto al instante
        try {
          const urlRes = await fetch(`/api/files/${newFileRecord.id}`)
          if (urlRes.ok && urlRes.headers.get('content-type')?.includes('application/json')) {
            const urlData = await urlRes.json()
            newFileRecord.publicUrl = urlData?.url || ''
          }
        } catch (urlErr) {
          console.error('Error fetching public URL:', urlErr)
        }

        uploadedItems.push(newFileRecord)
        remainingFiles.shift()
      } catch (err: any) {
        console.error(`Error subiendo foto ${rawFile.name}:`, err)
        lastError = err.message || `Error subiendo ${rawFile.name}`
        break
      }
    }

    if (uploadedItems.length > 0) {
      setPhotos((prev) => [...uploadedItems.reverse(), ...prev])
    }

    // Limpiar urls de preview
    const uploadedCount = uploadFiles.length - remainingFiles.length
    uploadPreviews.slice(0, uploadedCount).forEach((url) => {
      if (url) URL.revokeObjectURL(url)
    })

    setUploadFiles(remainingFiles)
    setUploadPreviews((prev) => prev.slice(uploadedCount))
    setUploading(false)
    setCurrentUploadIndex(null)

    if (remainingFiles.length === 0) {
      setUploadNotes('')
      setShowUploadModal(false)
    } else {
      setUploadError(`Error al subir fotos: ${lastError}. Las restantes quedaron en cola.`)
    }
  }

  return {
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
  }
}
