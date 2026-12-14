// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { VetDataProvider, useVetData } from '../VetDataContext'

vi.mock('@/lib/client/dedup-fetch', () => ({
  fetchDeduplicated: vi.fn((url: string) => {
    if (url === '/api/vet/pets') {
      return Promise.resolve({ pets: [{ id: 'pet-1', name: 'Rex' }], vet_profile_id: 'vet-999' })
    }
    if (url === '/api/vet/schedules') {
      return Promise.resolve({ schedules: [{ id: 'sch-1', day_of_week: 1 }] })
    }
    return Promise.resolve({})
  })
}))

describe('VetDataContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('throws helpful error if hook used outside provider', () => {
    expect(() => renderHook(() => useVetData())).toThrow(
      'useVetData debe ser usado dentro de un VetDataProvider'
    )
  })

  it('fetches pets and schedules on provider mount', async () => {
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <VetDataProvider>{children}</VetDataProvider>
    )

    const { result } = renderHook(() => useVetData(), { wrapper })

    await act(async () => {
      await new Promise((r) => setTimeout(r, 50))
    })

    expect(result.current.pets).toEqual([{ id: 'pet-1', name: 'Rex' }])
    expect(result.current.schedules).toEqual([{ id: 'sch-1', day_of_week: 1 }])
    expect(result.current.vetProfileId).toBe('vet-999')
  })
})
