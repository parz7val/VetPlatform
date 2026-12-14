import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { GET } from '../route'
import * as nutritionService from '@/services/nutrition.service'

const mockGetUser = vi.fn()

vi.mock('@/lib/supabase/server', () => ({
  createClient: () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}))

vi.mock('@/services/nutrition.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/services/nutrition.service')>()
  return {
    ...actual,
    getPetRecipes: vi.fn(),
  }
})

describe('GET /api/owner/pet-recipes (BFF Route Handler)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockGetUser.mockResolvedValue({ data: { user: { id: 'usr-123' } }, error: null })
  })

  it('rejects requests without pet_id with 400', async () => {
    const req = new NextRequest('http://localhost:3000/api/owner/pet-recipes')
    const res = await GET(req)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.error).toBe('pet_id requerido')
  })

  it('rejects unauthenticated requests with 401', async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null })
    const req = new NextRequest('http://localhost:3000/api/owner/pet-recipes?pet_id=pet-123')
    const res = await GET(req)
    expect(res.status).toBe(401)
    const json = await res.json()
    expect(json.error).toBe('No autorizado')
  })

  it('calls getPetRecipes with refresh=false by default and returns 200', async () => {
    const mockRecipes = [{ id: '1', title: 'Receta', type: 'comida_natural' }] as any
    vi.mocked(nutritionService.getPetRecipes).mockResolvedValueOnce({
      recipes: mockRecipes,
      is_cached: true,
    })

    const req = new NextRequest('http://localhost:3000/api/owner/pet-recipes?pet_id=pet-123')
    const res = await GET(req)

    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.recipes).toEqual(mockRecipes)
    expect(json.is_cached).toBe(true)
    expect(nutritionService.getPetRecipes).toHaveBeenCalledWith({
      petId: 'pet-123',
      userId: 'usr-123',
      refresh: false,
    })
  })

  it('passes refresh=true when query param is set', async () => {
    vi.mocked(nutritionService.getPetRecipes).mockResolvedValueOnce({
      recipes: [],
      is_cached: false,
    })

    const req = new NextRequest('http://localhost:3000/api/owner/pet-recipes?pet_id=pet-123&refresh=true')
    const res = await GET(req)

    expect(res.status).toBe(200)
    expect(nutritionService.getPetRecipes).toHaveBeenCalledWith({
      petId: 'pet-123',
      userId: 'usr-123',
      refresh: true,
    })
  })

  it('returns proper error status code when NutritionError is thrown', async () => {
    vi.mocked(nutritionService.getPetRecipes).mockRejectedValueOnce(
      new nutritionService.NutritionError('Sin acceso a esta mascota', 403)
    )

    const req = new NextRequest('http://localhost:3000/api/owner/pet-recipes?pet_id=pet-123')
    const res = await GET(req)

    expect(res.status).toBe(403)
    const json = await res.json()
    expect(json.error).toBe('Sin acceso a esta mascota')
  })
})
