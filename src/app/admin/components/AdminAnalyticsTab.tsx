'use client'

import React from 'react'
import Link from 'next/link'
import {
  PawPrint,
  DollarSign,
  Calendar,
  ShoppingBag,
  ArrowUpRight,
  Activity,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import { formatDate } from '@/lib/utils/date'
import type { AdminOrderSummary } from './types'

interface AdminAnalyticsTabProps {
  totalRevenue: number
  totalAppointments: number
  completedAppointments: number
  completionRate: number
  totalOrders: number
  totalPets: number
  totalOwners: number
  recentOrders: AdminOrderSummary[]
}

const MODALITY_BREAKDOWN = [
  { label: 'Telemedicina / Videollamada HD', pct: '54%', barClass: 'bg-vp-coral' },
  { label: 'Consulta Presencial en Clínica', pct: '36%', barClass: 'bg-slate-800' },
  { label: 'Asistencia Veterinaria a Domicilio', pct: '10%', barClass: 'bg-emerald-500' },
]

export function AdminAnalyticsTab({
  totalRevenue,
  totalAppointments,
  completedAppointments,
  completionRate,
  totalOrders,
  totalPets,
  totalOwners,
  recentOrders,
}: AdminAnalyticsTabProps) {
  return (
    <div className="space-y-6 animate-in fade-in">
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
            <p className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">Órdenes registradas</p>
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <Activity size={16} className="text-vp-coral" />
            <span>Distribución de Consultas Médicas</span>
          </h3>

          <div className="space-y-3 pt-2">
            {MODALITY_BREAKDOWN.map(({ label, pct, barClass }) => (
              <div key={label}>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{label}</span>
                  <span>{pct}</span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div className={`h-full rounded-full ${barClass}`} style={{ width: pct }} />
                </div>
              </div>
            ))}
          </div>
        </div>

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
                    <p className="text-[11px] text-slate-400">{formatDate(order.created_at, 'short')}</p>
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
  )
}
