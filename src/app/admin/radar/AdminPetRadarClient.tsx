'use client'

import React, { useState } from 'react'
import { Activity, AlertTriangle, ShieldAlert, CheckCircle2, RefreshCw, Loader2, Phone, ChevronRight, X } from 'lucide-react'
import Link from 'next/link'
import { VpSelect } from '@/components/shared/VpSelect'

interface AdminPetRadarClientProps {
  evaluations: any[]
  totalPets: number
}

export default function AdminPetRadarClient({ evaluations: initialEvals, totalPets }: AdminPetRadarClientProps) {
  const [evaluations] = useState(initialEvals)
  const [isRunning, setIsRunning] = useState(false)
  const [filterRisk, setFilterRisk] = useState<string>('all')
  const [selectedEval, setSelectedEval] = useState<any | null>(null)
  const [statusMsg, setStatusMsg] = useState('')

  const handleRunRadar = async () => {
    setIsRunning(true)
    setStatusMsg('')
    try {
      const res = await fetch('/api/cron/weekly-evaluation')
      const data = await res.json()
      if (data.success) {
        setStatusMsg(`Radar completado: ${data.processed} mascotas analizadas (${data.criticalCount} críticas, ${data.warningCount} advertencias).`)
        window.location.reload()
      } else {
        setStatusMsg(`Error: ${data.error || 'Fallo en la ejecución'}`)
      }
    } catch (err: any) {
      setStatusMsg(`Error: ${err.message}`)
    } finally {
      setIsRunning(false)
    }
  }

  const criticalCount = evaluations.filter((e) => e.risk_level === 'critical').length
  const warningCount = evaluations.filter((e) => e.risk_level === 'warning').length
  const optimalCount = evaluations.filter((e) => e.risk_level === 'optimal').length

  const filtered = evaluations.filter((e) => {
    if (filterRisk === 'all') return true
    return e.risk_level === filterRisk
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Activity className="text-rose-500" size={22} />
            Radar Clínico & Evaluación Semanal de Mascotas
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Detección temprana de anomalías en hidratación, peso y vitalidad a partir de las bitácoras diarias de hábitos.
          </p>
        </div>
        <button
          onClick={handleRunRadar}
          disabled={isRunning}
          className="px-4 py-2 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs font-semibold flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
        >
          {isRunning ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
          Escanear Población con Radar
        </button>
      </div>

      {statusMsg && (
        <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-800 flex items-center gap-2">
          <CheckCircle2 size={16} className="text-blue-600 flex-shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-1">
          <span className="text-xs text-slate-500">Mascotas Evaluadas</span>
          <div className="text-2xl font-bold text-slate-900">{evaluations.length}</div>
          <span className="text-[11px] text-slate-400">De {totalPets} registradas</span>
        </div>

        <div className="p-4 rounded-2xl bg-rose-50/50 border border-rose-200 shadow-xs space-y-1">
          <span className="text-xs text-rose-700 flex items-center gap-1 font-semibold">
            <ShieldAlert size={14} className="text-rose-600" /> Riesgo Crítico
          </span>
          <div className="text-2xl font-bold text-rose-700">{criticalCount}</div>
          <span className="text-[11px] text-rose-500">Score &lt; 50 o alertas graves</span>
        </div>

        <div className="p-4 rounded-2xl bg-amber-50/50 border border-amber-200 shadow-xs space-y-1">
          <span className="text-xs text-amber-700 flex items-center gap-1 font-semibold">
            <AlertTriangle size={14} className="text-amber-600" /> En Advertencia
          </span>
          <div className="text-2xl font-bold text-amber-700">{warningCount}</div>
          <span className="text-[11px] text-amber-600">Score 50-69</span>
        </div>

        <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 shadow-xs space-y-1">
          <span className="text-xs text-emerald-700 flex items-center gap-1 font-semibold">
            <CheckCircle2 size={14} className="text-emerald-600" /> Estado Óptimo
          </span>
          <div className="text-2xl font-bold text-emerald-700">{optimalCount}</div>
          <span className="text-[11px] text-emerald-600">Score 85-100</span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-200/80 text-xs">
        <span className="text-slate-400 font-medium shrink-0">Filtrar riesgo:</span>
        <div className="w-60">
          <VpSelect
            value={filterRisk}
            onChange={setFilterRisk}
            size="sm"
            options={[
              { value: 'all', label: `Todas las mascotas (${evaluations.length})` },
              { value: 'critical', label: `Críticas (${criticalCount})` },
              { value: 'warning', label: `Advertencias (${warningCount})` },
              { value: 'monitor', label: 'En Monitoreo' },
              { value: 'optimal', label: `Óptimas (${optimalCount})` },
            ]}
          />
        </div>
      </div>

      {/* Evaluations Table */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-slate-900">Listado de Triaje Clínico</h3>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 font-medium">
                <th className="py-2.5 px-3">Mascota</th>
                <th className="py-2.5 px-3 text-center">Score de Salud</th>
                <th className="py-2.5 px-3">Nivel de Riesgo</th>
                <th className="py-2.5 px-3">Alertas Detectadas</th>
                <th className="py-2.5 px-3">Semana</th>
                <th className="py-2.5 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No hay evaluaciones registradas con este filtro.
                  </td>
                </tr>
              ) : (
                filtered.map((ev) => {
                  const pet = ev.pets || {}
                  const isCrit = ev.risk_level === 'critical'
                  const isWarn = ev.risk_level === 'warning'
                  return (
                    <tr
                      key={ev.id}
                      className={`border-b border-slate-100 hover:bg-slate-50/60 ${
                        isCrit ? 'bg-rose-50/20' : isWarn ? 'bg-amber-50/20' : ''
                      }`}
                    >
                      <td className="py-3 px-3 font-semibold text-slate-900">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center text-[11px] font-bold">
                            {pet.name?.[0] || 'M'}
                          </span>
                          <div>
                            <div>{pet.name || 'Mascota'}</div>
                            <span className="text-[10px] text-slate-400 font-normal">
                              {pet.species === 'cat' ? 'Gato' : 'Perro'} · {pet.breed || 'Mestizo'}
                            </span>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 text-center">
                        <span
                          className={`font-mono font-bold text-sm ${
                            ev.health_score < 50
                              ? 'text-rose-600'
                              : ev.health_score < 70
                              ? 'text-amber-600'
                              : 'text-emerald-600'
                          }`}
                        >
                          {ev.health_score}/100
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isCrit
                              ? 'bg-rose-100 text-rose-700'
                              : isWarn
                              ? 'bg-amber-100 text-amber-700'
                              : ev.risk_level === 'monitor'
                              ? 'bg-yellow-100 text-yellow-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {ev.risk_level}
                        </span>
                      </td>

                      <td className="py-3 px-3 max-w-xs text-[11px] text-slate-600 truncate">
                        {(ev.alerts || []).length > 0 ? (
                          <span className={isCrit ? 'text-rose-700 font-medium' : ''}>
                            {ev.alerts[0]}
                            {ev.alerts.length > 1 && ` (+${ev.alerts.length - 1} más)`}
                          </span>
                        ) : (
                          <span className="text-slate-400">Sin alertas</span>
                        )}
                      </td>

                      <td className="py-3 px-3 text-slate-500 text-[11px]">
                        Sem {ev.week_number} / {ev.year}
                      </td>

                      <td className="py-3 px-3 text-right">
                        <button
                          onClick={() => setSelectedEval(ev)}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 hover:bg-white text-slate-700 text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          Triaje <ChevronRight size={12} />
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

      {/* Triage Detail Modal */}
      {selectedEval && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Activity size={16} className="text-rose-500" />
                Triaje Clínico: {selectedEval.pets?.name}
              </h3>
              <button
                onClick={() => setSelectedEval(null)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Score de Salud</span>
                <div className="text-2xl font-bold font-mono text-slate-800">
                  {selectedEval.health_score} / 100
                </div>
              </div>
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  selectedEval.risk_level === 'critical'
                    ? 'bg-rose-100 text-rose-700'
                    : selectedEval.risk_level === 'warning'
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {selectedEval.risk_level}
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-slate-700">Resumen del Estado Semanal:</h4>
              <p className="p-3 rounded-xl bg-slate-50 text-slate-700 leading-relaxed border border-slate-100">
                {selectedEval.summary}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-slate-700">Alertas Detectadas:</h4>
              <ul className="space-y-1.5">
                {(selectedEval.alerts || []).map((alert: string, idx: number) => (
                  <li
                    key={idx}
                    className="p-2 rounded-lg bg-rose-50/60 border border-rose-100 text-rose-800 flex items-center gap-2 text-[11px]"
                  >
                    <AlertTriangle size={13} className="text-rose-600 flex-shrink-0" />
                    {alert}
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-slate-700">Acción Recomendada por Sistema:</h4>
              <p className="p-3 rounded-xl bg-emerald-50/60 text-emerald-800 font-medium border border-emerald-100">
                {selectedEval.recommended_action}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <Link
                href={`/admin/support?tutor_id=${selectedEval.pets?.owner_id || ''}&pet_id=${selectedEval.pet_id}`}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 inline-flex items-center gap-1.5"
              >
                <Phone size={13} /> Notificar a Tutor
              </Link>
              <button
                onClick={() => setSelectedEval(null)}
                className="px-4 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
