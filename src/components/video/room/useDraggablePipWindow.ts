'use client'

import { useState, useEffect, useRef, useCallback } from 'react'

export function useDraggablePipWindow(isOpen: boolean) {
  const [pipPos, setPipPos] = useState<{ x: number; y: number } | null>(null)
  const [isExpanded, setIsExpanded] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const isDragging = useRef(false)
  const dragStart = useRef({ x: 0, y: 0 })
  const initialPos = useRef({ x: 0, y: 0 })
  const overlayRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (isOpen && !pipPos && typeof window !== 'undefined') {
      const width = isExpanded ? 760 : 380
      const height = isExpanded ? 480 : 235
      setPipPos({ x: window.innerWidth - width - 24, y: window.innerHeight - height - 24 })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isExpanded])

  useEffect(() => {
    const onResize = () => setPipPos(prev => {
      if (!prev) return null
      const width = isExpanded ? 760 : 380
      const height = isExpanded ? 480 : 235
      return {
        x: Math.max(8, Math.min(window.innerWidth - width - 8, prev.x)),
        y: Math.max(8, Math.min(window.innerHeight - height - 8, prev.y)),
      }
    })
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [isExpanded])

  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (isFullscreen) return
    const target = e.target as HTMLElement
    if (target.closest('button') || target.closest('a')) return
    e.preventDefault()

    const cx = 'touches' in e ? e.touches[0].clientX : e.clientX
    const cy = 'touches' in e ? e.touches[0].clientY : e.clientY
    isDragging.current = true
    dragStart.current = { x: cx, y: cy }
    const width = isExpanded ? 760 : 380
    const height = isExpanded ? 480 : 235
    initialPos.current = {
      x: pipPos?.x ?? (window.innerWidth - width - 24),
      y: pipPos?.y ?? (window.innerHeight - height - 24),
    }

    const move = (ev: MouseEvent | TouchEvent) => {
      if (!isDragging.current) return
      const mx = 'touches' in ev ? ev.touches[0].clientX : ev.clientX
      const my = 'touches' in ev ? ev.touches[0].clientY : ev.clientY
      const newX = Math.max(8, Math.min(window.innerWidth - width - 8, initialPos.current.x + mx - dragStart.current.x))
      const newY = Math.max(8, Math.min(window.innerHeight - height - 8, initialPos.current.y + my - dragStart.current.y))
      if (overlayRef.current) {
        overlayRef.current.style.left = `${newX}px`
        overlayRef.current.style.top = `${newY}px`
        overlayRef.current.style.bottom = 'auto'
        overlayRef.current.style.right = 'auto'
      }
    }

    const up = (ev: MouseEvent | TouchEvent) => {
      isDragging.current = false
      const mx = 'changedTouches' in ev ? ev.changedTouches[0].clientX : (ev as MouseEvent).clientX
      const my = 'changedTouches' in ev ? ev.changedTouches[0].clientY : (ev as MouseEvent).clientY
      const newX = Math.max(8, Math.min(window.innerWidth - width - 8, initialPos.current.x + mx - dragStart.current.x))
      const newY = Math.max(8, Math.min(window.innerHeight - height - 8, initialPos.current.y + my - dragStart.current.y))
      setPipPos({ x: newX, y: newY })

      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', up)
      document.removeEventListener('touchmove', move)
      document.removeEventListener('touchend', up)
    }

    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', up)
    document.addEventListener('touchmove', move)
    document.addEventListener('touchend', up)
  }, [isFullscreen, pipPos, isExpanded])

  return {
    pipPos,
    isExpanded,
    setIsExpanded,
    isFullscreen,
    setIsFullscreen,
    overlayRef,
    handleDragStart,
  }
}
