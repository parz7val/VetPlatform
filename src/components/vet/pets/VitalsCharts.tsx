'use client'

import React, { useEffect, useRef } from 'react'
import { formatDate, parseSafeDate } from '@/lib/utils/date'
import { addDaysToDateString, getLocalDateString } from '@/lib/utils/time'
import {
  Chart,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler
} from 'chart.js'

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Tooltip,
  Legend,
  Filler
)

export type VitalRecord = {
  date: string
  weight: number | null
  temperature: number | null
  heart_rate: number | null
  respiratory_rate: number | null
  notes: string
}

interface VitalsChartsProps {
  vitals: VitalRecord[]
  daysLimit: number
}

export default function VitalsCharts({ vitals, daysLimit }: VitalsChartsProps) {
  const weightCanvasRef = useRef<HTMLCanvasElement>(null)
  const tempCanvasRef = useRef<HTMLCanvasElement>(null)
  const hrCanvasRef = useRef<HTMLCanvasElement>(null)
  const rrCanvasRef = useRef<HTMLCanvasElement>(null)

  const weightChartRef = useRef<Chart | null>(null)
  const tempChartRef = useRef<Chart | null>(null)
  const hrChartRef = useRef<Chart | null>(null)
  const rrChartRef = useRef<Chart | null>(null)

  // Filter vitals by time range
  const filteredVitals = React.useMemo(() => {
    const sorted = [...vitals].sort((a, b) => {
      const ta = parseSafeDate(a.date)?.getTime() ?? 0
      const tb = parseSafeDate(b.date)?.getTime() ?? 0
      return ta - tb
    })
    if (daysLimit === 0) return sorted
    const cutoffDateStr = addDaysToDateString(
      getLocalDateString(new Date(), 'Europe/Madrid'),
      -daysLimit
    )
    return sorted.filter(v => (v.date || '').split('T')[0] >= cutoffDateStr)
  }, [vitals, daysLimit])

  const chartData = React.useMemo(() => {
    const labels = filteredVitals.map(v =>
      formatDate(v.date, { customOptions: { day: '2-digit', month: 'short' } }, v.date)
    )

    return {
      labels,
      weights: filteredVitals.map(v => v.weight),
      temperatures: filteredVitals.map(v => v.temperature),
      heartRates: filteredVitals.map(v => v.heart_rate),
      respiratoryRates: filteredVitals.map(v => v.respiratory_rate)
    }
  }, [filteredVitals])

  useEffect(() => {
    const commonOptions = () => ({
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: 'rgba(30, 41, 59, 0.95)',
          titleFont: { size: 10, weight: 'bold' as const, family: 'var(--vp-font-body)' },
          bodyFont: { size: 12, weight: 'bold' as const, family: 'var(--vp-font-display)' },
          padding: 10,
          cornerRadius: 12,
          displayColors: false,
          callbacks: {
            title: (items: any[]) => `Consulta: ${items[0].label}`,
            label: (item: any) => `${item.raw} ${item.dataset.label}`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: {
            font: { size: 9, family: 'var(--vp-font-body)' },
            color: '#94a3b8'
          }
        },
        y: {
          grid: { color: '#f1f5f9' },
          ticks: {
            font: { size: 9, family: 'var(--vp-font-body)' },
            color: '#94a3b8'
          }
        }
      }
    })

    // 1. Weight Chart
    if (weightCanvasRef.current) {
      if (weightChartRef.current) weightChartRef.current.destroy()
      const ctx = weightCanvasRef.current.getContext('2d')
      if (ctx) {
        weightChartRef.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: chartData.labels,
            datasets: [{
              label: 'kg',
              data: chartData.weights as any,
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.06)',
              borderWidth: 2.5,
              tension: 0.35,
              fill: true,
              pointBackgroundColor: '#10b981',
              pointHoverRadius: 6,
              spanGaps: true
            }]
          },
          options: commonOptions()
        })
      }
    }

    // 2. Temperature Chart
    if (tempCanvasRef.current) {
      if (tempChartRef.current) tempChartRef.current.destroy()
      const ctx = tempCanvasRef.current.getContext('2d')
      if (ctx) {
        tempChartRef.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: chartData.labels,
            datasets: [{
              label: '°C',
              data: chartData.temperatures as any,
              borderColor: '#3ba99c',
              backgroundColor: 'rgba(59, 169, 156, 0.06)',
              borderWidth: 2.5,
              tension: 0.35,
              fill: true,
              pointBackgroundColor: '#3ba99c',
              pointHoverRadius: 6,
              spanGaps: true
            }]
          },
          options: commonOptions()
        })
      }
    }

    // 3. Heart Rate Chart
    if (hrCanvasRef.current) {
      if (hrChartRef.current) hrChartRef.current.destroy()
      const ctx = hrCanvasRef.current.getContext('2d')
      if (ctx) {
        hrChartRef.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: chartData.labels,
            datasets: [{
              label: 'lpm',
              data: chartData.heartRates as any,
              borderColor: '#8b5cf6',
              backgroundColor: 'rgba(139, 92, 246, 0.06)',
              borderWidth: 2.5,
              tension: 0.35,
              fill: true,
              pointBackgroundColor: '#8b5cf6',
              pointHoverRadius: 6,
              spanGaps: true
            }]
          },
          options: commonOptions()
        })
      }
    }

    // 4. Respiratory Rate Chart
    if (rrCanvasRef.current) {
      if (rrChartRef.current) rrChartRef.current.destroy()
      const ctx = rrCanvasRef.current.getContext('2d')
      if (ctx) {
        rrChartRef.current = new Chart(ctx, {
          type: 'line',
          data: {
            labels: chartData.labels,
            datasets: [{
              label: 'rpm',
              data: chartData.respiratoryRates as any,
              borderColor: '#06b6d4',
              backgroundColor: 'rgba(6, 182, 212, 0.06)',
              borderWidth: 2.5,
              tension: 0.35,
              fill: true,
              pointBackgroundColor: '#06b6d4',
              pointHoverRadius: 6,
              spanGaps: true
            }]
          },
          options: commonOptions()
        })
      }
    }

    return () => {
      if (weightChartRef.current) weightChartRef.current.destroy()
      if (tempChartRef.current) tempChartRef.current.destroy()
      if (hrChartRef.current) hrChartRef.current.destroy()
      if (rrChartRef.current) rrChartRef.current.destroy()
    }
  }, [chartData])

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
      {/* Peso */}
      <div className="bg-slate-50/40 rounded-2xl border border-slate-100 p-4 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Evolución de Peso</span>
          {chartData.weights.length > 0 && chartData.weights[chartData.weights.length - 1] && (
            <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-lg">
              {chartData.weights[chartData.weights.length - 1]} kg
            </span>
          )}
        </div>
        <div className="relative h-40 w-full min-w-0">
          <canvas ref={weightCanvasRef} />
        </div>
      </div>

      {/* Temperatura */}
      <div className="bg-slate-50/40 rounded-2xl border border-slate-100 p-4 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Temperatura Corporal</span>
          {chartData.temperatures.length > 0 && chartData.temperatures[chartData.temperatures.length - 1] && (
            <span className="text-xs font-bold text-vp-coral bg-coral-soft px-2 py-0.5 rounded-lg">
              {chartData.temperatures[chartData.temperatures.length - 1]} °C
            </span>
          )}
        </div>
        <div className="relative h-40 w-full min-w-0">
          <canvas ref={tempCanvasRef} />
        </div>
      </div>

      {/* FC */}
      <div className="bg-slate-50/40 rounded-2xl border border-slate-100 p-4 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Frecuencia Cardíaca</span>
          {chartData.heartRates.length > 0 && chartData.heartRates[chartData.heartRates.length - 1] && (
            <span className="text-xs font-bold text-indigo-650 bg-indigo-50 px-2 py-0.5 rounded-lg">
              {chartData.heartRates[chartData.heartRates.length - 1]} lpm
            </span>
          )}
        </div>
        <div className="relative h-40 w-full min-w-0">
          <canvas ref={hrCanvasRef} />
        </div>
      </div>

      {/* FR */}
      <div className="bg-slate-50/40 rounded-2xl border border-slate-100 p-4 flex flex-col min-w-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Frecuencia Respiratoria</span>
          {chartData.respiratoryRates.length > 0 && chartData.respiratoryRates[chartData.respiratoryRates.length - 1] && (
            <span className="text-xs font-bold text-cyan-600 bg-cyan-50 px-2 py-0.5 rounded-lg">
              {chartData.respiratoryRates[chartData.respiratoryRates.length - 1]} rpm
            </span>
          )}
        </div>
        <div className="relative h-40 w-full min-w-0">
          <canvas ref={rrCanvasRef} />
        </div>
      </div>
    </div>
  )
}
