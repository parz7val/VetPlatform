import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getVetBillingData } from '@/app/actions/billing'
import FacturacionClient from './FacturacionClient'

export const metadata = { title: 'Facturación' }
export const dynamic = 'force-dynamic'

export default async function FacturacionPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('id, role, full_name')
    .eq('user_id', user.id)
    .single()

  if (!profile) redirect('/auth/login')
  if (!['veterinarian'].includes(profile.role ?? '')) redirect('/unauthorized')

  const result = await getVetBillingData(profile.id)
  const billingData = result.success && result.data ? {
    invoices: result.data.invoices as any[],
  } : {
    invoices: [],
  }

  return <FacturacionClient data={billingData} />
}
