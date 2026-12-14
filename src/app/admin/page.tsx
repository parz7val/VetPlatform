import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminDashboardClient from './AdminDashboardClient'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Panel Central · Superadmin VetPlatform' }

export default async function AdminDashboard() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles').select('full_name, role').eq('user_id', user.id).single()
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  const [
    { count: totalVets },
    { count: totalPets },
    { count: totalOwners },
    { count: totalAppointments },
    { count: completedAppointments },
    { count: totalOrders },
    { data: recentVets },
    { data: recentOrders },
    { data: supportRequests },
    { count: pendingVetsCount },
  ] = await Promise.all([
    admin.from('profiles').select('*', { count: 'exact', head: true }).in('role', ['veterinarian']),
    admin.from('pets').select('*', { count: 'exact', head: true }),
    admin.from('profiles').select('*', { count: 'exact', head: true }).eq('role', 'pet_owner'),
    admin.from('appointments').select('*', { count: 'exact', head: true }),
    admin.from('appointments').select('*', { count: 'exact', head: true }).eq('status', 'completed'),
    admin.from('orders').select('*', { count: 'exact', head: true }),
    admin.from('profiles').select('id, user_id, full_name, email, created_at, role, is_tester').in('role', ['veterinarian']).order('created_at', { ascending: false }).limit(10),
    admin.from('orders').select('id, owner_id, status, total_amount, payment_method, created_at').order('created_at', { ascending: false }).limit(5),
    admin.from('support_requests').select('*').order('created_at', { ascending: false }).limit(5),
    admin.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'veterinarian').eq('review_status', 'pending_review'),
  ])

  // Calcular métricas reales de facturación e ingresos (GMV) sin duplicar ni incluir órdenes impagadas
  const [
    { data: paidInvoicesData },
    { data: paidOrdersData },
  ] = await Promise.all([
    admin.from('invoices').select('total').eq('status', 'paid'),
    admin.from('orders').select('total_amount').in('status', ['completed', 'paid', 'shipped']),
  ])

  const consultationRevenue = (paidInvoicesData ?? []).reduce((acc: number, inv: any) => acc + (Number(inv.total) || 0), 0)
  const storeRevenue = (paidOrdersData ?? []).reduce((acc: number, ord: any) => acc + (Number(ord.total_amount) || 0), 0)

  const totalRevenue = consultationRevenue + storeRevenue

  return (
    <AdminDashboardClient
      userName={profile?.full_name ?? 'Super Admin'}
      totalVets={totalVets ?? 0}
      totalPets={totalPets ?? 0}
      totalOwners={totalOwners ?? 0}
      totalAppointments={totalAppointments ?? 0}
      completedAppointments={completedAppointments ?? 0}
      totalOrders={totalOrders ?? 0}
      totalRevenue={totalRevenue}
      recentVets={(recentVets as any[]) ?? []}
      recentOrders={(recentOrders as any[]) ?? []}
      recentSupportRequests={(supportRequests as any[]) ?? []}
      pendingVetVerifications={pendingVetsCount ?? 0}
    />
  )
}

