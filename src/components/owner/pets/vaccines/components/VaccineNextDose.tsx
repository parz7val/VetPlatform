import { formatDate } from '@/lib/utils/date'
import type { VaccineRow } from '@/types'

interface VaccineNextDoseProps {
  row: VaccineRow
}

export default function VaccineNextDose({ row }: VaccineNextDoseProps) {
  if (row.status === 'pending') {
    return <span className="next-dose-muted">Sin programar</span>
  }

  if (!row.nextDate) {
    return (
      <div className="next-dose-info">
        <span className="next-dose-date">—</span>
        {row.appliedDate && (
          <span className="next-dose-relative">
            Aplicada el {formatDate(row.appliedDate, 'short')}
          </span>
        )}
      </div>
    )
  }

  const formattedDate = formatDate(row.nextDate, 'short')

  if (row.daysRemaining !== undefined) {
    if (row.daysRemaining < 0) {
      return (
        <div className="next-dose-info">
          <span className="next-dose-date text-overdue">{formattedDate}</span>
          <span className="next-dose-relative text-overdue">
            Vencida hace {Math.abs(row.daysRemaining)} días
          </span>
        </div>
      )
    }
    return (
      <div className="next-dose-info">
        <span className="next-dose-date">{formattedDate}</span>
        <span className="next-dose-relative text-warning">en {row.daysRemaining} días</span>
      </div>
    )
  }

  return <span className="next-dose-date">{formattedDate}</span>
}
