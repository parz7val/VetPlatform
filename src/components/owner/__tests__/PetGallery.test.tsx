// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import PetGallery from '../PetGallery'
import type { GalleryPhoto } from '../gallery/types'

vi.mock('next/navigation', () => ({
  usePathname: () => '/owner/pets/pet-123',
}))

const mockPhotos: GalleryPhoto[] = [
  {
    id: 'photo-1',
    file_name: 'foto1.jpg',
    file_path: 'pets/pet-123/foto1.jpg',
    notes: 'Paseo en el parque',
    created_at: '2026-06-15T12:00:00Z',
    category: 'shared',
    publicUrl: 'https://example.com/foto1.jpg',
  },
  {
    id: 'photo-2',
    file_name: 'foto2.jpg',
    file_path: 'pets/pet-123/foto2.jpg',
    notes: 'Foto privada de casa',
    created_at: '2026-06-16T12:00:00Z',
    category: 'private',
    publicUrl: 'https://example.com/foto2.jpg',
  },
]

describe('PetGallery (Modularized Component)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('renders folder navigation and shared photos by default for owners', () => {
    render(
      <PetGallery
        petId="pet-123"
        initialPhotos={mockPhotos}
        isVet={false}
      />
    )

    expect(screen.getByRole('button', { name: /Historial Compartido/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Fotos Privadas/i })).toBeInTheDocument()
    expect(screen.getByText(/Historial Compartido · 1 fotos/i)).toBeInTheDocument()
    expect(screen.getByText('Paseo en el parque')).toBeInTheDocument()
    expect(screen.queryByText('Foto privada de casa')).not.toBeInTheDocument()
  })

  it('switches between Shared and Private folders for owners', () => {
    render(
      <PetGallery
        petId="pet-123"
        initialPhotos={mockPhotos}
        isVet={false}
      />
    )

    const privateFolderBtn = screen.getByRole('button', { name: /Fotos Privadas/i })
    fireEvent.click(privateFolderBtn)

    expect(screen.getByText(/Fotos Privadas · 1 fotos/i)).toBeInTheDocument()
    expect(screen.getByText('Foto privada de casa')).toBeInTheDocument()
    expect(screen.queryByText('Paseo en el parque')).not.toBeInTheDocument()
  })

  it('hides private folder and folder navigation when accessed by a veterinarian', () => {
    render(
      <PetGallery
        petId="pet-123"
        initialPhotos={mockPhotos}
        isVet={true}
      />
    )

    expect(screen.queryByRole('button', { name: /Historial Compartido/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Fotos Privadas/i })).not.toBeInTheDocument()
    expect(screen.getByText(/Galería Compartida · 1 fotos/i)).toBeInTheDocument()
    expect(screen.getByText('Paseo en el parque')).toBeInTheDocument()
    expect(screen.queryByText('Foto privada de casa')).not.toBeInTheDocument()
  })

  it('toggles selection mode and selection action bar', () => {
    render(
      <PetGallery
        petId="pet-123"
        initialPhotos={mockPhotos}
        isVet={false}
      />
    )

    const selectBtn = screen.getByRole('button', { name: /Seleccionar/i })
    fireEvent.click(selectBtn)

    expect(screen.getByRole('button', { name: /Cancelar/i })).toBeInTheDocument()
    expect(screen.getByText(/0 de 1 seleccionadas/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Seleccionar todas/i })).toBeInTheDocument()
  })

  it('opens and closes the upload modal', () => {
    render(
      <PetGallery
        petId="pet-123"
        initialPhotos={mockPhotos}
        isVet={false}
      />
    )

    const addBtn = screen.getByRole('button', { name: /Añadir foto/i })
    fireEvent.click(addBtn)

    expect(screen.getByText('Subir fotos o vídeos')).toBeInTheDocument()
    expect(screen.getByText(/Arrastra o haz clic para seleccionar/i)).toBeInTheDocument()

    const cancelBtn = screen.getByRole('button', { name: /Cancelar/i })
    fireEvent.click(cancelBtn)

    expect(screen.queryByText('Subir fotos o vídeos')).not.toBeInTheDocument()
  })

  it('renders empty gallery state when there are no photos in folder', () => {
    render(
      <PetGallery
        petId="pet-123"
        initialPhotos={[]}
        isVet={false}
      />
    )

    expect(screen.getByText('Añade fotos de tu mascota')).toBeInTheDocument()
    expect(screen.getByText(/Sube fotos para que tu veterinario pueda ver el historial visual/i)).toBeInTheDocument()
  })

  it('renders video element and play icon when photo item is a video', () => {
    const videoPhoto: GalleryPhoto = {
      id: 'video-1',
      file_name: 'whatsapp_video.mp4',
      file_path: 'pets/pet-123/whatsapp_video.mp4',
      notes: 'Video jugando',
      created_at: '2026-06-15T12:00:00Z',
      category: 'shared',
      publicUrl: 'https://example.com/whatsapp_video.mp4',
      file_type: 'video',
      mime_type: 'video/mp4',
    }

    const { container } = render(
      <PetGallery
        petId="pet-123"
        initialPhotos={[videoPhoto]}
        isVet={false}
      />
    )

    const videoEl = container.querySelector('video')
    expect(videoEl).toBeInTheDocument()
    expect(videoEl).toHaveAttribute('src', 'https://example.com/whatsapp_video.mp4')
  })
})
