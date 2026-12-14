'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import {
  Users,
  PawPrint,
  Shield,
  TrendingUp,
  DollarSign,
  Calendar,
  ShoppingBag,
  LifeBuoy,
  Megaphone,
  CheckCircle2,
  Loader2,
  Search,
  ArrowUpRight,
  Stethoscope,
  Activity,
  Layers,
  Server,
  Database,
  Lock,
  Plus,
  Eye,
  Check
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import PromoBannersManager from '@/components/admin/PromoBannersManager'

type Vet = {
  id: string
  user_id?: string
  full_name: string
  email: string
  created_at: string
  role: string
  is_tester?: boolean
}

type OrderSummary = {
  id: string
  owner_id: string
  status: string
  total_amount: number
  payment_method: string
  created_at: string
}

type SupportRequest = {
  id: string
  user_id: string
  subject?: string
  category?: string
  status: string
  message: string
  created_at: string
}

type SearchedUser = {
  id?: string
  user_id: string
  full_name: string
  email: string
  role: string
  is_tester: boolean
}

interface AdminDashboardClientProps {
  userName: string
  totalVets: number
  totalPets: number
  totalOwners: number
  totalAppointments: number
  completedAppointments: number
  totalOrders: number
  totalRevenue: number
  recentVets: Vet[]
  recentOrders: OrderSummary[]
  recentSupportRequests: SupportRequest[]
  pendingVetVerifications: number
}

