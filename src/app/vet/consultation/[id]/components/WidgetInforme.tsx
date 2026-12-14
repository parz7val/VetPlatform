'use client'

import React, { useState } from 'react'
import {
  Sparkles,
  Plus,
  X,
  Loader2,
  Edit3,
  CheckCircle2,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'
import {
  MED_ROUTES,
  DOSE_TYPES,
  BODY_SYSTEM_FIELDS,
} from '@/lib/consultation-draft/contract'
import type { WidgetInformeProps } from '../types'

const textareaStyle: React.CSSProperties = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: 8,
  border: '1px solid #e2e8f0',
  fontSize: 13,
  color: '#334155',
  lineHeight: 1.5,
  resize: 'vertical',
  outline: 'none',
  fontFamily: 'inherit',
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 700,
  color: '#94a3b8',
  letterSpacing: 0.3,
  marginBottom: 4,
  textTransform: 'uppercase',
}

const VISIT_TYPE_LABELS: Record<string, string> = {
  consultation: 'Consulta',
  inmediata: 'Inmediata',
  surgery: 'Cirugía',
  followup: 'Seguimiento',
  vaccination: 'Vacunación',
  checkup: 'Chequeo',
}

const BODY_SYSTEM_LABELS: Record<string, string> = {
  cardiovascular: 'Cardiovascular',
  respiratory: 'Respiratorio',
  digestive: 'Digestivo',
  musculoskeletal: 'Musculoesquelético',
  skin: 'Piel',
  lymph_nodes: 'Ganglios linfáticos',
}

