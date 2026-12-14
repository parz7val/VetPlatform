'use client'

import React from 'react'
import { Calendar, Info } from 'lucide-react'

interface AgendaMetrics {
  total: number
  pending: number
  confirmed: number
  completed: number
  pasadas: number
}

interface AgendaSummaryPanelProps {
  metrics: AgendaMetrics
  statusFilter: string | null
  onToggleStatusFilter: (status: string) => void
}

export function AgendaSummaryPanel({
  metrics,
  statusFilter,
  onToggleStatusFilter,
}: AgendaSummaryPanelProps) {
  return (
    <div className="ag-placeholder-panel">
      <div className="ag-pl-header">
        <div className="ag-pl-icon-container">
          <Calendar size={22} style={{ color: 'var(--vp-brand)' }} />
        </div>
        <div>
          <h3 className="ag-pl-title">Resumen de Agenda</h3>
          <p className="ag-pl-subtitle">Resumen mensual</p>
        </div>
      </div>

      {/* Metrics Breakdown */}
      <div className="ag-pl-metrics">
        <div className="ag-pl-metric-card">
          <span className="ag-pl-metric-val">{metrics.total}</span>
          <span className="ag-pl-metric-lbl">Total Consultas</span>
        </div>
        <div className="ag-pl-metric-row">
          <div
            className="ag-pl-metric-sub"
            onClick={() => onToggleStatusFilter('pending')}
            style={{
              cursor: 'pointer',
              background: statusFilter === 'pending' ? 'var(--vp-bg)' : 'transparent',
              padding: '4px 8px',
              borderRadius: 8,
              margin: '0 -8px',
            }}
          >
            <span className="ag-pl-dot" style={{ background: 'var(--vp-warning-fg)' }} />
            <span className="ag-pl-lbl">Pendientes:</span>
            <strong className="ag-pl-val">{metrics.pending}</strong>
          </div>
          <div
            className="ag-pl-metric-sub"
            onClick={() => onToggleStatusFilter('confirmed')}
            style={{
              cursor: 'pointer',
              background: statusFilter === 'confirmed' ? 'var(--vp-bg)' : 'transparent',
              padding: '4px 8px',
              borderRadius: 8,
              margin: '0 -8px',
            }}
          >
            <span className="ag-pl-dot" style={{ background: 'var(--vp-success-fg)' }} />
            <span className="ag-pl-lbl">Confirmadas:</span>
            <strong className="ag-pl-val">{metrics.confirmed}</strong>
          </div>
          <div
            className="ag-pl-metric-sub"
            onClick={() => onToggleStatusFilter('completed')}
            style={{
              cursor: 'pointer',
              background: statusFilter === 'completed' ? 'var(--vp-bg)' : 'transparent',
              padding: '4px 8px',
              borderRadius: 8,
              margin: '0 -8px',
            }}
          >
            <span className="ag-pl-dot" style={{ background: 'var(--vp-muted)' }} />
            <span className="ag-pl-lbl">Atendidas:</span>
            <strong className="ag-pl-val">{metrics.completed}</strong>
          </div>
          <div
            className="ag-pl-metric-sub"
            onClick={() => onToggleStatusFilter('pasadas')}
            style={{
              cursor: 'pointer',
              background: statusFilter === 'pasadas' ? 'var(--vp-bg)' : 'transparent',
              padding: '4px 8px',
              borderRadius: 8,
              margin: '0 -8px',
            }}
          >
            <span className="ag-pl-dot" style={{ background: 'var(--vp-danger-fg)' }} />
            <span className="ag-pl-lbl">Pasadas:</span>
            <strong className="ag-pl-val">{metrics.pasadas}</strong>
          </div>
        </div>
      </div>

      {/* Instructions */}
      <div className="ag-pl-instructions">
        <h4 className="ag-pl-inst-title">
          <Info size={14} style={{ color: 'var(--vp-brand)', flexShrink: 0 }} />
          ¿Cómo usar la agenda?
        </h4>
        <ul className="ag-pl-inst-list">
          <li>
            Selecciona cualquier cita en la grilla izquierda para abrir su expediente clínico
            rápido.
          </li>
          <li>
            Puedes filtrar por vistas utilizando los botones <strong>Día</strong>,{' '}
            <strong>Semana</strong> o <strong>Mes</strong> en la cabecera.
          </li>
          <li>
            Haz clic en <strong>"+ Nueva cita"</strong> para agendar una consulta médica.
          </li>
        </ul>
      </div>
    </div>
  )
}
