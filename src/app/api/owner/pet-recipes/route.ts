import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getPetRecipes, NutritionError, type PetRecipe } from '@/services/nutrition.service'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export type { PetRecipe }

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const petId = searchParams.get('pet_id')
  if (!petId) return NextResponse.json({ error: 'pet_id requerido' }, { status: 400 })

  const refresh = searchParams.get('refresh') === 'true' || searchParams.get('force') === 'true'

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 })

  try {
    const result = await getPetRecipes({
      petId,
      userId: user.id,
      refresh,
    })
    return NextResponse.json(result)
  } catch (err: any) {
    console.error('[pet-recipes] Error processing request:', err.message)
    const status = err instanceof NutritionError ? err.statusCode : 500
    return NextResponse.json(
      { error: err.message || 'Error al procesar las recetas' },
      { status }
    )
  }
}
