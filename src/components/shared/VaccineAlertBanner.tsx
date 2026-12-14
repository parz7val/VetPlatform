'use client'

import { useState } from 'react'
import { AlertTriangle, ShieldAlert, X, Syringe } from 'lucide-react'
import type { VaccineAlerts } from '@/types'

interface VaccineAlertBannerProps {
  alerts: VaccineAlerts
}

export default function VaccineAlertBanner({ alerts }: VaccineAlertBannerProps) {
  const [dismissed, setDismissed] = useState(false)

  const overdueList  = alerts?.overdue ?? []
  const upcomingList = alerts?.upcoming ?? []
  const pendingList  = alerts?.pending ?? []

  const hasOverdue  = overdueList.length > 0
  const hasUpcoming = upcomingList.length > 0
  const hasPending  = pendingList.length > 0

  if (dismissed || (!hasOverdue && !hasUpcoming && !hasPending)) return null

  // Severidad máxima determina el color del banner
  const severity = hasOverdue ? 'danger' : hasUpcoming ? 'warning' : 'info'

  const styles = {
    danger: {
      wrapper: 'bg-red-50 border-red-200',
      icon: 'text-red-500',
      title: 'text-red-800',
      text: 'text-red-700',
      pill: 'bg-red-100 text-red-700 border-red-200',
      dismiss: 'text-red-400 hover:text-red-600 hover:bg-red-100',
    },
    warning: {
      wrapper: 'bg-amber-50 border-amber-200',
      icon: 'text-amber-500',
      title: 'text-amber-800',
      text: 'text-amber-700',
      pill: 'bg-amber-100 text-amber-700 border-amber-200',
      dismiss: 'text-amber-400 hover:text-amber-600 hover:bg-amber-100',
    },
    info: {
      wrapper: 'bg-slate-50 border-slate-200',
      icon: 'text-slate-400',
      title: 'text-slate-700',
      text: 'text-slate-600',
      pill: 'bg-slate-100 text-slate-600 border-slate-200',
      dismiss: 'text-slate-400 hover:text-slate-600 hover:bg-slate-100',
    },
  }[severity]

  const Icon = hasOverdue ? ShieldAlert : hasUpcoming ? AlertTriangle : Syringe

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`flex items-start gap-3 rounded-2xl border px-4 py-3 animate-in fade-in slide-in-from-top-1 duration-300 ${styles.wrapper}`}
    >
      {/* Icon */}
      <span className={`mt-0.5 shrink-0 ${styles.icon}`}>
        <Icon size={17} strokeWidth={2} />
      </span>

      {/* Content */}
      <div className="flex-1 min-w-0 space-y-1.5">
        {hasOverdue && (
          <div>
            <p className={`text-xs font-bold leading-snug ${styles.title}`}>
              {overdueList.length === 1
                ? `Vacuna vencida: ${overdueList[0].name}`
                : `${overdueList.length} vacunas vencidas`}
            </p>
            {overdueList.length > 1 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {overdueList.map(v => (
                  <span
                    key={v.name}
                    className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${styles.pill}`}
                  >
                    {v.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {hasUpcoming && (
          <div>
            <p className={`text-xs font-bold leading-snug ${styles.title}`}>
              {upcomingList.length === 1
                ? `Próxima a vencer: ${upcomingList[0].name} — en ${upcomingList[0].daysRemaining} días`
                : `${upcomingList.length} vacunas próximas a vencer`}
            </p>
            {upcomingList.length > 1 && (
              <div className="flex flex-wrap gap-1 mt-1">
                {upcomingList.map(v => (
                  <span
                    key={v.name}
                    className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full border ${styles.pill}`}
                  >
                    {v.name} · {v.daysRemaining}d
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {hasPending && !hasOverdue && !hasUpcoming && (
          <p className={`text-xs font-semibold leading-snug ${styles.text}`}>
            {pendingList.length === 1
              ? `Vacuna sin registrar: ${pendingList[0].name}`
              : `${pendingList.length} vacunas sin registrar`}
          </p>
        )}
      </div>

      {/* Dismiss */}
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Cerrar alerta"
        className={`shrink-0 p-1 rounded-lg transition-colors border-none cursor-pointer bg-transparent ${styles.dismiss}`}
      >
        <X size={14} />
      </button>
    </div>
  )
}
