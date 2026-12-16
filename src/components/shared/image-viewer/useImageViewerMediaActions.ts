'use client'

import { useState, useRef } from 'react'
import { downloadBatchAsZip, type BatchProgress } from '@/lib/media/batchDownloader'
import type { FluidImageItem } from './types'

export function useImageViewerMediaActions(images: FluidImageItem[], albumTitle?: string) {
  const [isDeletingSingle, setIsDeletingSingle] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadSuccess, setDownloadSuccess] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const [isBatchDownloading, setIsBatchDownloading] = useState(false)
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null)
  const [batchSuccess, setBatchSuccess] = useState(false)
  const abortControllerRef = useRef<AbortController | null>(null)

  const handleDownload = async (item: FluidImageItem) => {
    if (!item?.url) return
    setIsDownloading(true)
    try {
      const response = await fetch(item.url, { mode: 'cors' })
      if (!response.ok) throw new Error('Fetch failed')
      const blob = await response.blob()
      const blobUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = blobUrl

      const mimeType = blob.type || 'image/jpeg'
      const ext = mimeType.split('/')[1]?.replace('jpeg', 'jpg') || 'jpg'
      const sanitizedName = (item.title || item.alt || `foto-${item.id}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_-]/gi, '_')
        .slice(0, 40)

      link.download = `${sanitizedName || 'vetplatform-foto'}.${ext}`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(blobUrl)

      setDownloadSuccess(true)
      setTimeout(() => setDownloadSuccess(false), 2200)
    } catch {
      const a = document.createElement('a')
      a.href = item.url
      a.download = `foto-${item.id}.jpg`
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setDownloadSuccess(true)
      setTimeout(() => setDownloadSuccess(false), 2200)
    } finally {
      setIsDownloading(false)
    }
  }

  const handleBatchDownload = async () => {
    if (isBatchDownloading || images.length === 0) return
    const controller = new AbortController()
    abortControllerRef.current = controller
    setIsBatchDownloading(true)
    setBatchProgress({ completed: 0, total: images.length, percent: 0, phase: 'fetching' })

    try {
      await downloadBatchAsZip({
        items: images,
        zipFilename: albumTitle ? `${albumTitle.replace(/[^a-z0-9_-]/gi, '_')}_fotos` : `vetplatform_fotos_lote_${images.length}`,
        concurrency: 3,
        onProgress: setBatchProgress,
        signal: controller.signal,
      })
      setBatchSuccess(true)
      setTimeout(() => setBatchSuccess(false), 2500)
    } catch (err: any) {
      if (err.name !== 'AbortError') {
        console.error('Batch download error:', err)
      }
    } finally {
      setIsBatchDownloading(false)
      setBatchProgress(null)
      abortControllerRef.current = null
    }
  }

  const cancelBatchDownload = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
      setIsBatchDownloading(false)
      setBatchProgress(null)
    }
  }

  const handleShare = async (item: FluidImageItem) => {
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      try {
        await (navigator as any).share({
          title: item.title || 'Foto de Mascota - VetPlatform',
          text: item.description || 'Mira esta foto en VetPlatform',
          url: item.url,
        })
        return
      } catch {
        // Fallback to clipboard
      }
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(item.url)
      setCopiedLink(true)
      setTimeout(() => setCopiedLink(false), 2000)
    }
  }

  return {
    isDeletingSingle,
    setIsDeletingSingle,
    isDownloading,
    downloadSuccess,
    copiedLink,
    isBatchDownloading,
    batchProgress,
    batchSuccess,
    handleDownload,
    handleBatchDownload,
    cancelBatchDownload,
    handleShare,
  }
}
