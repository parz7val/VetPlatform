import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import AdminLayout from '@/components/admin/AdminLayout'
import { Search, FlaskConical } from 'lucide-react'
import UserListClient from './UserListClient'
import type { DrawerUser } from './UserProfileDrawer'

export const metadata = { title: 'Usuarios · Admin VetPlatform' }

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; q?: string }>
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin.from('profiles')
    .select('role, full_name').eq('user_id', user.id).single()
  
  if (profile?.role !== 'superadmin') redirect('/auth/login')

  const { filter = 'all', q = '' } = await searchParams
  const cleanQ = q.replace(/[(),]/g, '').trim()

  let query = admin.from('profiles')
    .select('id, user_id, full_name, email, phone, avatar_url, role, is_tester, created_at')
    .in('role', ['veterinarian', 'pet_owner'])

  if (cleanQ) {
    query = query.or(`full_name.ilike.%${cleanQ}%,email.ilike.%${cleanQ}%`)
  }

  const { data: profiles } = await query.order('created_at', { ascending: false }).limit(100)
  const rows = (profiles ?? []).map(p => ({
    ...p,
    is_tester: p.is_tester ?? false
  })) as DrawerUser[]

  const vets = rows.filter(r => r.role === 'veterinarian')
  const owners = rows.filter(r => r.role === 'pet_owner')
  const testers = rows.filter(r => r.is_tester === true)

  let visible = rows
  if (filter === 'veterinarian') visible = vets
  if (filter === 'pet_owner') visible = owners
  if (filter === 'tester') visible = testers

  const filters = [
    { key: 'all',          label: 'Todos',           count: rows.length },
    { key: 'veterinarian', label: 'Veterinarios',    count: vets.length },
    { key: 'pet_owner',    label: 'Tutores',         count: owners.length },
    { key: 'tester',       label: 'Testers',         count: testers.length },
  ] as const

  return (
    <AdminLayout userName={profile?.full_name ?? 'Admin'}>
      <div className="adm-pg max-w-6xl mx-auto space-y-6">
        
        {/* Header */}
        <div className="vp-page-hdr flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Gestión de Usuarios</h1>
            <p className="text-sm text-slate-500 mt-1">
              {visible.length} usuarios mostrados {q ? `para "${q}"` : ''}
            </p>
          </div>
          <Link href="/admin/support" className="text-xs font-semibold text-rose-600 hover:text-rose-700 transition-colors">
            Solicitudes pendientes →
          </Link>
        </div>

        {/* Search bar & Filters */}
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm space-y-4">
          <form method="GET" className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                name="q"
                defaultValue={q}
                placeholder="Buscar usuarios por nombre o correo electrónico..."
                className="w-full rounded-xl border border-slate-200 pl-10 pr-4 py-2.5 text-sm text-slate-800 outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-500/10 transition-all"
              />
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
            {filter !== 'all' && <input type="hidden" name="filter" value={filter} />}
            <button 
              type="submit" 
              className="btn-vp px-5 py-2.5 text-sm font-semibold rounded-xl shrink-0 cursor-pointer"
            >
              Buscar
            </button>
          </form>

          {/* Filter Pills */}
          <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
            {filters.map(f => {
              const active = filter === f.key
              const href = `/admin/users${f.key === 'all' ? (q ? `?q=${encodeURIComponent(q)}` : '') : `?filter=${f.key}${q ? `&q=${encodeURIComponent(q)}` : ''}`}`
              return (
                <Link 
                  key={f.key} 
                  href={href}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all text-decoration-none flex items-center gap-1.5 ${
                    active 
                      ? 'border-rose-300 bg-rose-50 text-rose-700 shadow-sm'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {f.key === 'tester' && <FlaskConical size={13} className={active ? 'text-purple-600' : 'text-slate-400'} />}
                  <span>{f.label}</span>
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] ${active ? 'bg-rose-200/60 text-rose-800' : 'bg-slate-100 text-slate-500'}`}>
                    {f.count}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>

        {/* User list cards rendered without black lines */}
        <UserListClient users={visible} searchQuery={q} />

      </div>
    </AdminLayout>
  )
}
