'use client'

import React from 'react'
import { Plus, X } from 'lucide-react'
import { DOSE_TYPES, type DraftVaccine } from '@/lib/consultation-draft/contract'
import { DOSE_TYPE_LABELS, informeLabelStyle, informeTextareaStyle } from './informeStyles'
import { VpSelect } from '@/components/shared/VpSelect'

interface DraftVaccinesEditorProps {
  vaccines: DraftVaccine[]
  onAdd: () => void
  onChange: (index: number, field: keyof DraftVaccine, value: string) => void
  onRemove: (index: number) => void
}

export function DraftVaccinesEditor({
  vaccines,
  onAdd,
  onChange,
  onRemove,
}: DraftVaccinesEditorProps) {
  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
        <label style={{ ...informeLabelStyle, marginBottom: 0 }}>Vacunas</label>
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
      {vaccines.length === 0 ? (
        <p style={{ margin: 0, fontSize: 12, color: '#cbd5e1' }}>Sin vacunas en el borrador.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {vaccines.map((vac, i) => (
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
                  onChange={(e) => onChange(i, 'name', e.target.value)}
                  placeholder="Nombre de la vacuna"
                  style={{ ...informeTextareaStyle, flex: 2, resize: 'none', padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                />
                <input
                  value={vac.lot}
                  onChange={(e) => onChange(i, 'lot', e.target.value)}
                  placeholder="Lote"
                  style={{ ...informeTextareaStyle, flex: 1, resize: 'none', padding: '6px 8px', minWidth: 0, boxSizing: 'border-box' }}
                />
                <button
                  onClick={() => onRemove(i)}
                  title="Eliminar vacuna"
                  style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: 4, flexShrink: 0 }}
                >
                  <X size={15} />
                </button>
              </div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                <div style={{ flex: '1 1 130px', minWidth: 0 }}>
                  <VpSelect
                    value={vac.dose_type}
                    onChange={(v) => onChange(i, 'dose_type', v)}
                    placeholder="Tipo dosis —"
                    size="sm"
                    options={[
                      { value: '', label: 'Tipo dosis —' },
                      ...DOSE_TYPES.map((dt) => ({ value: dt, label: DOSE_TYPE_LABELS[dt] })),
                    ]}
                  />
                </div>
                <div style={{ flex: '1 1 120px', minWidth: 0 }}>
                  <label style={{ fontSize: 9, color: '#94a3b8', display: 'block', marginBottom: 1 }}>
                    Vencimiento
                  </label>
                  <input
                    type="date"
                    title="Fecha de vencimiento"
                    value={vac.expiration_date}
                    onChange={(e) => onChange(i, 'expiration_date', e.target.value)}
                    style={{ ...informeTextareaStyle, width: '100%', padding: '4px 6px', minWidth: 0, boxSizing: 'border-box' }}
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
                    onChange={(e) => onChange(i, 'next_date', e.target.value)}
                    style={{ ...informeTextareaStyle, width: '100%', padding: '4px 6px', minWidth: 0, boxSizing: 'border-box' }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
