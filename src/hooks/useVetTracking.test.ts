// @vitest-environment jsdom
import { renderHook, act } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { useVetTracking } from './useVetTracking'

// Mock Supabase client
vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    removeChannel: vi.fn(),
  }),
  getCleanChannel: () => ({
    subscribe: vi.fn(),
    send: vi.fn(),
  }),
}))

describe('useVetTracking cleanup logic', () => {
  let watchIdCounter = 0
  let watchPositionSpy: ReturnType<typeof vi.fn>
  let clearWatchSpy: ReturnType<typeof vi.fn>
  let fetchSpy: ReturnType<typeof vi.fn>

  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()

    watchIdCounter = 100
    watchPositionSpy = vi.fn().mockImplementation(() => ++watchIdCounter)
    clearWatchSpy = vi.fn()

    Object.defineProperty(global.navigator, 'geolocation', {
      value: {
        watchPosition: watchPositionSpy,
        clearWatch: clearWatchSpy,
        getCurrentPosition: vi.fn(),
      },
      writable: true,
      configurable: true,
    })

    fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true }),
    })
    global.fetch = fetchSpy as unknown as typeof fetch
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('starts tracking when isActive is true', () => {
    const { result } = renderHook(() => useVetTracking())

    act(() => {
      result.current.setIsActive(true)
    })

    expect(result.current.isActive).toBe(true)
    expect(result.current.isTracking).toBe(true)
    expect(watchPositionSpy).toHaveBeenCalledTimes(1)
  })

  it('cleans up geolocation watch when tracking is stopped prior to location fix', () => {
    const { result } = renderHook(() => useVetTracking())

    act(() => {
      result.current.setIsActive(true)
    })

    const activeWatchId = watchPositionSpy.mock.results[0].value

    // Stop tracking BEFORE any position fix callback was triggered
    act(() => {
      result.current.setIsActive(false)
    })

    expect(result.current.isActive).toBe(false)
    expect(result.current.isTracking).toBe(false)
    expect(clearWatchSpy).toHaveBeenCalledWith(activeWatchId)

    // Verify no deactivation ping was sent because no initial location fix was ever recorded
    expect(fetchSpy).not.toHaveBeenCalledWith(
      '/api/vet/live-location',
      expect.objectContaining({
        body: expect.stringContaining('"is_active":false'),
      })
    )
  })

  it('handles rapid toggle on and off without throwing or leaking watch IDs', () => {
    const { result } = renderHook(() => useVetTracking())

    act(() => {
      result.current.setIsActive(true)
    })
    const id1 = watchPositionSpy.mock.results[0].value

    act(() => {
      result.current.setIsActive(false)
    })

    act(() => {
      result.current.setIsActive(true)
    })
    const id2 = watchPositionSpy.mock.results[1].value

    act(() => {
      result.current.setIsActive(false)
    })

    expect(clearWatchSpy).toHaveBeenCalledWith(id1)
    expect(clearWatchSpy).toHaveBeenCalledWith(id2)
    expect(result.current.isTracking).toBe(false)
  })

  it('cleans up watchPosition when component unmounts prior to location fix', () => {
    const { result, unmount } = renderHook(() => useVetTracking())

    act(() => {
      result.current.setIsActive(true)
    })

    const activeWatchId = watchPositionSpy.mock.results[0].value

    unmount()

    expect(clearWatchSpy).toHaveBeenCalledWith(activeWatchId)
    expect(fetchSpy).not.toHaveBeenCalledWith(
      '/api/vet/live-location',
      expect.objectContaining({
        body: expect.stringContaining('"is_active":false'),
      })
    )
  })
})
