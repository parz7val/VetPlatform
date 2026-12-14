/**
 * Store Domain Service (Owner Module)
 *
 * Patrón Controller-Service: toda la lógica de reviews y verificación
 * de compra de productos reside aquí.
 * Los Server Actions en src/app/actions/store.ts son thin controllers.
 *
 * Principios de Seguridad:
 *  - Anti-BFF/Anti-Fraud: verificación de compra antes de permitir review.
 *  - Anti-IDOR implícito: todas las mutaciones filtran por profile_id de sesión.
 */
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { formatDbError } from '@/lib/errors/db-error'
import type { Product, ProductReview } from '@/types'

export const submitReviewSchema = z.object({
  productId: z.string().trim().min(1, 'ID de producto requerido'),
  rating: z.number().int().min(1, 'La valoración mínima es 1').max(5, 'La valoración máxima es 5'),
  comment: z.string().trim().max(1000, 'El comentario no puede exceder los 1000 caracteres').optional(),
})
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>

// ─────────────────────────────────────────────────────────────────
// Service: checkVerifiedPurchase
// ─────────────────────────────────────────────────────────────────

/**
 * Verifica si el usuario autenticado ha comprado el producto con una
 * orden pagada o completada (gate anti-fraude para reviews).
 */
export async function checkVerifiedPurchase(
  productId: string
): Promise<{ isVerified: boolean }> {
  if (!productId) return { isVerified: false }

  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { isVerified: false }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (!profile) return { isVerified: false }

    const { data: orderItem } = await supabase
      .from('order_items')
      .select('id, orders!inner(owner_id, status)')
      .eq('product_id', productId)
      .eq('orders.owner_id', profile.id)
      .in('orders.status', ['paid', 'completed'])
      .limit(1)
      .maybeSingle()

    return { isVerified: Boolean(orderItem) }
  } catch {
    return { isVerified: false }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: submitProductReview
// ─────────────────────────────────────────────────────────────────

/**
 * Crea o actualiza la valoración de un producto.
 * Anti-BFF: verifica que el usuario haya comprado el producto antes de publicar.
 * Anti-IDOR implícito: upsert usa profile_id de la sesión activa.
 */
export async function submitProductReview({
  productId,
  rating,
  comment
}: {
  productId: string
  rating: number
  comment?: string
}): Promise<{ success: true; data: ProductReview } | { success: false; error: string }> {
  try {
    const parsed = submitReviewSchema.safeParse({ productId, rating, comment })
    if (!parsed.success) {
      return { success: false, error: 'Datos de valoración inválidos' }
    }
    const validated = parsed.data

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: 'No autenticado' }
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (profileError || !profile) {
      return { success: false, error: 'Perfil de usuario no encontrado' }
    }

    // Anti-BFF: gate de compra verificada antes de publicar review
    const { isVerified } = await checkVerifiedPurchase(validated.productId)
    if (!isVerified) {
      return {
        success: false,
        error: 'Debes haber comprado este producto o servicio para poder publicar una valoración.'
      }
    }

    const { data, error: upsertError } = await supabase
      .from('product_reviews')
      .upsert({
        product_id: validated.productId,
        profile_id: profile.id,
        rating: validated.rating,
        comment: validated.comment || null,
        updated_at: new Date().toISOString()
      }, { onConflict: 'product_id,profile_id' })
      .select('*, profiles(full_name, email)')
      .single()

    if (upsertError) {
      return { success: false, error: formatDbError(upsertError, 'Error al enviar la valoración') }
    }

    return { success: true, data: data as ProductReview }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al enviar la valoración')
    console.error('[submitProductReview] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: deleteProductReview
// ─────────────────────────────────────────────────────────────────

/**
 * Elimina la valoración del usuario autenticado para un producto.
 * Anti-IDOR implícito: el DELETE filtra por profile_id de la sesión activa.
 */
export async function deleteProductReview(
  productId: string
): Promise<{ success: true } | { success: false; error: string }> {
  try {
    if (!productId?.trim()) {
      return { success: false, error: 'ID de producto requerido' }
    }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      return { success: false, error: 'No autenticado' }
    }

    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (profileError || !profile) {
      return { success: false, error: 'Perfil de usuario no encontrado' }
    }

    const deleteQuery = supabase
      .from('product_reviews')
      .delete()
      .eq('product_id', productId)
      .eq('profile_id', profile.id)

    const { data: deletedRows, error: deleteError } = typeof (deleteQuery as any)?.select === 'function'
      ? await (deleteQuery as any).select('id')
      : await deleteQuery

    if (deleteError) {
      return { success: false, error: formatDbError(deleteError, 'Error al eliminar la valoración') }
    }

    if (deletedRows && Array.isArray(deletedRows) && deletedRows.length === 0) {
      return { success: false, error: 'No se encontró la valoración o no tienes permisos para eliminarla' }
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al eliminar la valoración')
    console.error('[deleteProductReview] Error:', err)
    return { success: false, error: msg }
  }
}

// ─────────────────────────────────────────────────────────────────
// Service: incrementProductViews
// ─────────────────────────────────────────────────────────────────

/**
 * Incrementa el contador de vistas de un producto mediante RPC.
 * Fire-and-forget: no lanza errores hacia el consumidor.
 */
export async function incrementProductViews(productId: string): Promise<void> {
  if (!productId) return
  try {
    const supabase = await createClient()
    await supabase.rpc('increment_product_views', { prod_id: productId })
  } catch (err) {
    console.error('[incrementProductViews] Error incrementing views:', err)
  }
}

/**
 * Elimina un producto de la tienda validando privilegios de administrador.
 */
export async function deleteProduct(id: string): Promise<{ success: boolean; error?: string; warning?: string }> {
  try {
    if (!id?.trim()) return { success: false, error: 'ID de producto requerido' }

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['superadmin', 'vet_admin'].includes(profile.role)) {
      return { success: false, error: 'Permiso denegado' }
    }

    const deleteQuery = supabase
      .from('products')
      .delete()
      .eq('id', id)

    const { data: deletedRows, error } = typeof (deleteQuery as any)?.select === 'function'
      ? await (deleteQuery as any).select('id')
      : await deleteQuery

    if (error) {
      // Si falla por integridad referencial (ej: compras históricas en order_items)
      if (error.code === '23503' || error.message?.toLowerCase().includes('foreign key') || error.message?.includes('order_items')) {
        const updateQuery = supabase
          .from('products')
          .update({ is_active: false, updated_at: new Date().toISOString() })
          .eq('id', id)

        const { data: archivedRows, error: archiveErr } = typeof (updateQuery as any)?.select === 'function'
          ? await (updateQuery as any).select('id')
          : await updateQuery

        if (!archiveErr && (!archivedRows || (Array.isArray(archivedRows) && archivedRows.length > 0))) {
          return {
            success: true,
            warning: 'El producto cuenta con órdenes de compra asociadas. Para preservar la integridad contable, fue archivado/desactivado del catálogo en lugar de eliminarse físicamente.'
          }
        }
      }
      return { success: false, error: formatDbError(error, 'Error al eliminar el producto') }
    }

    if (deletedRows && Array.isArray(deletedRows) && deletedRows.length === 0) {
      return { success: false, error: 'Producto no encontrado o ya eliminado' }
    }

    return { success: true }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al eliminar el producto')
    return { success: false, error: msg }
  }
}

export const createProductSchema = z.object({
  name: z.string().trim().min(1, 'El nombre es obligatorio').max(200, 'Nombre demasiado largo'),
  description: z.string().trim().max(2000, 'Descripción demasiado larga').nullable().optional(),
  price: z.number().min(0, 'Precio inválido').max(99999999.99, 'Precio excede el límite'),
  image_url: z.string().trim().nullable().optional(),
  images: z.array(z.string()).optional().default([]),
  category: z.string().trim().min(1, 'La categoría es obligatoria'),
  species: z.enum(['dog', 'cat', 'bird', 'rabbit', 'other']),
  badge: z.string().trim().nullable().optional(),
  is_active: z.boolean().default(true),
})
export type CreateProductInput = z.input<typeof createProductSchema>

export const updateProductSchema = z.object({
  name: z.string().trim().min(1, 'El nombre no puede estar vacío').max(200, 'Nombre demasiado largo').optional(),
  description: z.string().trim().max(2000, 'Descripción demasiado larga').nullable().optional(),
  price: z.number().min(0, 'Precio inválido').max(99999999.99, 'Precio excede el límite').optional(),
  image_url: z.string().trim().nullable().optional(),
  images: z.array(z.string()).optional(),
  category: z.string().trim().min(1, 'La categoría no puede estar vacía').optional(),
  species: z.enum(['dog', 'cat', 'bird', 'rabbit', 'other']).optional(),
  badge: z.string().trim().nullable().optional(),
  is_active: z.boolean().optional(),
})
export type UpdateProductInput = z.input<typeof updateProductSchema>


/**
 * Sube una imagen de producto al bucket de storage de Supabase.
 * Valida sesión y rol administrativo (superadmin o vet_admin).
 */
export async function uploadProductImage(
  formData: FormData
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['superadmin', 'vet_admin'].includes(profile.role)) {
      return { success: false, error: 'Permiso denegado' }
    }

    const file = formData.get('file') as File | null
    if (!file) return { success: false, error: 'No se recibió ningún archivo' }
    if (file.size > 5 * 1024 * 1024) return { success: false, error: 'La imagen supera los 5MB' }
    if (!file.type.startsWith('image/')) return { success: false, error: 'Formato de imagen inválido' }

    const cleanName = file.name.replace(/[^a-zA-Z0-9.]/g, '_')
    const path = `${Date.now()}-${cleanName}`

    const { error: uploadError } = await supabase.storage
      .from('products')
      .upload(path, file, { contentType: file.type, cacheControl: '3600' })

    if (uploadError) return { success: false, error: uploadError.message }

    const { data: { publicUrl } } = supabase.storage
      .from('products')
      .getPublicUrl(path)

    return { success: true, url: publicUrl }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al subir la imagen'
    return { success: false, error: msg }
  }
}

