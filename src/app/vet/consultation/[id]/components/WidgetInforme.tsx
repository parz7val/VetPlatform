'use client'

import React, { useState } from 'react'
import { Sparkles, Loader2, Edit3, CheckCircle2 } from 'lucide-react'
import type { WidgetInformeProps } from '../types'
import { DRAFT_TEXT_AREAS, informeLabelStyle, informeTextareaStyle } from './informe/informeStyles'
import { DraftMedicationsEditor } from './informe/DraftMedicationsEditor'
import { DraftVaccinesEditor } from './informe/DraftVaccinesEditor'
import { DraftExamSummary } from './informe/DraftExamSummary'

export function WidgetInforme({
  isMobile,
  draft,
  draftStatus,
  draftError,
  draftWarning,
  onGenerate,
  onFieldChange,
  onMedChange,
  onAddMed,
  onRemoveMed,
  onVaccineChange,
  onAddVaccine,
  onRemoveVaccine,
  onConfirm,
  confirming,
  confirmError,
  savedRecordId,
  inverting,
}: WidgetInformeProps) {
  const [showExam, setShowExam] = useState(false)
  const generateDisabled = draftStatus === 'generating' || draftStatus === 'streaming' || inverting

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        padding: isMobile ? 14 : 18,
        boxSizing: 'border-box',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 12,
          flexShrink: 0,
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h3 style={{ margin: 0, fontSize: 12, fontWeight: 700, color: 'var(--vp-brand)', letterSpacing: 0.5 }}>
            3. BORRADOR DE INFORME
          </h3>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: '#8b5cf6',
              background: '#f5f3ff',
              border: '1px solid #ddd6fe',
              padding: '2px 6px',
              borderRadius: 4,
            }}
          >
            IA
          </span>
          {draftStatus === 'streaming' && (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#8b5cf6' }}>
              <span
                className="animate-pulse"
                style={{ width: 6, height: 6, borderRadius: '50%', background: '#8b5cf6', display: 'inline-block' }}
              />
              Actualizando…
            </span>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, paddingRight: 4 }}>
        {!draft && draftStatus !== 'generating' && (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 14,
              textAlign: 'center',
              color: '#94a3b8',
              padding: 20,
            }}
          >
            <Sparkles size={30} color="#c4b5fd" />
            <p style={{ margin: 0, fontSize: 13, maxWidth: 260, lineHeight: 1.5 }}>
              Genera un borrador clínico con IA a partir de la transcripción en vivo. Podrás editarlo antes de confirmarlo.
            </p>
            {draftError && <p style={{ margin: 0, fontSize: 12, color: '#dc2626', maxWidth: 260 }}>{draftError}</p>}
            <button
              onClick={onGenerate}
              disabled={generateDisabled}
              style={{
                padding: '9px 18px',
                background: 'var(--vp-brand)',
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: generateDisabled ? 'default' : 'pointer',
                opacity: generateDisabled ? 0.6 : 1,
              }}
            >
              <Sparkles size={15} /> {draftError ? 'Reintentar' : 'Generar borrador'}
            </button>
          </div>
        )}

        {draftStatus === 'generating' && (
          <div
            style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 12,
              color: '#94a3b8',
              padding: 20,
            }}
          >
            <Loader2 size={26} className="animate-spin" />
            <p style={{ margin: 0, fontSize: 13 }}>Generando borrador con IA…</p>
          </div>
        )}

        {draft && draftStatus !== 'generating' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {draftWarning && (
              <p
                style={{
                  margin: 0,
                  fontSize: 11,
                  color: '#b45309',
                  background: '#fffbeb',
                  padding: '6px 10px',
                  borderRadius: 6,
                  overflowWrap: 'break-word',
                }}
              >
                {draftWarning}
              </p>
            )}
            <div>
              <label style={informeLabelStyle}>Motivo de consulta</label>
              <input
                value={draft.reason ?? ''}
                onChange={(e) => onFieldChange('reason', e.target.value)}
                style={{ ...informeTextareaStyle, resize: 'none', boxSizing: 'border-box' }}
                placeholder="Motivo de la consulta…"
              />
            </div>

            {DRAFT_TEXT_AREAS.map(({ field, label, placeholder }) => (
              <div key={field}>
                <label style={informeLabelStyle}>{label}</label>
                <textarea
                  rows={2}
                  value={draft[field] ?? ''}
                  onChange={(e) => onFieldChange(field, e.target.value)}
                  style={{ ...informeTextareaStyle, boxSizing: 'border-box' }}
                  placeholder={placeholder}
                />
              </div>
            ))}

            <DraftMedicationsEditor
              medications={draft.medications}
              onAdd={onAddMed}
              onChange={onMedChange}
              onRemove={onRemoveMed}
            />

            <DraftVaccinesEditor
              vaccines={draft.vaccines}
              onAdd={onAddVaccine}
              onChange={onVaccineChange}
              onRemove={onRemoveVaccine}
            />

            <DraftExamSummary draft={draft} showExam={showExam} onToggle={() => setShowExam((v) => !v)} />
          </div>
        )}
      </div>

      {draft && draftStatus !== 'generating' && (
        <div
          style={{
            paddingTop: 16,
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            alignItems: 'center',
          }}
        >
          {confirmError && <p style={{ margin: 0, fontSize: 12, color: '#dc2626' }}>{confirmError}</p>}
          {savedRecordId || draftStatus === 'consumed' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#16a34a', fontWeight: 600 }}>
              <CheckCircle2 size={16} />{' '}
              {savedRecordId ? 'Informe creado como borrador (sin publicar)' : 'Informe ya creado para esta consulta'}
            </div>
          ) : (
            <button
              onClick={onConfirm}
              disabled={confirming || draftStatus === 'streaming'}
              style={{
                padding: '8px 16px',
                border: 'none',
                background: '#10b981',
                color: '#fff',
                borderRadius: 8,
                fontSize: 13,
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                cursor: confirming || draftStatus === 'streaming' ? 'default' : 'pointer',
                opacity: draftStatus === 'streaming' ? 0.6 : 1,
              }}
            >
              {confirming ? <Loader2 size={16} className="animate-spin" /> : <Edit3 size={16} />}
              {confirming ? 'Creando informe…' : 'Confirmar y crear informe'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
