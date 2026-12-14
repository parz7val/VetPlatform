import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import EditProductForm from '@/components/admin/store/EditProductForm'

export const dynamic = 'force-dynamic'

export default async function EditProductPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const admin = createAdminClient()
  const [{ data: profile }, { data: product }] = await Promise.all([
    admin.from('profiles').select('full_name, role').eq('user_id', user?.id).single(),
    admin.from('products').select('*').eq('id', id).single(),
  ])

  if (!profile || profile.role !== 'superadmin') {
    redirect('/unauthorized')
  }

  if (!product) {
    notFound()
  }

  return <EditProductForm product={product} />
}
