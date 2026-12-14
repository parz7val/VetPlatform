import { Check, AlertTriangle } from 'lucide-react'
import type { VaccineRow } from '@/types'

interface VaccineStatusBadgeProps {
  status: VaccineRow['status']
}

export default function VaccineStatusBadge({ status }: VaccineStatusBadgeProps) {
  switch (status) {
    case 'active':
      return (
        <div className="status-badge status-active">
          <Check size={12} strokeWidth={2.5} />
          <span>Al día</span>
        </div>
      )
    case 'applied':
      return (
        <div className="status-badge status-applied">
          <Check size={12} strokeWidth={2.5} />
          <span>Aplicada</span>
        </div>
      )
    case 'overdue':
      return (
        <div className="status-badge status-overdue">
          <AlertTriangle size={12} strokeWidth={2.5} />
          <span>Vencida</span>
        </div>
      )
    case 'upcoming':
      return (
        <div className="status-badge status-upcoming">
          <AlertTriangle size={12} strokeWidth={2.5} />
          <span>Próxima</span>
        </div>
      )
    case 'pending':
      return (
        <div className="status-badge status-pending">
          <span>Pendiente</span>
        </div>
      )
  }
}
