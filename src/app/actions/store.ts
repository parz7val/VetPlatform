'use server'

/**
 * Store — Thin Controller (Server Action)
 *
 * Patrón Controller-Service:
 *  - Esta capa SOLO llama al servicio de dominio y ejecuta revalidatePath.
 *  - Toda la lógica de negocio (Anti-BFF, validación, mutaciones) reside en
 *    src/services/owner/store.service.ts.
 */
import { revalidatePath } from 'next/cache'
import {
  checkVerifiedPurchase    as svcCheckVerifiedPurchase,
  submitProductReview      as svcSubmitProductReview,
  deleteProductReview      as svcDeleteProductReview,
  incrementProductViews    as svcIncrementProductViews,
  deleteProduct            as svcDeleteProduct,
  uploadProductImage       as svcUploadProductImage,
  createProduct            as svcCreateProduct,
  updateProduct            as svcUpdateProduct,
  getProductReviews        as svcGetProductReviews,
  getOwnerOrders           as svcGetOwnerOrders,
  type CreateProductInput,
  type UpdateProductInput,
  type SubmitReviewInput,
} from '@/services/owner/store.service'


export async function checkVerifiedPurchaseAction(productId: string) {
  return svcCheckVerifiedPurchase(productId)
}

export async function submitProductReviewAction(input: SubmitReviewInput) {
  const result = await svcSubmitProductReview(input)
  if (result.success) {
    revalidatePath(`/owner/store/${input.productId}`)
  }
  return result
}

export async function deleteProductReviewAction({ productId }: { productId: string }) {
  const result = await svcDeleteProductReview(productId)
  if (result.success) {
    revalidatePath(`/owner/store/${productId}`)
  }
  return result
}

export async function incrementProductViewsAction(productId: string) {
  return svcIncrementProductViews(productId)
}

export async function deleteProductAction(id: string) {
  const result = await svcDeleteProduct(id)
  if (result.success) {
    revalidatePath('/admin/store')
  }
  return result
}

export async function uploadProductImageAction(formData: FormData) {
  return svcUploadProductImage(formData)
}

export async function createProductAction(input: CreateProductInput) {
  const result = await svcCreateProduct(input)
  if (result.success) {
    revalidatePath('/admin/store')
    revalidatePath('/owner/store')
  }
  return result
}

export async function updateProductAction(id: string, input: UpdateProductInput) {
  const result = await svcUpdateProduct(id, input)
  if (result.success) {
    revalidatePath('/admin/store')
    revalidatePath(`/admin/store/${id}`)
    revalidatePath(`/owner/store/${id}`)
  }
  return result
}

export async function getProductReviewsAction(productId: string) {
  return svcGetProductReviews(productId)
}

export async function getOwnerOrdersAction() {
  return svcGetOwnerOrders()
}
