'use client'

import React from 'react'
import { Sparkles, DollarSign, Activity, Zap, Cpu, Users, ArrowUpRight } from 'lucide-react'
import Link from 'next/link'

interface AdminAiGovernanceClientProps {
  analytics: {
    totalCostUsd: number
    totalTokens: number
    totalRequests: number
    byFeature: Record<string, { requests: number; tokens: number; cost: number }>
    byModel: Record<string, { requests: number; tokens: number; cost: number }>
    topUsers: Array<{ userId: string; tokens: number; cost: number; requests: number }>
  }
}

export default function AdminAiGovernanceClient({ analytics }: AdminAiGovernanceClientProps) {
  const period = 30

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="text-coral-500" size={22} />
            Gobernanza y Telemetría de Inteligencia Artificial
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Auditoría de consumo en tiempo real, desglose de costos por modelo y control de cuotas por usuario.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/agent"
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            Configuración de Agente →
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Costo Total Acumulado</span>
            <DollarSign size={16} className="text-emerald-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">${analytics.totalCostUsd.toFixed(4)} USD</div>
          <div className="text-[11px] text-slate-400">Últimos {period} días</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Tokens Procesados</span>
            <Cpu size={16} className="text-blue-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{analytics.totalTokens.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400">Prompt + Completion</div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Peticiones de Inferencia</span>
            <Activity size={16} className="text-purple-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900">{analytics.totalRequests.toLocaleString()}</div>
          <div className="text-[11px] text-slate-400">Llamadas a Gemini / OpenAI</div>
        </div>
      </div>

      {/* Grid: Feature Breakdown & Model Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* By Feature */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Zap size={16} className="text-amber-500" />
            Consumo por Módulo Operativo
          </h3>
          <div className="space-y-3">
            {Object.entries(analytics.byFeature).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">Sin consumo registrado aún</p>
            ) : (
              Object.entries(analytics.byFeature).map(([feature, data]) => (
                <div key={feature} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-800 capitalize">
                      {feature.replace('_', ' ')}
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      {data.requests} consultas · ${data.cost.toFixed(4)} USD
                    </span>
                  </div>
                  <span className="text-xs font-bold text-slate-700">
                    {data.tokens.toLocaleString()} tokens
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* By Model */}
        <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Cpu size={16} className="text-indigo-500" />
            Consumo por Modelo de Inferencia
          </h3>
          <div className="space-y-3">
            {Object.entries(analytics.byModel).length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">Sin consumo registrado aún</p>
            ) : (
              Object.entries(analytics.byModel).map(([model, data]) => (
                <div key={model} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-800">
                      {model}
                    </span>
                    <span className="text-[11px] text-slate-400 block">
                      {data.requests} inferencias
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-700 block">
                      ${data.cost.toFixed(4)} USD
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {data.tokens.toLocaleString()} tok
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Top Consuming Users Table */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Users size={16} className="text-coral-500" />
            Usuarios con Mayor Consumo de IA
          </h3>
          <Link
            href="/admin/users"
            className="text-xs text-coral-600 hover:text-coral-700 font-medium flex items-center gap-1"
          >
            Gestionar Cuotas en Usuarios <ArrowUpRight size={14} />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-medium">
                <th className="py-2 px-3">User ID</th>
                <th className="py-2 px-3 text-right">Consultas</th>
                <th className="py-2 px-3 text-right">Tokens Acumulados</th>
                <th className="py-2 px-3 text-right">Costo Estimado</th>
                <th className="py-2 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {analytics.topUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-slate-400">
                    No hay registros de consumo en este período
                  </td>
                </tr>
              ) : (
                analytics.topUsers.map((u: any) => (
                  <tr key={u.userId} className="border-b border-slate-100 hover:bg-slate-50/60">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-800">{u.fullName || 'Usuario'}</div>
                      <div className="text-[10px] text-slate-400 font-mono truncate max-w-[180px]">
                        {u.email || u.userId}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">{u.requests}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-800">{u.tokens.toLocaleString()}</td>
                    <td className="py-2.5 px-3 text-right text-emerald-600 font-medium">${u.cost.toFixed(4)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <Link
                        href={`/admin/users`}
                        className="text-[11px] text-slate-600 hover:text-slate-900 underline"
                      >
                        Ajustar límite
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
