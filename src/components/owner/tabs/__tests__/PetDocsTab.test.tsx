// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PetDocsTab from '../PetDocsTab'
import type { PetFile } from '@/types'

vi.mock('next/navigation', () => ({
  usePathname: () => '/owner/pets/pet-1',
  useRouter: () => ({
    push: vi.fn(),
  }),
}))

const mockDocs: PetFile[] = [
  {
    id: 'doc-1',
    pet_id: 'pet-1',
    file_name: 'analitica_sangre.pdf',
    file_type: 'other',
    mime_type: 'application/pdf',
    category: 'medical_tests',
    file_size: 1024000,
    created_at: '2026-03-10T10:00:00Z',
    notes: 'Analítica Sanguínea Anual',
    file_path: '/path/to/doc-1',
  },
  {
    id: 'doc-2',
    pet_id: 'pet-1',
    file_name: 'pasaporte_europeo.pdf',
    file_type: 'other',
    mime_type: 'application/pdf',
    category: 'passport',
    file_size: 2048000,
    created_at: '2026-02-01T10:00:00Z',
    notes: 'Pasaporte Europeo Oficial',
    file_path: '/path/to/doc-2',
  },
  {
    id: 'doc-3',
    pet_id: 'pet-1',
    file_name: 'poliza_rc.pdf',
    file_type: 'other',
    mime_type: 'application/pdf',
    category: 'insurance_rc',
    file_size: 512000,
    created_at: '2026-01-15T10:00:00Z',
    notes: 'Póliza Seguro RC Mapfre',
    file_path: '/path/to/doc-3',
  },
]

describe('PetDocsTab (Modularized Component)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    global.fetch = vi.fn().mockImplementation((url: string) => {
      if (url.includes('/api/vet/prescriptions')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ prescriptions: [] }),
        })
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    })
  })

  it('renders all 3 main sub-tab buttons', async () => {
    render(<PetDocsTab petId="pet-1" initialDocs={mockDocs} />)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Informes Médicos/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Pasaporte/i })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: /Seguros/i })).toBeInTheDocument()
    })
  })

  it('renders medical reports under the default Informes tab', async () => {
    render(<PetDocsTab petId="pet-1" initialDocs={mockDocs} />)

    await waitFor(() => {
      expect(screen.getByText('Analítica Sanguínea Anual')).toBeInTheDocument()
    })
  })

  it('switches to Pasaporte subtab and filters documents correctly', async () => {
    render(<PetDocsTab petId="pet-1" initialDocs={mockDocs} />)

    await waitFor(() => {
      expect(screen.getByText('Analítica Sanguínea Anual')).toBeInTheDocument()
    })

    const passportBtn = screen.getByRole('button', { name: /Pasaporte/i })
    fireEvent.click(passportBtn)

    await waitFor(() => {
      expect(screen.getByText('Pasaporte Europeo Oficial')).toBeInTheDocument()
      expect(screen.queryByText('Analítica Sanguínea Anual')).not.toBeInTheDocument()
    })
  })

  it('switches to Seguros subtab and renders RC and Médico options', async () => {
    render(<PetDocsTab petId="pet-1" initialDocs={mockDocs} />)

    await waitFor(() => {
      expect(screen.getByText('Analítica Sanguínea Anual')).toBeInTheDocument()
    })

    const segurosBtn = screen.getByRole('button', { name: /Seguros/i })
    fireEvent.click(segurosBtn)

    await waitFor(() => {
      expect(screen.getByText('Seguro RC')).toBeInTheDocument()
      expect(screen.getByText('Seguro Médico')).toBeInTheDocument()
      expect(screen.getByText('Póliza Seguro RC Mapfre')).toBeInTheDocument()
    })
  })

  it('renders empty state when there are no documents in a folder', async () => {
    render(<PetDocsTab petId="pet-1" initialDocs={[]} />)

    const passportBtn = screen.getByRole('button', { name: /Pasaporte/i })
    fireEvent.click(passportBtn)

    await waitFor(() => {
      expect(screen.getByText('No hay documentos en esta carpeta')).toBeInTheDocument()
    })
  })
})
