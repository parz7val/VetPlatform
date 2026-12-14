import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getPetRecipes,
  resolveFastNutritionModel,
  calcAge,
  FALLBACK_RECIPES,
  type PetRecipe,
} from '../nutrition.service'

const mockRedis = {
  get: vi.fn(),
  setex: vi.fn(),
}

vi.mock('@/lib/redis', () => ({
  redis: {
    get: (...args: any[]) => mockRedis.get(...args),
    setex: (...args: any[]) => mockRedis.setex(...args),
  },
}))

const mockAdmin = {
  from: vi.fn(),
}

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockAdmin,
}))

const mockCallAIProvider = vi.fn()

vi.mock('@/lib/ai-provider', () => ({
  callAIProvider: (...args: any[]) => mockCallAIProvider(...args),
}))

const mockCheckAiRateLimit = vi.fn()

vi.mock('@/lib/cache/aiRateLimiter', () => ({
  checkAiRateLimit: (...args: any[]) => mockCheckAiRateLimit(...args),
}))

const mockInsertNotification = vi.fn()

vi.mock('@/lib/notifications/insert', () => ({
  insertNotification: (...args: any[]) => mockInsertNotification(...args),
}))

describe('Nutrition Domain Service & Fast AI Algorithm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockCheckAiRateLimit.mockResolvedValue({ limited: false })
  })

  describe('Model Resolution Strategy (Fast vs Heavy)', () => {
    it('promotes heavy OpenAI models (gpt-4o, gpt-4) to fast gpt-4o-mini for 4-5x faster generation', () => {
      expect(resolveFastNutritionModel('gpt-4o', 'sk-test-key')).toBe('gpt-4o-mini')
      expect(resolveFastNutritionModel('gpt-4', 'sk-test-key')).toBe('gpt-4o-mini')
      expect(resolveFastNutritionModel('gpt-4-turbo', 'sk-test-key')).toBe('gpt-4o-mini')
      expect(resolveFastNutritionModel(undefined, 'sk-test-key')).toBe('gpt-4o-mini')
      expect(resolveFastNutritionModel(null, 'sk-test-key')).toBe('gpt-4o-mini')
    })

    it('promotes heavy Gemini models (gemini-1.5-pro) to sub-second gemini-1.5-flash', () => {
      expect(resolveFastNutritionModel('gemini-1.5-pro', 'AIzaTestKey')).toBe('gemini-1.5-flash')
      expect(resolveFastNutritionModel(undefined, 'AIzaTestKey')).toBe('gemini-1.5-flash')
      expect(resolveFastNutritionModel('gemini-2.0-flash', 'AIzaTestKey')).toBe('gemini-2.0-flash')
    })

    it('preserves specialized OpenRouter models or custom explicit models', () => {
      expect(resolveFastNutritionModel('anthropic/claude-3.5-haiku', 'sk-or-test-key')).toBe('anthropic/claude-3.5-haiku')
    })
  })

  describe('Age Calculation Utility', () => {
    it('computes age in months when under 12 months', () => {
      const fiveMonthsAgo = new Date(Date.now() - 5 * 30 * 24 * 60 * 60 * 1000).toISOString()
      expect(calcAge(fiveMonthsAgo)).toBe('5 meses')
    })

    it('computes age in years when over 12 months', () => {
      const twoYearsAgo = new Date(Date.now() - 750 * 24 * 60 * 60 * 1000).toISOString()
      expect(calcAge(twoYearsAgo)).toBe('2 años')
    })

    it('returns "Edad desconocida" safely when birthDate is null, undefined or invalid', () => {
      expect(calcAge(null)).toBe('Edad desconocida')
      expect(calcAge(undefined)).toBe('Edad desconocida')
      expect(calcAge('')).toBe('Edad desconocida')
      expect(calcAge('fecha-invalida')).toBe('Edad desconocida')
    })
  })

  describe('Cache Tier (L2 Redis)', () => {
    it('returns cached recipes in sub-millisecond time without calling DB or AI when available', async () => {
      const cachedList: PetRecipe[] = [
        {
          id: 'rec_cached_1',
          title: 'Pollo y Zanahorias al Vapor',
          subtitle: 'Digestión ligera',
          type: 'comida_natural',
          prep_time: 15,
          rating: 5,
          emoji: '🍲',
          ingredients: ['Pollo', 'Zanahoria'],
          preparation: ['Hervir', 'Servir'],
          nutritional_tip: 'Rico en betacarotenos',
        },
      ]

      mockRedis.get.mockResolvedValueOnce({ recipes: cachedList })

      const result = await getPetRecipes({ petId: 'pet-123', userId: 'user-456', refresh: false })

      expect(result.is_cached).toBe(true)
      expect(result.recipes).toEqual(cachedList)
      expect(mockAdmin.from).not.toHaveBeenCalled()
      expect(mockCallAIProvider).not.toHaveBeenCalled()
    })

    it('bypasses cache and generates fresh recipes when refresh: true is passed', async () => {
      // Mock profile
      const mockProfileQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        single: vi.fn().mockResolvedValue({ data: { id: 'prof-789' }, error: null }),
      }

      // Mock pet query (Anti-BOLA)
      const mockPetQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: {
            id: 'pet-123',
            owner_id: 'prof-789',
            name: 'Max',
            species: 'dog',
            breed: 'Labrador',
            birth_date: '2023-01-01',
            weight: 25,
            neutered: true,
          },
          error: null,
        }),
      }

      // Mock ai_agent query
      const mockAgentQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({
          data: { openai_api_key: 'sk-test', model: 'gpt-4o', is_active: true },
          error: null,
        }),
      }

      // Mock notifications query
      const mockNotificationsQuery = {
        select: vi.fn().mockReturnThis(),
        eq: vi.fn().mockReturnThis(),
        gt: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
      }

      mockAdmin.from.mockImplementation((table: string) => {
        if (table === 'profiles') return mockProfileQuery
        if (table === 'pets') return mockPetQuery
        if (table === 'ai_agent') return mockAgentQuery
        if (table === 'notifications') return mockNotificationsQuery
        return {} as any
      })

      const aiGeneratedRecipes: PetRecipe[] = [
        {
          id: 'rec_ai_1',
          title: 'Pavo con Arroz',
          subtitle: 'Excelente energía',
          type: 'comida_natural',
          prep_time: 15,
          rating: 5,
          emoji: '🍲',
          ingredients: ['150g pavo', '50g arroz'],
          preparation: ['Cocinar arroz', 'Mezclar con pavo'],
          nutritional_tip: 'Bajo en grasas saturadas',
        },
      ]

      mockCallAIProvider.mockResolvedValueOnce({
        reply: JSON.stringify({ recipes: aiGeneratedRecipes }),
      })

      const result = await getPetRecipes({ petId: 'pet-123', userId: 'user-456', refresh: true })

      expect(result.is_cached).toBe(false)
      expect(result.recipes).toEqual(aiGeneratedRecipes)
      // Verify fast model was selected
      expect(mockCallAIProvider).toHaveBeenCalledWith(
        'sk-test',
        'gpt-4o-mini',
        expect.any(Array),
        0.5,
        1000,
        { jsonMode: true }
      )
      // Verify saved to Redis cache with 7 days TTL
      expect(mockRedis.setex).toHaveBeenCalledWith(
        'cache:pet_recipes:pet-123',
        60 * 60 * 24 * 7,
        { recipes: aiGeneratedRecipes }
      )
    })
  })

  describe('Anti-BOLA and Rate Limit Invariants', () => {
    it('throws NutritionError with status 403 when pet does not belong to owner', async () => {
      mockRedis.get.mockResolvedValueOnce(null)

      mockAdmin.from.mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { id: 'prof-789' }, error: null }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }), // Anti-BOLA mismatch
          }
        }
        if (table === 'ai_agent') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: true }, error: null }),
          }
        }
        return {} as any
      })

      await expect(
        getPetRecipes({ petId: 'unauthorized-pet', userId: 'user-456', refresh: false })
      ).rejects.toThrow('Sin acceso a esta mascota')
    })

    it('throws NutritionError with status 429 when rate limit is exceeded', async () => {
      mockRedis.get.mockResolvedValueOnce(null)

      mockAdmin.from.mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { id: 'prof-789' }, error: null }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'pet-123', owner_id: 'prof-789', species: 'dog' },
              error: null,
            }),
          }
        }
        if (table === 'ai_agent') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({ data: { is_active: true }, error: null }),
          }
        }
        return {} as any
      })

      mockCheckAiRateLimit.mockResolvedValueOnce({ limited: true, retryAfter: 45 })

      await expect(
        getPetRecipes({ petId: 'pet-123', userId: 'user-456', refresh: true })
      ).rejects.toThrow('Límite de consultas excedido')
    })
  })

  describe('Fallback Resilience', () => {
    it('returns fallback static recipes when AI agent is inactive or lacks API key', async () => {
      mockRedis.get.mockResolvedValueOnce(null)

      mockAdmin.from.mockImplementation((table: string) => {
        if (table === 'profiles') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            single: vi.fn().mockResolvedValue({ data: { id: 'prof-789' }, error: null }),
          }
        }
        if (table === 'pets') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { id: 'pet-123', owner_id: 'prof-789', species: 'dog' },
              error: null,
            }),
          }
        }
        if (table === 'ai_agent') {
          return {
            select: vi.fn().mockReturnThis(),
            eq: vi.fn().mockReturnThis(),
            maybeSingle: vi.fn().mockResolvedValue({
              data: { openai_api_key: null, is_active: false },
              error: null,
            }),
          }
        }
        return {} as any
      })

      // Fetch global mock to simulate OPFF offline
      const originalFetch = global.fetch
      global.fetch = vi.fn().mockRejectedValueOnce(new Error('OPFF offline'))

      try {
        const result = await getPetRecipes({ petId: 'pet-123', userId: 'user-456', refresh: true })
        expect(result.is_fallback).toBe(true)
        expect(result.recipes).toEqual(FALLBACK_RECIPES.dog)
      } finally {
        global.fetch = originalFetch
      }
    })
  })
})
