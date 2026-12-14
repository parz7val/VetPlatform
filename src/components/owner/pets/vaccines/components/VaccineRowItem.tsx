import { Fragment } from 'react'
import { Check } from 'lucide-react'
import type { VaccineRow } from '@/types'
import { formatDate } from '@/lib/utils/date'
import VaccineStatusBadge from './VaccineStatusBadge'
import VaccineNextDose from './VaccineNextDose'

interface VaccineRowItemProps {
  row: VaccineRow
  isExpanded: boolean
  onToggleExpand: (vaccineName: string) => void
  onApplyClick: (vaccineName: string) => void
}

export default function VaccineRowItem({
  row,
  isExpanded,
  onToggleExpand,
  onApplyClick,
}: VaccineRowItemProps) {
  const hasHistory = Boolean(row.history && row.history.length > 0)
  const canApply = row.status === 'pending' || row.status === 'overdue' || row.status === 'upcoming'

  return (
    <Fragment>
      <tr
        className={`tracker-row ${hasHistory ? 'cursor-pointer hover:bg-slate-50/80 transition-colors' : ''}`}
        onClick={() => hasHistory && onToggleExpand(row.name)}
      >
        <td className="row-name">
          <div className="flex items-center gap-1.5">
            <span className="vaccine-name-text">{row.name}</span>
            {row.source === 'owner' ? (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                👤 Tutor
              </span>
            ) : row.source === 'vet' ? (
              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                🩺 Oficial
              </span>
            ) : null}
          </div>
          {row.lot && <span className="vaccine-lot-text">Lote: {row.lot}</span>}
          {hasHistory && (
            <span className="text-[10px] text-sky-600 font-semibold mt-0.5 flex items-center gap-0.5">
              {isExpanded ? '▲ Ocultar historial' : `▼ Ver ${row.history!.length} dosis`}
            </span>
          )}
        </td>
        <td className="row-status">
          <VaccineStatusBadge status={row.status} />
        </td>
        <td className="row-next-dose">
          <VaccineNextDose row={row} />
        </td>
        <td className="row-action" align="right">
          {canApply ? (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onApplyClick(row.name)
              }}
              className="px-2.5 py-1 text-[11px] font-bold text-white bg-[var(--vp-coral)] border-none rounded-lg cursor-pointer hover:opacity-90 active:scale-95 transition-all shadow-sm flex items-center gap-1"
              type="button"
            >
              <Check size={11} strokeWidth={3} />
              Aplicar
            </button>
          ) : (
            <span className="text-[11px] text-slate-400 font-semibold px-2">Registrada</span>
          )}
        </td>
      </tr>

      {/* Historial Desplegable de Dosis */}
      {isExpanded && hasHistory && (
        <tr className="bg-slate-50/90 border-b border-slate-200/75">
          <td colSpan={4} className="p-3">
            <div className="space-y-2 text-xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                Historial de Aplicaciones ({row.name})
              </span>
              <div className="space-y-1.5">
                {row.history!.map((dose, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-white rounded-xl border border-slate-200/60 shadow-2xs">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-700">Dosis #{row.history!.length - idx}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-slate-600 font-medium">
                        {dose.appliedDate ? formatDate(dose.appliedDate, 'short') : 'Sin fecha'}
                      </span>
                      {dose.lot && <span className="text-[10px] bg-slate-100 text-slate-500 font-mono px-1.5 py-0.5 rounded">Lote: {dose.lot}</span>}
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] text-slate-500 font-medium">
                        {dose.vetName ?? (dose.source === 'owner' ? 'Tutor' : 'Veterinario')}
                      </span>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${dose.source === 'owner' ? 'bg-slate-100 text-slate-600' : 'bg-sky-50 text-sky-700'}`}>
                        {dose.source === 'owner' ? '👤 Declarada' : '🩺 Firmada'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </td>
        </tr>
      )}
    </Fragment>
  )
}