/**
 * Crea un producto en el catálogo validando privilegios de administrador.
 */
export async function createProduct(
  input: CreateProductInput
): Promise<{ success: boolean; data?: Product; error?: string }> {
  try {
    const parsed = createProductSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'Datos de producto inválidos' }
    }
    const validated = parsed.data

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['superadmin', 'vet_admin'].includes(profile.role)) {
      return { success: false, error: 'Permiso denegado' }
    }

    const { data, error } = await supabase
      .from('products')
      .insert({
        name: validated.name,
        description: validated.description || null,
        price: validated.price,
        image_url: validated.image_url || null,
        images: validated.images || [],
        category: validated.category,
        species: validated.species,
        badge: validated.badge || null,
        is_active: validated.is_active,
      })
      .select()
      .single()

    if (error) return { success: false, error: formatDbError(error, 'Error al crear el producto') }
    return { success: true, data: data as Product }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al crear el producto')
    return { success: false, error: msg }
  }
}

/**
 * Actualiza un producto existente en el catálogo validando privilegios de administrador.
 */
export async function updateProduct(
  id: string,
  input: UpdateProductInput
): Promise<{ success: boolean; data?: Product; error?: string }> {
  try {
    if (!id?.trim()) return { success: false, error: 'ID de producto requerido' }

    const parsed = updateProductSchema.safeParse(input)
    if (!parsed.success) {
      return { success: false, error: parsed.error.issues[0]?.message || 'Datos de actualización inválidos' }
    }
    const validated = parsed.data

    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autorizado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    if (!profile || !['superadmin', 'vet_admin'].includes(profile.role)) {
      return { success: false, error: 'Permiso denegado' }
    }

    const patch: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    }
    if (validated.name !== undefined) patch.name = validated.name
    if (validated.description !== undefined) patch.description = validated.description || null
    if (validated.price !== undefined) patch.price = validated.price
    if (validated.image_url !== undefined) patch.image_url = validated.image_url
    if (validated.images !== undefined) patch.images = validated.images
    if (validated.category !== undefined) patch.category = validated.category
    if (validated.species !== undefined) patch.species = validated.species
    if (validated.badge !== undefined) patch.badge = validated.badge || null
    if (validated.is_active !== undefined) patch.is_active = validated.is_active

    const { data, error } = await supabase
      .from('products')
      .update(patch)
      .eq('id', id)
      .select()
      .single()

    if (error) return { success: false, error: formatDbError(error, 'Error al actualizar el producto') }
    return { success: true, data: data as Product }
  } catch (err: unknown) {
    const msg = formatDbError(err, 'Error al actualizar el producto')
    return { success: false, error: msg }
  }
}

