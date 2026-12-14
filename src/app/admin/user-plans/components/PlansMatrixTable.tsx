'use client'

import React from 'react'
import {
  PawPrint,
  Video,
  Percent,
  Sparkles,
  LifeBuoy,
  FileText,
  Bell,
  CheckCircle2,
} from 'lucide-react'
import { formatCurrency } from '@/lib/utils/currency'
import type { UserPlanData } from '@/services/plans/plan-permissions.service'

export interface PlansMatrixTableProps {
  plans: UserPlanData[]
}

export function PlansMatrixTable({ plans }: PlansMatrixTableProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs overflow-hidden animate-in fade-in">
      <div className="mb-4">
        <h3 className="text-sm font-extrabold text-slate-900">
          Tabla Comparativa de Capacidades y Feature Gates
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Visualiza en paralelo qué permisos y límites aplican a los tutores según su suscripción activa.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th className="p-3.5 font-bold text-slate-700">Módulo / Permiso</th>
              {plans.map((p) => (
                <th key={p.id} className="p-3.5 font-black text-slate-900 text-center">
                  <div className="flex items-center justify-center gap-1.5 mb-1">
                    {p.platform === 'mobile_apk' ? (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-purple-100 text-purple-700">
                        📱 APK
                      </span>
                    ) : p.platform === 'universal' ? (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-blue-100 text-blue-700">
                        ⚡ Universal
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold uppercase bg-emerald-100 text-emerald-700">
                        🌐 Web
                      </span>
                    )}
                  </div>
                  <div>{p.name}</div>
                  <div className="text-[11px] font-normal text-slate-500">
                    {p.price_per_seat === 0
                      ? 'Gratis'
                      : `${formatCurrency(p.price_per_seat)}${p.interval === 'yearly' ? '/año' : '/mes'}`}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr className="bg-slate-50/50">
              <td className="p-3.5 font-semibold text-slate-800">Plataforma / Pasarela</td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center font-medium text-slate-700 text-[11px]">
                  {p.platform === 'mobile_apk'
                    ? 'Móvil (RevenueCat / Play)'
                    : p.platform === 'universal'
                    ? 'Universal (Interno)'
                    : 'Web (Stripe)'}
                </td>
              ))}
            </tr>
            <tr className="bg-slate-50/50">
              <td className="p-3.5 font-semibold text-slate-800">SKU / ID en Tienda</td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center font-mono text-slate-500 text-[10px]">
                  {p.product_id || '—'}
                </td>
              ))}
            </tr>
            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <PawPrint size={14} className="text-vp-coral" />
                <span>Límite de Mascotas</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center font-bold text-slate-900">
                  {p.permissions?.max_pets >= 999 ? 'Ilimitadas' : `${p.permissions?.max_pets || 1} mascota(s)`}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <Video size={14} className="text-indigo-600" />
                <span>Videoconsultas HD Incluidas</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center font-bold text-slate-900">
                  {p.permissions?.telemedicine_calls >= 999
                    ? 'Ilimitadas'
                    : p.permissions?.telemedicine_calls === 0
                    ? 'Copago'
                    : `${p.permissions?.telemedicine_calls}/mes`}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <Percent size={14} className="text-emerald-600" />
                <span>Descuento en Tienda</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center font-bold text-emerald-700">
                  {p.permissions?.store_discount_pct || 0}% dto.
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <Sparkles size={14} className="text-amber-500" />
                <span>Asistente IA Veterinario 24/7</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center">
                  {p.permissions?.ai_assistant ? (
                    <CheckCircle2 size={16} className="text-emerald-600 mx-auto" />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <LifeBuoy size={14} className="text-rose-500" />
                <span>Línea Urgencias Médicas 24/7</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center">
                  {p.permissions?.emergency_24_7 ? (
                    <CheckCircle2 size={16} className="text-emerald-600 mx-auto" />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <FileText size={14} className="text-sky-600" />
                <span>Exportación Historial en PDF</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center">
                  {p.permissions?.export_pdf ? (
                    <CheckCircle2 size={16} className="text-emerald-600 mx-auto" />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              ))}
            </tr>

            <tr>
              <td className="p-3.5 font-semibold text-slate-800 flex items-center gap-2">
                <Bell size={14} className="text-purple-600" />
                <span>Recordatorios Automatizados</span>
              </td>
              {plans.map((p) => (
                <td key={p.id} className="p-3.5 text-center">
                  {p.permissions?.automated_reminders ? (
                    <CheckCircle2 size={16} className="text-emerald-600 mx-auto" />
                  ) : (
                    <span className="text-slate-300">—</span>
                  )}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}
