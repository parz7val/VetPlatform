'use client'

import React from 'react'
import { Plus, X } from 'lucide-react'
import { MED_ROUTES, type DraftMedication } from '@/lib/consultation-draft/contract'
import { informeLabelStyle, informeTextareaStyle } from './informeStyles'
import { VpSelect } from '@/components/shared/VpSelect'

interface DraftMedicationsEditorProps {
  medications: DraftMedication[]
  onAdd: () => void
  onChange: (index: number, field: keyof DraftMedication, value: string) => void
  onRemove: (index: number) => void
}

export function DraftMedicationsEditor({
  medications,
  onAdd,
  onChange,
  onRemove,
}: DraftMedicationsEditorProps) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <label style={{ ...informeLabelStyle, marginBottom: 0 }}>Medicación</label>
        <button
          onClick={onAdd}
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
      {medications.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12, color: '#cbd5e1' }}>Sin medicación en el borrador.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {medications.map((med, i) => (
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
                  onChange={(e) => onChange(i, 'name', e.target.value)}
                  placeholder="Nombre del medicamento"
                  style={{ ...informeTextareaStyle, flex: 2, resize: 'none', padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                />
                <input
                  value={med.dose}
                  onChange={(e) => onChange(i, 'dose', e.target.value)}
                  placeholder="Dosis (ej. 1 comp)"
                  style={{ ...informeTextareaStyle, flex: 1, resize: 'none', padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                />
                <button
                  onClick={() => onRemove(i)}
                  title="Eliminar medicamento"
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4, flexShrink: 0 }}
                >
                  <X size={15} />
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <VpSelect
                    value={med.route}
                    onChange={(v) => onChange(i, 'route', v)}
                    placeholder="Vía —"
                    size="sm"
                    options={[
                      { value: '', label: 'Vía —' },
                      ...MED_ROUTES.map((r) => ({ value: r, label: r })),
                    ]}
                  />
                </div>
                <input
                  value={med.frequency}
                  onChange={(e) => onChange(i, 'frequency', e.target.value)}
                  placeholder="Frecuencia (ej. c/12h)"
                  style={{ ...informeTextareaStyle, flex: 1, resize: 'none', padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                />
                <input
                  value={med.duration}
                  onChange={(e) => onChange(i, 'duration', e.target.value)}
                  placeholder="Duración (ej. 7 días)"
                  style={{ ...informeTextareaStyle, flex: 1, resize: 'none', padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