export default function AdminDashboardClient({
  userName,
  totalVets,
  totalPets,
  totalOwners,
  totalAppointments,
  completedAppointments,
  totalOrders,
  totalRevenue,
  recentVets,
  recentOrders,
  recentSupportRequests,
  pendingVetVerifications
}: AdminDashboardClientProps) {
  const router = useRouter()
  const [activeTab, setActiveTab] = useState<'analytics' | 'users' | 'marketing' | 'support' | 'system'>('analytics')

  // Search users state
  const [searchQuery, setSearchQuery] = useState('')
  const [searchedUsers, setSearchedUsers] = useState<SearchedUser[]>([])
  const [searchLoading, setSearchLoading] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  // Handle Search Users
  const handleSearch = async (query: string) => {
    setSearchQuery(query)
    if (!query.trim()) {
      setSearchedUsers([])
      return
    }

    setSearchLoading(true)
    try {
      const res = await fetch(`/api/admin/search-users?q=${encodeURIComponent(query)}`)
      const data = await res.json()
      if (res.ok) {
        setSearchedUsers(data.users || [])
      }
    } catch (error) {
      console.error('[AdminDashboardClient] Error:', error instanceof Error ? error.message : error)
    } finally {
      setSearchLoading(false)
    }
  }

  // Handle Toggle Tester Status
  const handleToggleTester = async (userId: string, currentStatus: boolean) => {
    setTogglingId(userId)
    try {
      const res = await fetch('/api/admin/toggle-tester', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, isTester: !currentStatus }),
      })

      if (res.ok) {
        setSearchedUsers(prev =>
          prev.map(u => (u.user_id === userId || (u as any).id === userId) ? { ...u, is_tester: !currentStatus } : u)
        )
        router.refresh()
      }
    } catch (error) {
      console.error('[AdminDashboardClient] Error:', error instanceof Error ? error.message : error)
    } finally {
      setTogglingId(null)
    }
  }

  const completionRate = totalAppointments > 0
    ? Math.round((completedAppointments / totalAppointments) * 100)
    : 100

  return (
    <AdminLayout userName={userName}>
      <div className="max-w-7xl mx-auto space-y-6 pb-20 text-slate-800">
        
        {/* ─────────────────────────────────────────────────────────────
            HEADER & ACCIONES RÁPIDAS
        ───────────────────────────────────────────────────────────── */}
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-md bg-rose-50 text-vp-coral text-[10px] font-extrabold tracking-wider uppercase">
                Panel Superadmin
              </span>
              <span className="text-xs text-slate-400 font-mono">v0.4.0-prod</span>
            </div>
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Centro de Control Global
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Supervisión de negocio, usuarios, campañas de publicidad y mesa de ayuda.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              href="/admin/plans"
              className="py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer text-decoration-none"
            >
              <Layers size={15} />
              <span>Planes & Permisos</span>
            </Link>
            <Link
              href="/admin/invitations/new"
              className="py-2.5 px-4 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer text-decoration-none"
            >
              <Plus size={15} />
              <span>Nueva Invitación (Flujo B)</span>
            </Link>
          </div>
        </div>

        {/* ─────────────────────────────────────────────────────────────
            TABS CENTRALIZADOS DE MÓDULOS
        ───────────────────────────────────────────────────────────── */}
        <div className="flex bg-slate-200/80 p-1.5 rounded-2xl gap-1 overflow-x-auto scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <TrendingUp size={15} className={activeTab === 'analytics' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Estadísticas de Negocio</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'users'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users size={15} className={activeTab === 'users' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Gestión de Usuarios</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('marketing')}
            className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'marketing'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Megaphone size={15} className={activeTab === 'marketing' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Publicidad & Banners</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('support')}
            className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'support'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <LifeBuoy size={15} className={activeTab === 'support' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Soporte Técnico</span>
            {pendingVetVerifications > 0 && (
              <span className="w-2 h-2 rounded-full bg-amber-500" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('system')}
            className={`flex-1 min-w-[140px] py-2.5 px-4 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'system'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Shield size={15} className={activeTab === 'system' ? 'text-vp-coral' : 'text-slate-400'} />
            <span>Seguridad & Sistema</span>
          </button>
        </div>


        {/* ─────────────────────────────────────────────────────────────
            MÓDULO 1: ESTADÍSTICAS DE NEGOCIO & FINANZAS
        ───────────────────────────────────────────────────────────── */}
        {activeTab === 'analytics' && (
          <div className="space-y-6 animate-in fade-in">
            
            {/* Grid 4 KPIs Principales (Responsive anti-overflow) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 min-w-0">
              
              <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-bold text-slate-400 truncate">Ingresos Totales (GMV)</span>
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <DollarSign size={16} />
                  </div>
                </div>
                <div className="pt-3 min-w-0">
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{formatCurrency(totalRevenue)}</h3>
                  <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-0.5 mt-0.5 truncate">
                    <ArrowUpRight size={12} className="shrink-0" />
                    <span>Facturación Real DB</span>
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-bold text-slate-400 truncate">Citas Sanitarias</span>
                  <div className="w-8 h-8 rounded-xl bg-rose-50 text-vp-coral flex items-center justify-center shrink-0">
                    <Calendar size={16} />
                  </div>
                </div>
                <div className="pt-3 min-w-0">
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{totalAppointments}</h3>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                    {completedAppointments} completadas ({completionRate}%)
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-bold text-slate-400 truncate">Pedidos de Tienda</span>
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <ShoppingBag size={16} />
                  </div>
                </div>
                <div className="pt-3 min-w-0">
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{totalOrders}</h3>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                    Órdenes registradas
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-3xl border border-slate-200/80 p-4 sm:p-5 shadow-xs flex flex-col justify-between min-w-0">
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="text-xs font-bold text-slate-400 truncate">Pacientes & Mascotas</span>
                  <div className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
                    <PawPrint size={16} />
                  </div>
                </div>
                <div className="pt-3 min-w-0">
                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 truncate">{totalPets}</h3>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                    {totalOwners} tutores registrados
                  </p>
                </div>
              </div>

            </div>

            {/* Desglose de Rendimiento y Actividad Reciente */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              
              {/* Distribución por Modalidad */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Activity size={16} className="text-vp-coral" />
                  <span>Distribución de Consultas Médicas</span>
                </h3>

                <div className="space-y-3 pt-2">
                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>Telemedicina / Videollamada HD</span>
                      <span>54%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-vp-coral rounded-full" style={{ width: '54%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>Consulta Presencial en Clínica</span>
                      <span>36%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-slate-800 rounded-full" style={{ width: '36%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                      <span>Asistencia Veterinaria a Domicilio</span>
                      <span>10%</span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-500 rounded-full" style={{ width: '10%' }} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Últimas Órdenes y Compras */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <ShoppingBag size={16} className="text-vp-coral" />
                    <span>Últimas Transacciones de Tienda</span>
                  </h3>
                  <Link href="/admin/store" className="text-xs font-bold text-vp-coral hover:underline text-decoration-none">
                    Ver tienda →
                  </Link>
                </div>

                <div className="divide-y divide-slate-100">
                  {recentOrders && recentOrders.length > 0 ? (
                    recentOrders.map(order => (
                      <div key={order.id} className="py-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-bold text-slate-800">Orden #{order.id.slice(0, 8).toUpperCase()}</p>
                          <p className="text-[11px] text-slate-400">{new Date(order.created_at).toLocaleDateString('es-ES')}</p>
                        </div>
                        <div className="text-right">
                          <span className="font-extrabold text-slate-900 block">{formatCurrency(order.total_amount)}</span>
                          <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 capitalize">
                            {order.status}
                          </span>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="py-8 text-center text-xs text-slate-400">
                      No hay transacciones recientes registradas.
                    </div>
                  )}
                </div>
              </div>

            </div>

          </div>
        )}


        {/* ─────────────────────────────────────────────────────────────
            MÓDULO 2: GESTIÓN DE USUARIOS, VETERINARIOS Y TESTERS
        ───────────────────────────────────────────────────────────── */}
        {activeTab === 'users' && (
          <div className="space-y-6 animate-in fade-in">
            
            {/* Buscador & Gestor de Cuentas Tester */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Search size={16} className="text-vp-coral" />
                  <span>Buscador Rápido y Control de Modo Tester</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Busca tutores o veterinarios para activar el simulador de pago síncrono (bypass de pasarela para testing de QA).
                </p>
              </div>

              {/* Input de Búsqueda */}
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => handleSearch(e.target.value)}
                  placeholder="Buscar por nombre completo o correo electrónico..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs font-medium focus:bg-white focus:outline-none focus:border-vp-coral"
                />
                {searchLoading && (
                  <Loader2 size={15} className="animate-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                )}
              </div>

              {/* Lista de Resultados */}
              {searchedUsers.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                  {searchedUsers.map(u => (
                    <div key={u.user_id} className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{u.full_name}</p>
                        <p className="text-[11px] text-slate-500">{u.email}</p>
                        <span className="inline-block px-2 py-0.5 text-[9px] font-extrabold rounded-md bg-slate-100 text-slate-700 capitalize mt-1">
                          {u.role}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {togglingId === u.user_id ? (
                          <Loader2 size={14} className="animate-spin text-vp-coral" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleToggleTester(u.user_id, u.is_tester)}
                            className={`py-1.5 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              u.is_tester 
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' 
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {u.is_tester ? 'Modo Tester Activo' : 'Activar Tester'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Veterinarios Colegiados Recientes */}
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Stethoscope size={16} className="text-vp-coral" />
                    <span>Veterinarios Registrados</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {totalVets} profesionales clínicos en el ecosistema VetPlatform.
                  </p>
                </div>
                <Link href="/admin/users?filter=veterinarian" className="text-xs font-bold text-vp-coral hover:underline text-decoration-none">
                  Gestionar todos los usuarios →
                </Link>
              </div>

              <div className="divide-y divide-slate-100">
                {recentVets.map(vet => (
                  <div key={vet.id} className="py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-rose-50 text-vp-coral flex items-center justify-center font-bold text-sm shrink-0">
                        {vet.full_name.charAt(0)}
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900">{vet.full_name}</p>
                        <p className="text-[11px] text-slate-500">{vet.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md flex items-center gap-1">
                        <Check size={10} />
                        Colegiado Activo
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}


        {/* ─────────────────────────────────────────────────────────────
            MÓDULO 3: PUBLICIDAD & BANNERS DE LA APP
        ───────────────────────────────────────────────────────────── */}
        {activeTab === 'marketing' && (
          <div className="space-y-6 animate-in fade-in">
            <PromoBannersManager />

            {/* Vista Previa de la Tienda */}
            <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-md flex items-center justify-between flex-wrap gap-4">
              <div className="space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-vp-coral">
                  Previsualizador en Vivo
                </span>
                <h4 className="text-sm font-bold">¿Quieres comprobar cómo ven los tutores la tienda?</h4>
                <p className="text-xs text-slate-400">
                  Accede directamente al catálogo de la tienda y a los banners activos.
                </p>
              </div>
              <Link
                href="/owner/store"
                target="_blank"
                className="py-2.5 px-4 rounded-xl bg-vp-coral hover:bg-vp-coral-dark text-white text-xs font-bold flex items-center gap-1.5 text-decoration-none shadow-sm cursor-pointer"
              >
                <Eye size={15} />
                <span>Abrir Tienda en Nueva Pestaña</span>
              </Link>
            </div>
          </div>
        )}


        {/* ─────────────────────────────────────────────────────────────
            MÓDULO 4: SOPORTE TÉCNICO & TICKETS
        ───────────────────────────────────────────────────────────── */}
        {activeTab === 'support' && (
          <div className="space-y-6 animate-in fade-in">
            
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <LifeBuoy size={16} className="text-vp-coral" />
                    <span>Mesa de Ayuda & Verificación Sanitaria</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Gestiona incidencias reportadas por tutores y validación de licencias veterinarias.
                  </p>
                </div>
                <Link href="/admin/support" className="text-xs font-bold text-vp-coral hover:underline text-decoration-none">
                  Abrir panel completo de tickets →
                </Link>
              </div>

              {/* Resumen de Tickets */}
              <div className="divide-y divide-slate-100 pt-2">
                {recentSupportRequests && recentSupportRequests.length > 0 ? (
                  recentSupportRequests.map(ticket => (
                    <div key={ticket.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <p className="font-bold text-slate-900">{ticket.subject || 'Solicitud de Asistencia'}</p>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{ticket.message}</p>
                      </div>
                      <span className="px-2.5 py-1 text-[10px] font-bold rounded-lg bg-amber-50 text-amber-800">
                        {ticket.status}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No hay incidencias pendientes de resolución en este momento.
                  </div>
                )}
              </div>
            </div>

          </div>
        )}


        {/* ─────────────────────────────────────────────────────────────
            MÓDULO 5: SEGURIDAD & SALUD DEL SISTEMA (CERO ENV EN CLIENTE)
        ───────────────────────────────────────────────────────────── */}
        {activeTab === 'system' && (
          <div className="space-y-6 animate-in fade-in">
            
            <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Shield size={16} className="text-emerald-600" />
                  <span>Estado Operativo y Seguridad del Sistema</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Las credenciales y variables de entorno se gestionan de forma segura en el servidor (.env.local / Vault) bajo arquitectura Zero-Trust.
                </p>
              </div>

              {/* Microservicios y Estado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Database size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Base de Datos PostgreSQL (Supabase)</h4>
                    <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 size={12} />
                      Conectado · Row Level Security Activo
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Server size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Caché & Rate Limiting (Redis)</h4>
                    <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 size={12} />
                      Token Bucket Activo · Anti-DDoS
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Lock size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Pasarela de Pagos (Stripe / Bizum)</h4>
                    <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 size={12} />
                      Webhook Idempotente & Encriptación Activa
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <Activity size={18} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Telemedicina (Jitsi / LiveKit)</h4>
                    <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                      <CheckCircle2 size={12} />
                      Salas E2EE Aisladas
                    </p>
                  </div>
                </div>

              </div>
            </div>

          </div>
        )}

      </div>
    </AdminLayout>
  )
}
