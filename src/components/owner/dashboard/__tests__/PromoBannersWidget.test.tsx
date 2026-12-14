// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import PromoBannersWidget from '../PromoBannersWidget'

const mockBanners = [
  {
    id: 'banner-test-1',
    title: 'Descuento Especial',
    subtitle: 'Ahorra 20% en tu primera consulta.',
    tag: 'OFERTA',
    ctaText: 'Ver Descuento',
    ctaUrl: '/owner/appointments',
    imageUrl: 'https://images.unsplash.com/photo-test',
    isActive: true,
    bgGradient: 'from-red-50 to-amber-50',
    iconName: 'Shield',
    placementLocation: 'dashboard_owner',
    orderIndex: 1,
  },
  {
    id: 'banner-test-2',
    title: 'Segundo Banner',
    subtitle: 'Vacunación al día.',
    tag: 'SALUD',
    ctaText: 'Agendar Vacuna',
    ctaUrl: '/owner/appointments/vaccines',
    imageUrl: 'https://images.unsplash.com/photo-test2',
    isActive: true,
    bgGradient: 'from-blue-50 to-indigo-50',
    iconName: 'Heart',
    placementLocation: 'dashboard_owner',
    orderIndex: 2,
  },
]

describe('PromoBannersWidget', () => {
  beforeEach(() => {
    vi.clearAllMocks()

    // Mock IntersectionObserver
    class MockIntersectionObserver {
      constructor(callback: any) {
        callback([{ isIntersecting: true, intersectionRatio: 1.0 }])
      }
      observe = vi.fn()
      unobserve = vi.fn()
      disconnect = vi.fn()
    }
    window.IntersectionObserver = MockIntersectionObserver as any

    // Mock matchMedia
    window.matchMedia = vi.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    // Mock fetch
    global.fetch = vi.fn().mockImplementation((url) => {
      if (typeof url === 'string' && url.includes('/api/owner/promo-banners/track')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        })
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ banners: mockBanners }),
      })
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders active promo banner with title, tag and CTA', async () => {
    render(<PromoBannersWidget placementLocation="dashboard_owner" />)

    await waitFor(() => {
      expect(screen.getByText('Descuento Especial')).toBeInTheDocument()
      expect(screen.getByText('OFERTA')).toBeInTheDocument()
      expect(screen.getByText('Ver Descuento')).toBeInTheDocument()
    })
  })

  it('navigates to next slide when clicking next button', async () => {
    render(<PromoBannersWidget placementLocation="dashboard_owner" />)

    await waitFor(() => {
      expect(screen.getByText('Descuento Especial')).toBeInTheDocument()
    })

    const nextBtn = screen.getByLabelText('Siguiente anuncio')
    fireEvent.click(nextBtn)

    await waitFor(() => {
      expect(screen.getByText('Segundo Banner')).toBeInTheDocument()
      expect(screen.getByText('Agendar Vacuna')).toBeInTheDocument()
    })
  })

  it('tracks click event with keepalive when CTA is clicked', async () => {
    render(<PromoBannersWidget placementLocation="dashboard_owner" />)

    await waitFor(() => {
      expect(screen.getByText('Ver Descuento')).toBeInTheDocument()
    })

    const cta = screen.getByText('Ver Descuento')
    fireEvent.click(cta)

    expect(global.fetch).toHaveBeenCalledWith(
      '/api/owner/promo-banners/track',
      expect.objectContaining({
        method: 'POST',
        keepalive: true,
        body: JSON.stringify({ bannerId: 'banner-test-1', action: 'click' }),
      })
    )
  })

  it('neutralizes malicious javascript: links in ctaUrl to prevent XSS', async () => {
    const xssBanner = [
      {
        id: 'banner-xss',
        title: 'Banner Peligroso',
        subtitle: 'Intento de XSS',
        tag: 'HACK',
        ctaText: 'Haz Clic Aquí',
        ctaUrl: 'javascript:alert(document.cookie)',
        isActive: true,
      },
    ]

    ;(global.fetch as any).mockImplementationOnce(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ banners: xssBanner }),
      })
    )

    render(<PromoBannersWidget placementLocation="dashboard_owner" />)

    await waitFor(() => {
      expect(screen.getByText('Banner Peligroso')).toBeInTheDocument()
    })

    const ctaLink = screen.getByRole('link', { name: /Haz Clic Aquí/i })
    expect(ctaLink.getAttribute('href')).toBe('/owner/dashboard')
    expect(ctaLink.getAttribute('href')).not.toContain('javascript:')
  })
})