const DOSE_TYPE_LABELS: Record<string, string> = {
  '1': '1ª Dosis',
  '2': '2ª Dosis',
  refuerzo: 'Refuerzo',
  unica: 'Dosis Única',
}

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
          <h3
            style={{
              margin: 0,
              fontSize: 12,
              fontWeight: 700,
              color: 'var(--vp-brand)',
              letterSpacing: 0.5,
            }}
          >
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
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#8b5cf6',
                  display: 'inline-block',
                }}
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
            {draftError && (
              <p style={{ margin: 0, fontSize: 12, color: '#dc2626', maxWidth: 260 }}>{draftError}</p>
            )}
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
              <label style={labelStyle}>Motivo de consulta</label>
              <input
                value={draft.reason ?? ''}
                onChange={(e) => onFieldChange('reason', e.target.value)}
                style={{ ...textareaStyle, resize: 'none', boxSizing: 'border-box' }}
                placeholder="Motivo de la consulta…"
              />
            </div>
            <div>
              <label style={labelStyle}>Diagnóstico</label>
              <textarea
                rows={2}
                value={draft.diagnosis ?? ''}
                onChange={(e) => onFieldChange('diagnosis', e.target.value)}
                style={{ ...textareaStyle, boxSizing: 'border-box' }}
                placeholder="Diagnóstico…"
              />
            </div>
            <div>
              <label style={labelStyle}>Tratamiento</label>
              <textarea
                rows={2}
                value={draft.treatment ?? ''}
                onChange={(e) => onFieldChange('treatment', e.target.value)}
                style={{ ...textareaStyle, boxSizing: 'border-box' }}
                placeholder="Tratamiento…"
              />
            </div>
            <div>
              <label style={labelStyle}>Pronóstico</label>
              <textarea
                rows={2}
                value={draft.prognosis ?? ''}
                onChange={(e) => onFieldChange('prognosis', e.target.value)}
                style={{ ...textareaStyle, boxSizing: 'border-box' }}
                placeholder="Pronóstico…"
              />
            </div>
            <div>
              <label style={labelStyle}>Notas</label>
              <textarea
                rows={2}
                value={draft.notes ?? ''}
                onChange={(e) => onFieldChange('notes', e.target.value)}
                style={{ ...textareaStyle, boxSizing: 'border-box' }}
                placeholder="Notas adicionales…"
              />
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label style={{ ...labelStyle, marginBottom: 0 }}>Medicación</label>
                <button
                  onClick={onAddMed}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--vp-brand)',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Plus size={12} /> Añadir
                </button>
              </div>
              {draft.medications.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, color: '#cbd5e1' }}>Sin medicación en el borrador.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {draft.medications.map((med, i) => (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        background: '#fafafa',
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid #f1f5f9',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          value={med.name}
                          onChange={(e) => onMedChange(i, 'name', e.target.value)}
                          placeholder="Nombre del medicamento"
                          style={{
                            ...textareaStyle,
                            flex: 2,
                            resize: 'none',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        />
                        <input
                          value={med.dose}
                          onChange={(e) => onMedChange(i, 'dose', e.target.value)}
                          placeholder="Dosis (ej. 1 comp)"
                          style={{
                            ...textareaStyle,
                            flex: 1,
                            resize: 'none',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        />
                        <button
                          onClick={() => onRemoveMed(i)}
                          title="Eliminar medicamento"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            padding: 4,
                            flexShrink: 0,
                          }}
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <select
                          value={med.route}
                          onChange={(e) => onMedChange(i, 'route', e.target.value)}
                          style={{ ...textareaStyle, flex: 1, padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                        >
                          <option value="">Vía —</option>
                          {MED_ROUTES.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                        <input
                          value={med.frequency}
                          onChange={(e) => onMedChange(i, 'frequency', e.target.value)}
                          placeholder="Frecuencia (ej. c/12h)"
                          style={{
                            ...textareaStyle,
                            flex: 1,
                            resize: 'none',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        />
                        <input
                          value={med.duration}
                          onChange={(e) => onMedChange(i, 'duration', e.target.value)}
                          placeholder="Duración (ej. 7 días)"
                          style={{
                            ...textareaStyle,
                            flex: 1,
                            resize: 'none',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                <label style={{ ...labelStyle, marginBottom: 0 }}>Vacunas</label>
                <button
                  onClick={onAddVaccine}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: 'var(--vp-brand)',
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Plus size={12} /> Añadir
                </button>
              </div>
              {draft.vaccines.length === 0 ? (
                <p style={{ margin: 0, fontSize: 12, color: '#cbd5e1' }}>Sin vacunas en el borrador.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {draft.vaccines.map((vac, i) => (
                    <div
                      key={i}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        background: '#fafafa',
                        padding: 10,
                        borderRadius: 8,
                        border: '1px solid #f1f5f9',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          value={vac.name}
                          onChange={(e) => onVaccineChange(i, 'name', e.target.value)}
                          placeholder="Nombre de la vacuna"
                          style={{
                            ...textareaStyle,
                            flex: 2,
                            resize: 'none',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        />
                        <input
                          value={vac.lot}
                          onChange={(e) => onVaccineChange(i, 'lot', e.target.value)}
                          placeholder="Lote"
                          style={{
                            ...textareaStyle,
                            flex: 1,
                            resize: 'none',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        />
                        <button
                          onClick={() => onRemoveVaccine(i)}
                          title="Eliminar vacuna"
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#ef4444',
                            cursor: 'pointer',
                            padding: 4,
                            flexShrink: 0,
                          }}
                        >
                          <X size={15} />
                        </button>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                        <select
                          value={vac.dose_type}
                          title="Tipo de dosis"
                          onChange={(e) => onVaccineChange(i, 'dose_type', e.target.value)}
                          style={{
                            ...textareaStyle,
                            flex: '1 1 110px',
                            padding: '6px 8px',
                            minWidth: 0,
                            boxSizing: 'border-box',
                          }}
                        >
                          <option value="">Tipo dosis —</option>
                          {DOSE_TYPES.map((dt) => (
                            <option key={dt} value={dt}>
                              {DOSE_TYPE_LABELS[dt]}
                            </option>
                          ))}
                        </select>
                        <div style={{ flex: '1 1 120px', minWidth: 0 }}>
                          <label style={{ fontSize: 9, color: '#94a3b8', display: 'block', marginBottom: 1 }}>
                            Vencimiento
                          </label>
                          <input
                            type="date"
                            title="Fecha de vencimiento"
                            value={vac.expiration_date}
                            onChange={(e) => onVaccineChange(i, 'expiration_date', e.target.value)}
                            style={{
                              ...textareaStyle,
                              width: '100%',
                              padding: '4px 6px',
                              minWidth: 0,
                              boxSizing: 'border-box',
                            }}
                          />
                        </div>
                        <div style={{ flex: '1 1 120px', minWidth: 0 }}>
                          <label style={{ fontSize: 9, color: '#94a3b8', display: 'block', marginBottom: 1 }}>
                            Próxima dosis
                          </label>
                          <input
                            type="date"
                            title="Próxima dosis"
                            value={vac.next_date}
                            onChange={(e) => onVaccineChange(i, 'next_date', e.target.value)}
                            style={{
                              ...textareaStyle,
                              width: '100%',
                              padding: '4px 6px',
                              minWidth: 0,
                              boxSizing: 'border-box',
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 12 }}>
              <button
                onClick={() => setShowExam((v) => !v)}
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
                <span style={{ ...labelStyle, marginBottom: 0 }}>Exploración física y otros datos (generado por IA)</span>
                {showExam ? <ChevronUp size={14} color="#94a3b8" /> : <ChevronDown size={14} color="#94a3b8" />}
              </button>
              {showExam && draft && (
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
