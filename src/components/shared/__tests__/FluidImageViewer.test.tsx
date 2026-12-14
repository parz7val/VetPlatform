// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import FluidImageViewer, { FluidImageItem } from '../FluidImageViewer'

const mockImages: FluidImageItem[] = [
  {
    id: '1',
    url: 'https://example.com/photo1.jpg',
    title: 'Foto 1 de Luna',
    description: 'Control de patita izquierda',
    createdAt: '2026-05-10T12:00:00Z',
    category: 'shared',
  },
  {
    id: '2',
    url: 'https://example.com/photo2.jpg',
    title: 'Foto 2 de Luna',
    description: 'Evolución cicatrización',
    createdAt: '2026-05-15T14:00:00Z',
    category: 'shared',
  },
  {
    id: '3',
    url: 'https://example.com/photo3.jpg',
    title: 'Foto 3 de Luna',
    description: 'Alta médica',
    createdAt: '2026-05-20T16:00:00Z',
    category: 'private',
  },
]

describe('FluidImageViewer Component', () => {
  beforeEach(() => {
    window.HTMLElement.prototype.scrollIntoView = vi.fn()
  })

  it('does not render when isOpen is false', () => {
    const { container } = render(
      <FluidImageViewer
        images={mockImages}
        isOpen={false}
        onClose={() => {}}
      />
    )
    expect(container).toBeEmptyDOMElement()
  })

  it('renders correctly when open with counter and active photo details', () => {
    render(
      <FluidImageViewer
        images={mockImages}
        initialIndex={0}
        isOpen={true}
        onClose={() => {}}
      />
    )

    expect(screen.getByText('Foto 1 de Luna')).toBeInTheDocument()
    expect(screen.getByText('Control de patita izquierda')).toBeInTheDocument()
    expect(screen.getByTitle('Descargar foto en alta calidad')).toBeInTheDocument()
  })

  it('navigates to next image on click and keyboard arrow', () => {
    const onIndexChange = vi.fn()
    render(
      <FluidImageViewer
        images={mockImages}
        initialIndex={0}
        isOpen={true}
        onClose={() => {}}
        onIndexChange={onIndexChange}
      />
    )

    const nextBtn = screen.getByTitle('Siguiente (Flecha derecha)')
    fireEvent.click(nextBtn)
    expect(onIndexChange).toHaveBeenCalledWith(1)
    expect(screen.getByText('Evolución cicatrización')).toBeInTheDocument()

    // Test ArrowLeft to go back
    fireEvent.keyDown(window, { key: 'ArrowLeft' })
    expect(onIndexChange).toHaveBeenCalledWith(0)
    expect(screen.getByText('Control de patita izquierda')).toBeInTheDocument()
  })

  it('calls onClose when Escape key is pressed or Close button clicked', () => {
    const onClose = vi.fn()
    render(
      <FluidImageViewer
        images={mockImages}
        initialIndex={0}
        isOpen={true}
        onClose={onClose}
      />
    )

    const closeBtn = screen.getByTitle('Cerrar (Esc)')
    fireEvent.click(closeBtn)
    expect(onClose).toHaveBeenCalled()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('rotates photo when pressing R or clicking rotate button', () => {
    render(
      <FluidImageViewer
        images={mockImages}
        initialIndex={0}
        isOpen={true}
        onClose={() => {}}
      />
    )

    const rotateBtn = screen.getByTitle('Rotar 90° (R)')
    fireEvent.click(rotateBtn)
    // Rotate keyboard
    fireEvent.keyDown(window, { key: 'r' })
  })

  it('allows clicking thumbnails to jump directly to any photo', () => {
    const onIndexChange = vi.fn()
    render(
      <FluidImageViewer
        images={mockImages}
        initialIndex={0}
        isOpen={true}
        onClose={() => {}}
        onIndexChange={onIndexChange}
      />
    )

    const thumb3 = screen.getByTitle('Foto 3 de Luna')
    fireEvent.click(thumb3)
    expect(onIndexChange).toHaveBeenCalledWith(2)
    expect(screen.getByText('Alta médica')).toBeInTheDocument()
  })

  it('renders native video element with controls for video items (WhatsApp mp4/mov)', () => {
    const mediaWithVideos: FluidImageItem[] = [
      {
        id: 'v1',
        url: 'https://example.com/VID-20260924-WA0001.mp4',
        title: 'VID-20260924-WA0001.mp4',
        description: 'Video de Luna caminando',
        fileType: 'video',
      },
      {
        id: 'p1',
        url: 'https://example.com/photo.jpg',
        title: 'Foto normal',
        fileType: 'photo',
      },
    ]

    const { container } = render(
      <FluidImageViewer
        images={mediaWithVideos}
        initialIndex={0}
        isOpen={true}
        onClose={() => {}}
      />
    )

    // Should render a <video> element instead of <img> in main canvas
    const videoEl = container.querySelector('video')
    expect(videoEl).toBeInTheDocument()
    expect(videoEl?.getAttribute('src')).toBe('https://example.com/VID-20260924-WA0001.mp4')
    expect(videoEl?.hasAttribute('controls')).toBe(true)

    // Zoom and Rotate controls should be disabled for video
    const zoomOut = screen.getByTitle('Alejar (-)')
    const zoomIn = screen.getByTitle('Acercar (+)')
    const rotate = screen.getByTitle('Rotar 90° (R)')

    expect(zoomOut).toBeDisabled()
    expect(zoomIn).toBeDisabled()
    expect(rotate).toBeDisabled()
  })
})
