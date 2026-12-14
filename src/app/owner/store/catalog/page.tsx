import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import CatalogClient from '@/components/shared/CatalogClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Catálogo' }

export default async function CatalogPage({ searchParams }: { searchParams: any }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const params = await searchParams
  const type = params?.type === 'service' ? 'service' : 'product'

  const { data: itemsRaw } = await admin.from('products')
    .select('*')
    .eq('item_type', type)
    .eq('is_active', true)
    .neq('category', 'Salud')
    
  const items = itemsRaw || []
  
  // Extraer categorías únicas (excluyendo Salud)
  const categories = Array.from(new Set(items.map(item => item.category))).filter(Boolean)

  return (
    <div style={{ background: 'var(--vp-bg)', minHeight: '100vh' }}>
      <CatalogClient items={items} categories={categories} type={type} portal="owner" />
    </div>
  )
}
