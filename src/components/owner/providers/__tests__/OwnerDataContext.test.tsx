// @vitest-environment jsdom
import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { OwnerDataProvider, useOwnerPets, useOwnerData } from '../OwnerDataContext'

describe('OwnerDataContext Provider & Hooks', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('throws error when hook is used outside Provider', () => {
    expect(() => {
      renderHook(() => useOwnerData())
    }).toThrow('useOwnerData debe ser usado dentro de un OwnerDataProvider')
  })

  it('provides initialPets immediately without fetch', () => {
    const initialPets = [
      { id: 'pet_1', name: 'Firulais', species: 'dog', owner_id: 'owner_1' } as any,
    ]

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <OwnerDataProvider initialPets={initialPets}>{children}</OwnerDataProvider>
    )

    const { result } = renderHook(() => useOwnerPets(), { wrapper })
    expect(result.current.pets).toHaveLength(1)
    expect(result.current.pets[0].name).toBe('Firulais')
    expect(result.current.loading).toBe(false)
  })

  it('fetches pets on mount if initialPets is empty', async () => {
    const mockPets = [{ id: 'pet_2', name: 'Michi', species: 'cat', owner_id: 'owner_1' }]
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ pets: mockPets }),
    })

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <OwnerDataProvider>{children}</OwnerDataProvider>
    )

    const { result } = renderHook(() => useOwnerPets(), { wrapper })
    expect(result.current.loading).toBe(true)

    await act(async () => {
      await new Promise(r => setTimeout(r, 10))
    })

    expect(result.current.pets).toHaveLength(1)
    expect(result.current.pets[0].name).toBe('Michi')
    expect(result.current.loading).toBe(false)
  })
})
