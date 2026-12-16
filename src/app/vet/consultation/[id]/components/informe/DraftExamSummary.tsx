'use client'

import React from 'react'
import { ChevronUp, ChevronDown } from 'lucide-react'
import { BODY_SYSTEM_FIELDS, type ConsultationDraft } from '@/lib/consultation-draft/contract'
import { BODY_SYSTEM_LABELS, VISIT_TYPE_LABELS, informeLabelStyle } from './informeStyles'

function ReadOnlyRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 10,
        fontSize: 12,
        padding: '2px 0',
      }}
    >
      <span style={{ color: '#64748b', fontWeight: 600, flexShrink: 0, maxWidth: '48%', overflowWrap: 'break-word' }}>
        {label}
      </span>
      <span style={{ color: '#1e293b', textAlign: 'right', flex: 1, minWidth: 0, overflowWrap: 'break-word', wordBreak: 'break-word' }}>
        {value || '—'}
      </span>
    </div>
  )
}

export function DraftExamSummary({
  draft,
  showExam,
  onToggle,
}: {
  draft: ConsultationDraft
  showExam: boolean
  onToggle: () => void
}) {
  return (
    <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
      <button
        onClick={onToggle}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          background: 'none',
          border: 'none',
          cursor: 'pointer',
          padding: 0,
        }}
      >
        <span style={{ ...informeLabelStyle, marginBottom: 0 }}>
          Exploración física y otros datos (generado por IA)
        </span>
        {showExam ? <ChevronUp size={14} color="#94a3b8" /> : <ChevronDown size={14} color="#94a3b8" />}
      </button>
      {showExam && (
        <div
          style={{
            marginTop: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            background: '#fafafa',
            padding: 10,
            borderRadius: 8,
            border: '1px solid #f1f5f9',
          }}
        >
          <ReadOnlyRow label="Tipo de visita" value={VISIT_TYPE_LABELS[draft.visit_type] ?? draft.visit_type} />
          <ReadOnlyRow label="Próxima visita" value={draft.next_visit ?? ''} />
          <div style={{ height: 1, background: '#e2e8f0', margin: '4px 0' }} />
          <ReadOnlyRow label="Peso (kg)" value={draft.exam.weight} />
          <ReadOnlyRow label="Temperatura (°C)" value={draft.exam.temperature} />
          <ReadOnlyRow label="Frec. cardíaca (lpm)" value={draft.exam.heart_rate} />
          <ReadOnlyRow label="Frec. respiratoria (rpm)" value={draft.exam.respiratory_rate} />
          <ReadOnlyRow label="Estado general" value={draft.exam.general_state} />
          <ReadOnlyRow label="Mucosas" value={draft.exam.mucous} />
          <ReadOnlyRow label="Hidratación" value={draft.exam.hydration} />
          <div style={{ height: 1, background: '#e2e8f0', margin: '4px 0' }} />
          {BODY_SYSTEM_FIELDS.map((f) => (
            <ReadOnlyRow key={f} label={BODY_SYSTEM_LABELS[f]} value={draft.exam[f]} />
          ))}
          <ReadOnlyRow label="Otros hallazgos" value={draft.exam.other} />
        </div>
      )}
    </div>
  )
}
