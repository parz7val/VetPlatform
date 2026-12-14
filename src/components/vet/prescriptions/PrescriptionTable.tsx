'use client'

import React from 'react'
import { GeneratedRx } from './types'
import { formatDate } from '@/lib/utils/date'

export default function PrescriptionTable({ rxList }: { rxList: GeneratedRx[] }) {
  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full text-[11px] border-collapse">
        <thead>
          <tr className="bg-slate-50/80 border-b border-slate-200">
            <th className="text-left font-bold text-slate-500 px-3.5 py-2">Nº Receta</th>
            <th className="text-left font-bold text-slate-500 px-3.5 py-2">Disponible desde</th>
            <th className="text-left font-bold text-slate-500 px-3.5 py-2">Comprimido</th>
            <th className="text-left font-bold text-slate-500 px-3.5 py-2">Dosis</th>
            <th className="text-left font-bold text-slate-500 px-3.5 py-2">Pauta</th>
            <th className="text-left font-bold text-slate-500 px-3.5 py-2">Estado</th>
          </tr>
        </thead>
        <tbody>
          {rxList.map((rx) => (
            <tr
              key={rx.number}
              className="border-b border-slate-100 hover:bg-slate-50/60 transition-colors"
            >
              <td className="px-3.5 py-2 font-bold text-slate-800">{rx.number}</td>
              <td className="px-3.5 py-2 text-slate-700 font-medium">{formatDate(rx.availableFrom, 'short')}</td>
              <td className="px-3.5 py-2 text-slate-600">{rx.pillRange}</td>
              <td className="px-3.5 py-2 text-slate-700">{rx.dose}</td>
              <td className="px-3.5 py-2 text-slate-600">{rx.pauta}</td>
              <td className="px-3.5 py-2">
                <span className="bg-amber-50 text-amber-700 border border-amber-200/80 px-2 py-0.5 rounded-md text-[10px] font-bold">
                  {rx.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
