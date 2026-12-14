'use client'

import React, { useState } from 'react'
import { Utensils, RefreshCw, CheckCircle2, Flame, Loader2, Sparkles, ChevronRight, X } from 'lucide-react'

interface AdminNutritionClientProps {
  plans: any[]
  totalPets: number
}

export default function AdminNutritionClient({ plans: initialPlans, totalPets }: AdminNutritionClientProps) {
  const [plans] = useState(initialPlans)
  const [isRunningBatch, setIsRunningBatch] = useState(false)
  const [batchResult, setBatchResult] = useState<string | null>(null)
  const [selectedPlan, setSelectedPlan] = useState<any | null>(null)

  const handleRunBatch = async () => {
    setIsRunningBatch(true)
    setBatchResult(null)
    try {
      const res = await fetch('/api/cron/autonomous-nutrition')
      const data = await res.json()
      if (data.success) {
        setBatchResult(`Lote completado: ${data.generated} planes nuevos generados de ${data.processed} mascotas procesadas.`)
        window.location.reload()
      } else {
        setBatchResult(`Error: ${data.error || 'Fallo en la ejecución'}`)
      }
    } catch (err: any) {
      setBatchResult(`Error de conexión: ${err.message}`)
    } finally {
      setIsRunningBatch(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Utensils className="text-coral-500" size={22} />
            Motor Autónomo de Home Nutrition
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Generación semanal continua sin configuración manual, alimentada por el perfil biológico y tracking de hábitos.
          </p>
        </div>
        <button
          onClick={handleRunBatch}
          disabled={isRunningBatch}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
        >
          {isRunningBatch ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Ejecutar Barrido por Lotes
        </button>
      </div>

      {batchResult && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-800 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-blue-600 flex-shrink-0" />
          {batchResult}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Mascotas en Base</span>
          <div className="text-2xl font-bold text-slate-900">{totalPets}</div>
          <span className="text-[11px] text-slate-400">Población total registrada</span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Planes Nutricionales Activos</span>
          <div className="text-2xl font-bold text-emerald-600">{plans.length}</div>
          <span className="text-[11px] text-slate-400">Con vigencia de 7 días</span>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Frecuencia de Renovación</span>
          <div className="text-2xl font-bold text-slate-900">7 Días</div>
          <span className="text-[11px] text-slate-400">Ciclo autónomo sin input de usuario</span>
        </div>
      </div>

      {/* Plans Table */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Planes Nutricionales Recientes</h3>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-medium">
                <th className="py-2.5 px-3">Mascota</th>
                <th className="py-2.5 px-3">Especie / Raza</th>
                <th className="py-2.5 px-3 text-right">Meta Calórica</th>
                <th className="py-2.5 px-3">Macros (P/G/C)</th>
                <th className="py-2.5 px-3">Vigencia</th>
                <th className="py-2.5 px-3 text-right">Detalle</th>
              </tr>
            </thead>
            <tbody>
              {plans.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No se han generado planes nutricionales aún. Ejecuta el barrido por lotes.
                  </td>
                </tr>
              ) : (
                plans.map((p) => {
                  const pet = p.pets || {}
                  const macros = p.macros || {}
                  return (
                    <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                      <td className="py-3 px-3 font-semibold text-slate-900 flex items-center gap-2">
                        <span className="w-6 h-6 rounded-full bg-orange-100 text-coral-600 flex items-center justify-center text-[11px] font-bold">
                          {pet.name?.[0] || 'M'}
                        </span>
                        {pet.name || 'Sin nombre'}
                      </td>
                      <td className="py-3 px-3 text-slate-600">
                        {pet.species === 'cat' ? 'Gato' : 'Perro'} {pet.breed ? `· ${pet.breed}` : ''}
                      </td>
                      <td className="py-3 px-3 text-right font-bold text-slate-800">
                        <span className="inline-flex items-center gap-1">
                          <Flame size={12} className="text-orange-500" />
                          {p.daily_calories_target} kcal
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 font-mono text-[11px]">
                        {macros.protein_pct}% / {macros.fat_pct}% / {macros.carbs_pct}%
                      </td>
                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        {p.period_start} al {p.period_end}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => setSelectedPlan(p)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-white text-slate-700 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          Ver Recetas <ChevronRight size={12} />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal / Drawer for Plan Details */}
      {selectedPlan && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Sparkles size={16} className="text-coral-500" />
                Plan Nutricional: {selectedPlan.pets?.name}
              </h3>
              <button
                onClick={() => setSelectedPlan(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-orange-50/50 border border-orange-100 text-xs text-slate-700">
              <p className="font-semibold text-coral-800 mb-1">Diagnóstico & Balance:</p>
              <p className="leading-relaxed">{selectedPlan.ai_analysis}</p>
            </div>

            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Recetas Generadas</h4>
              {(selectedPlan.recipes || []).map((rec: any, idx: number) => (
                <div key={idx} className="p-3 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 flex items-center gap-1.5">
                      {rec.emoji || '🍲'} {rec.title}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 font-semibold">
                      {rec.prep_time} min
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px]">{rec.subtitle}</p>

                  <div className="pt-1">
                    <span className="text-[10px] font-bold text-slate-600 block mb-0.5">Ingredientes:</span>
                    <ul className="list-disc list-inside text-[11px] text-slate-600 space-y-0.5">
                      {(rec.ingredients || []).map((ing: string, i: number) => (
                        <li key={i}>{ing}</li>
                      ))}
                    </ul>
                  </div>

                  {rec.nutritional_tip && (
                    <div className="pt-1 text-[11px] text-emerald-700 font-medium">
                      Tip: {rec.nutritional_tip}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedPlan(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