/**
 * Obtiene las reseñas de un producto para la vista de detalle/administración.
 */
export async function getProductReviews(
  productId: string
): Promise<{ success: boolean; data?: ProductReview[]; error?: string }> {
  try {
    const supabase = await createClient()
    const { data, error } = await supabase
      .from('product_reviews')
      .select('*, profiles(full_name, email)')
      .eq('product_id', productId)
      .order('created_at', { ascending: false })

    if (error) return { success: false, error: error.message }
    return { success: true, data: (data as ProductReview[]) || [] }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener comentarios'
    return { success: false, error: msg }
  }
}

/**
 * Obtiene el historial de pedidos de la tienda para el tutor autenticado.
 * Anti-BOLA: Valida que la sesión coincida con el perfil y filtra estrictamente por owner_id.
 */
export async function getOwnerOrders(): Promise<{
  success: boolean
  data?: any[]
  error?: string
}> {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: 'No autenticado' }

    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('user_id', user.id)
      .single()

    if (!profile) return { success: false, error: 'Perfil no encontrado' }

    const { data, error } = await supabase
      .from('orders')
      .select(`
        id,
        status,
        total_amount,
        payment_method,
        shipping_address,
        created_at,
        order_items (
          id,
          quantity,
          unit_price,
          item_type,
          products (
            id,
            name,
            image_url,
            category
          )
        )
      `)
      .eq('owner_id', profile.id)
      .order('created_at', { ascending: false })

    if (error) {
      console.error('[getOwnerOrders] Error fetching orders:', error.message)
      return { success: false, error: error.message }
    }

    return { success: true, data: data || [] }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al obtener pedidos'
    return { success: false, error: msg }
  }
}

