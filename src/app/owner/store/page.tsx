import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import FarmatodoStoreClient from '@/components/owner/store/FarmatodoStoreClient'
import type { Product } from '@/types'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Tienda' }

export default async function OwnerStorePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()

  // Consulta unificada optimizada para productos y servicios con perfiles de especialistas
  const { data: itemsRaw } = await admin.from('products')
    .select('*, profiles:vet_id(full_name, avatar_url)')
    .eq('is_active', true)
    .neq('category', 'Salud')
    .order('created_at', { ascending: false })

  const allItems = (itemsRaw ?? []) as Product[]
  const services = allItems.filter(item => item.item_type === 'service')
  const products = allItems.filter(item => item.item_type !== 'service')

  return (
    <FarmatodoStoreClient
      initialProducts={products}
      initialServices={services}
    />
  )
}

