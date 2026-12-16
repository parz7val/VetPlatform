'use client'

import React from 'react'
import Link from 'next/link'
import {
  Shield,
  LifeBuoy,
  CheckCircle2,
  Activity,
  Server,
  Database,
  Lock,
  Eye,
} from 'lucide-react'
import PromoBannersManager from '@/components/admin/PromoBannersManager'
import type { AdminSupportRequest } from './types'

export function AdminMarketingTab() {
  return (
    <div className="space-y-6 animate-in fade-in">
      <PromoBannersManager />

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
  )
}

export function AdminSupportTab({ recentSupportRequests }: { recentSupportRequests: AdminSupportRequest[] }) {
  return (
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
  )
}

const SYSTEM_SERVICES = [
  {
    Icon: Database,
    title: 'Base de Datos PostgreSQL (Supabase)',
    status: 'Conectado · Row Level Security Activo',
  },
  {
    Icon: Server,
    title: 'Caché & Rate Limiting (Redis)',
    status: 'Token Bucket Activo · Anti-DDoS',
  },
  {
    Icon: Lock,
    title: 'Pasarela de Pagos (Stripe / Bizum)',
    status: 'Webhook Idempotente & Encriptación Activa',
  },
  {
    Icon: Activity,
    title: 'Telemedicina (Jitsi / LiveKit)',
    status: 'Salas E2EE Aisladas',
  },
]

export function AdminSystemTab() {
  return (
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

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          {SYSTEM_SERVICES.map(({ Icon, title, status }) => (
            <div key={title} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                <Icon size={18} />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900">{title}</h4>
                <p className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1 mt-0.5">
                  <CheckCircle2 size={12} />
                  {status}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
