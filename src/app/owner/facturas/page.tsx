import { redirect } from 'next/navigation'
import { getUserAndProfile } from '@/lib/server-cache'
import { createAdminClient } from '@/lib/supabase/admin'
import OwnerBillingClient from './OwnerBillingClient'
import type { Invoice } from '@/types'

export const metadata = { title: 'Mis Facturas' }
export const dynamic = 'force-dynamic'

export default async function OwnerBillingPage() {
  const { user, profile } = await getUserAndProfile()
  if (!user || !profile) redirect('/auth/login')

  const admin = createAdminClient()

  // Consultar todas las facturas del propietario (filtrando por appointments.owner_id)
  const { data: invoicesData } = await admin
    .from('invoices')
    .select(`
      id,
      invoice_number,
      status,
      subtotal,
      tax_amount,
      total,
      created_at,
      appointments!inner (
        id,
        owner_id,
        pets (
          name,
          species,
          breed
        ),
        profiles!appointments_owner_id_fkey (
          full_name,
          email
        )
      ),
      profiles (
        full_name,
        email,
        phone
      ),
      invoice_items (
        id,
        service_name,
        unit_price,
        quantity,
        total_price,
        item_type
      )
    `)
    .eq('appointments.owner_id', profile.id)
    .order('invoice_number', { ascending: false })

  return (
    <OwnerBillingClient 
      initialInvoices={(invoicesData as unknown as Invoice[]) || []} 
      isTester={profile.is_tester ?? false}
    />
  )
}
