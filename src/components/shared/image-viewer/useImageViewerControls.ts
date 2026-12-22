'use client'

import type React from 'react'
import { useState, useRef, useEffect, useCallback } from 'react'
import { isVideo } from '@/lib/media/mimeSniffer'
import type { FluidImageItem } from './types'

interface UseImageViewerControlsOptions {
  containerRef: React.RefObject<HTMLDivElement | null>
  images: FluidImageItem[]
  initialIndex: number
  isOpen: boolean
  onClose: () => void
  onIndexChange?: (index: number) => void
}

export function useImageViewerControls({
  containerRef,
  images,
  initialIndex,
  isOpen,
  onClose,
  onIndexChange,
}: UseImageViewerControlsOptions) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [rotation, setRotation] = useState(0)
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [showFilmstrip, setShowFilmstrip] = useState(true)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isImageLoaded, setIsImageLoaded] = useState(false)

  const touchStartRef = useRef<{ x: number; y: number; time: number } | null>(null)
  const touchPinchDistRef = useRef<number | null>(null)

  const resetTransform = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
    setRotation(0)
    setIsImageLoaded(false)
  }, [])

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(Math.max(0, Math.min(initialIndex, images.length - 1)))
      resetTransform()
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen, initialIndex, images.length, resetTransform])

  const handleIndexChange = useCallback((newIdx: number) => {
    if (newIdx < 0 || newIdx >= images.length) return
    setCurrentIndex(newIdx)
    resetTransform()
    onIndexChange?.(newIdx)
  }, [images.length, resetTransform, onIndexChange])

  const handlePrev = useCallback(() => {
    if (currentIndex > 0) handleIndexChange(currentIndex - 1)
  }, [currentIndex, handleIndexChange])

  const handleNext = useCallback(() => {
    if (currentIndex < images.length - 1) handleIndexChange(currentIndex + 1)
  }, [currentIndex, images.length, handleIndexChange])

  useEffect(() => {
    if (!isOpen || images.length <= 1) return
    const indicesToPreload = [currentIndex - 1, currentIndex + 1, currentIndex + 2]
    indicesToPreload.forEach(idx => {
      if (idx >= 0 && idx < images.length && images[idx]?.url) {
        const item = images[idx]
        const isVid = item.fileType === 'video' || isVideo(item.title || item.url, item.mimeType)
        if (!isVid) {
          const img = new Image()
          img.src = item.url
        }
      }
    })
  }, [isOpen, currentIndex, images])

  const toggleFullscreen = useCallback(() => {
    if (!containerRef.current) return
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {})
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {})
    }
  }, [containerRef])

  useEffect(() => {
    if (!isOpen) return

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault()
          handlePrev()
          break
        case 'ArrowRight':
        case 'd':
        case 'D':
          if (zoom === 1) {
            e.preventDefault()
            handleNext()
          }
          break
        case 'Escape':
          e.preventDefault()
          onClose()
          break
        case '+':
        case '=':
          e.preventDefault()
          setZoom(z => Math.min(z + 0.5, 4))
          break
        case '-':
        case '_':
          e.preventDefault()
          setZoom(z => {
            const next = Math.max(z - 0.5, 1)
            if (next === 1) setPan({ x: 0, y: 0 })
            return next
          })
          break
        case '0':
          e.preventDefault()
          resetTransform()
          break
        case 'r':
        case 'R':
          e.preventDefault()
          setRotation(r => (r + 90) % 360)
          break
        case 'f':
        case 'F':
          e.preventDefault()
          toggleFullscreen()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, zoom, handlePrev, handleNext, onClose, resetTransform, toggleFullscreen])

  const handleDoubleClick = (e: React.MouseEvent) => {
    if (zoom > 1) {
      resetTransform()
    } else {
      setZoom(2.5)
      const rect = e.currentTarget.getBoundingClientRect()
      const offsetX = e.clientX - rect.left - rect.width / 2
      const offsetY = e.clientY - rect.top - rect.height / 2
      setPan({ x: -offsetX * 0.8, y: -offsetY * 0.8 })
    }
  }

  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault()
    const zoomFactor = e.deltaY < 0 ? 1.2 : 0.8
    setZoom(prevZoom => {
      const nextZoom = Math.min(Math.max(prevZoom * zoomFactor, 1), 4)
      if (nextZoom === 1) setPan({ x: 0, y: 0 })
      return nextZoom
    })
  }

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return
    setIsDragging(true)
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
  }

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || zoom <= 1) return
    setPan({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y })
  }

  const handleMouseUp = () => setIsDragging(false)

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 1) {
      const t = e.touches[0]
      touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now() }
      if (zoom > 1) {
        setIsDragging(true)
        setDragStart({ x: t.clientX - pan.x, y: t.clientY - pan.y })
      }
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      touchPinchDistRef.current = Math.hypot(dx, dy)
    }
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 1 && zoom > 1 && isDragging) {
      const t = e.touches[0]
      setPan({ x: t.clientX - dragStart.x, y: t.clientY - dragStart.y })
    } else if (e.touches.length === 2 && touchPinchDistRef.current !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX
      const dy = e.touches[0].clientY - e.touches[1].clientY
      const currentDist = Math.hypot(dx, dy)
      const ratio = currentDist / touchPinchDistRef.current
      setZoom(z => Math.min(Math.max(z * (ratio > 1 ? 1.05 : 0.95), 1), 4))
      touchPinchDistRef.current = currentDist
    }
  }

  const handleTouchEnd = (e: React.TouchEvent) => {
    setIsDragging(false)
    touchPinchDistRef.current = null

    if (!touchStartRef.current || zoom > 1) return
    const touch = e.changedTouches[0]
    const deltaX = touch.clientX - touchStartRef.current.x
    const deltaY = touch.clientY - touchStartRef.current.y
    const duration = Date.now() - touchStartRef.current.time

    if (deltaY > 100 && Math.abs(deltaX) < 80 && duration < 400) {
      onClose()
      return
    }
    if (Math.abs(deltaX) > 50 && duration < 500) {
      if (deltaX < 0) handleNext()
      else handlePrev()
    }
    touchStartRef.current = null
  }

  return {
    currentIndex,
    zoom,
    pan,
    rotation,
    showFilmstrip,
    isFullscreen,
    isImageLoaded,
    setZoom,
    setPan,
    setRotation,
    setShowFilmstrip,
    setIsImageLoaded,
    resetTransform,
    handleIndexChange,
    handlePrev,
    handleNext,
    toggleFullscreen,
    handleDoubleClick,
    handleWheel,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
  }
}
