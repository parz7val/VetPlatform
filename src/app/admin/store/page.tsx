import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AdminLayout from '@/components/admin/AdminLayout'
import { ShoppingBag, Plus } from 'lucide-react'
import type { Product } from '@/types'
import AdminStoreClient from '@/components/admin/store/AdminStoreClient'

export const dynamic = 'force-dynamic'

export default async function AdminStorePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; species?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('full_name, role')
    .eq('user_id', user.id)
    .single()

  if (profile?.role !== 'superadmin') {
    redirect('/auth/login')
  }

  const { q = '', category = 'all', species = 'all' } = await searchParams

  // Fetch counts in parallel for Dashboard Stats
  const [{ count: totalCount }, { count: activeCount }, { count: inactiveCount }] = await Promise.all([
    admin.from('products').select('*', { count: 'exact', head: true }),
    admin.from('products').select('*', { count: 'exact', head: true }).eq('is_active', true),
    admin.from('products').select('*', { count: 'exact', head: true }).eq('is_active', false),
  ])

  let query = admin
    .from('products')
    .select('*')
    .order('created_at', { ascending: false })

  if (q) {
    query = query.ilike('name', `%${q}%`)
  }
  if (category !== 'all') {
    query = query.eq('category', category)
  }
  if (species !== 'all') {
    query = query.eq('species', species)
  }

  const { data: products } = await query

  // Obtain unique categories to dynamically populate filter options
  const { data: categoriesData } = await admin.from('products').select('category')
  const categoriesList = Array.from(new Set((categoriesData ?? []).map(c => c.category)))

  return (
    <AdminLayout userName={profile?.full_name ?? 'Admin'}>
      <div className="adm-pg max-w-6xl mx-auto space-y-6">
        
        {/* Header Section */}
        <div className="vp-page-hdr flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2.5 text-slate-900 tracking-tight">
              <ShoppingBag size={24} className="text-rose-600" />
              Tienda y Productos
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Gestión centralizada de productos y recomendaciones clínicas
            </p>
          </div>
          <Link 
            href="/admin/store/new" 
            className="btn-vp px-5 py-2.5 text-sm font-semibold rounded-xl shrink-0 cursor-pointer text-decoration-none flex items-center gap-2"
          >
            <Plus size={16} strokeWidth={2.5} />
            <span>Nuevo producto</span>
          </Link>
        </div>

        {/* Client Store Component */}
        <AdminStoreClient
          products={(products ?? []) as Product[]}
          categoriesList={categoriesList}
          q={q}
          category={category}
          species={species}
          stats={{
            total: totalCount ?? 0,
            active: activeCount ?? 0,
            inactive: inactiveCount ?? 0
          }}
        />

      </div>
    </AdminLayout>
  )
}
