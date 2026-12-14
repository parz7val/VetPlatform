import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound, redirect } from 'next/navigation'
import type { Product, ProductReview } from '@/types'
import ProductDetailsPage from '@/components/shared/ProductDetailsPage'

export const dynamic = 'force-dynamic'

export default async function OwnerProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const [productRes, profileRes] = await Promise.all([
    admin.from('products').select('*, profiles:vet_id(full_name, avatar_url)').eq('id', id).single(),
    admin.from('profiles').select('id').eq('user_id', user.id).single()
  ])

  if (productRes.error || !productRes.data) {
    notFound()
  }

  if (profileRes.error || !profileRes.data) {
    redirect('/auth/login')
  }

  // Fetch reviews and related products in parallel
  const [reviewsData, relatedData] = await Promise.all([
    admin
      .from('product_reviews')
      .select('*, profiles(full_name, email)')
      .eq('product_id', id)
      .order('created_at', { ascending: false }),
    admin
      .from('products')
      .select('*, profiles:vet_id(full_name, avatar_url)')
      .eq('is_active', true)
      .neq('category', 'Salud')
      .neq('id', id)
      .limit(4)
  ])

  return (
    <ProductDetailsPage
      product={productRes.data as Product}
      initialReviews={(reviewsData.data ?? []) as ProductReview[]}
      relatedProducts={(relatedData.data ?? []) as Product[]}
      currentUserProfileId={profileRes.data.id}
      portal="owner"
    />
  )
}
