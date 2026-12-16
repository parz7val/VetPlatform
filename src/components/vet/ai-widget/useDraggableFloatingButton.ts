'use client'

import type React from 'react'
import { useState, useRef, useEffect } from 'react'

export function useDraggableFloatingButton(
  isOpen: boolean,
  buttonRef: React.RefObject<HTMLButtonElement | null>,
  storageKey = 'pf_ai_chat_position',
) {
  const [position, setPosition] = useState<{ x: number; y: number } | null>(null)
  const positionRef = useRef<{ x: number; y: number } | null>(null)
  const [dragEnabled, setDragEnabled] = useState(false)
  const longPressTimer = useRef<NodeJS.Timeout | null>(null)
  const startPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const dragStartOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 })
  const isDraggingActive = useRef(false)
  const wasDraggedRef = useRef(false)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedPos = localStorage.getItem(storageKey)
      if (savedPos) {
        try {
          const parsed = JSON.parse(savedPos)
          setPosition(parsed)
          positionRef.current = parsed
        } catch {}
      }
    }
  }, [storageKey])

  useEffect(() => {
    if (isOpen) return

    const handleStart = (clientX: number, clientY: number) => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
      startPos.current = { x: clientX, y: clientY }
      setDragEnabled(false)
      isDraggingActive.current = false

      longPressTimer.current = setTimeout(() => {
        setDragEnabled(true)
        isDraggingActive.current = true
        if (buttonRef.current) {
          const rect = buttonRef.current.getBoundingClientRect()
          dragStartOffset.current = {
            x: clientX - rect.left,
            y: clientY - rect.top,
          }
        }
      }, 1000)
    }

    const handleMove = (clientX: number, clientY: number, e: MouseEvent | TouchEvent) => {
      if (longPressTimer.current && !isDraggingActive.current) {
        const dx = clientX - startPos.current.x
        const dy = clientY - startPos.current.y
        if (Math.sqrt(dx * dx + dy * dy) > 8) {
          clearTimeout(longPressTimer.current)
          longPressTimer.current = null
        }
      }

      if (isDraggingActive.current) {
        if (e.cancelable) e.preventDefault()
        const btnSize = 56
        const newPos = {
          x: Math.max(8, Math.min(clientX - dragStartOffset.current.x, window.innerWidth - btnSize - 8)),
          y: Math.max(8, Math.min(clientY - dragStartOffset.current.y, window.innerHeight - btnSize - 8)),
        }
        setPosition(newPos)
        positionRef.current = newPos
      }
    }

    const handleEnd = () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
      const wasDragging = isDraggingActive.current
      isDraggingActive.current = false
      setDragEnabled(false)
      if (wasDragging && positionRef.current) {
        localStorage.setItem(storageKey, JSON.stringify(positionRef.current))
      }
      return wasDragging
    }

    const onMove = (e: MouseEvent) => handleMove(e.clientX, e.clientY, e)
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 0) handleMove(e.touches[0].clientX, e.touches[0].clientY, e)
    }
    const onEnd = () => {
      const wasDragging = handleEnd()
      if (wasDragging) {
        wasDraggedRef.current = true
        setTimeout(() => { wasDraggedRef.current = false }, 50)
      }
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onEnd)
    }

    const onMouseDownHandler = (e: MouseEvent) => {
      if (e.button !== 0) return
      handleStart(e.clientX, e.clientY)
      window.addEventListener('mousemove', onMove)
      window.addEventListener('mouseup', onEnd)
    }

    const onTouchStartHandler = (e: TouchEvent) => {
      if (e.touches.length > 0) {
        handleStart(e.touches[0].clientX, e.touches[0].clientY)
        window.addEventListener('touchmove', onTouchMove, { passive: false })
        window.addEventListener('touchend', onEnd)
      }
    }

    const buttonEl = buttonRef.current
    if (buttonEl) {
      buttonEl.addEventListener('mousedown', onMouseDownHandler)
      buttonEl.addEventListener('touchstart', onTouchStartHandler, { passive: true })
    }

    return () => {
      if (buttonEl) {
        buttonEl.removeEventListener('mousedown', onMouseDownHandler)
        buttonEl.removeEventListener('touchstart', onTouchStartHandler)
      }
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onEnd)
      window.removeEventListener('touchmove', onTouchMove)
      window.removeEventListener('touchend', onEnd)
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
    }
  }, [isOpen, buttonRef, storageKey])

  const isLeftHalf = position && typeof window !== 'undefined'
    ? (position.x < window.innerWidth / 2 && window.innerWidth >= 768)
    : false

  return {
    position,
    dragEnabled,
    checkWasDragged: () => wasDraggedRef.current,
    isLeftHalf,
  }
}
