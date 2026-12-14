'use client'

import React from 'react'
import { Info, FileText, Plus, AlertCircle, Calendar, Pill } from 'lucide-react'
import type { WidgetRecetaProps } from '../types'

export function WidgetReceta({
  isMobile,
  prescriptions,
  prescriptionError,
  loadPrescriptions,
  onOpenCreate,
  onSelectPrescription,
}: WidgetRecetaProps) {
  return (
    <div
      style={{
        padding: 14,
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
        height: '100%',
        boxSizing: 'border-box',
      }}
    >
      {/* Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <h3
          style={{
            margin: 0,
            fontSize: 12,
            fontWeight: 700,
            color: 'var(--vp-brand)',
            letterSpacing: 0.5,
          }}
        >
          4. RECETA ELECTRÓNICA
        </h3>
        <Info size={14} color="#94a3b8" />
      </div>

      <div
        style={{
          display: 'flex',
          flexDirection: isMobile ? 'column' : 'row',
          gap: 12,
          flex: 1,
          minHeight: 0,
        }}
      >
        {/* ── Create Card ── */}
        <div
          style={{
            flex: isMobile ? 'none' : '0 0 280px',
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            padding: 12,
            background: '#fafafa',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            boxSizing: 'border-box',
            justifyContent: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 8,
                background: '#fff',
                border: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--vp-brand)',
                position: 'relative',
                flexShrink: 0,
              }}
            >
              <FileText size={18} />
              <div
                style={{
                  position: 'absolute',
                  bottom: -3,
                  right: -3,
                  background: 'var(--vp-brand)',
                  color: '#fff',
                  borderRadius: '50%',
                  width: 12,
                  height: 12,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Plus size={8} />
              </div>
            </div>
            <div style={{ minWidth: 0 }}>
              <h4
                style={{
                  margin: 0,
                  fontSize: 12,
                  color: 'var(--vp-ink)',
                  fontWeight: 700,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                Nueva receta
              </h4>
              <p
                style={{
                  margin: 0,
                  fontSize: 11,
                  color: '#64748b',
                  marginTop: 1,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                Crear receta digital para la consulta
              </p>
            </div>
          </div>
          <button
            onClick={onOpenCreate}
            style={{
              width: '100%',
              padding: '8px 0',
              background: 'var(--vp-brand)',
              color: '#fff',
              border: 'none',
              borderRadius: 7,
              fontSize: 12,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Plus size={14} /> Nueva receta
          </button>
        </div>

        {/* ── List Card ── */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            minHeight: 0,
            border: '1px solid #e2e8f0',
            borderRadius: 10,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            background: '#fff',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
              flexShrink: 0,
            }}
          >
            <h4 style={{ margin: 0, fontSize: 12, color: 'var(--vp-ink)', fontWeight: 700 }}>Recetas emitidas</h4>
            <span
              style={{
                fontSize: 11,
                background: '#f1f5f9',
                padding: '1px 7px',
                borderRadius: 10,
                color: '#475569',
                fontWeight: 600,
              }}
            >
              {prescriptions.length}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              alignContent: 'flex-start',
            }}
          >
            {prescriptionError ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%' }}>
                <AlertCircle size={16} color="#ef4444" />
                <p style={{ margin: 0, fontSize: 12, color: '#ef4444', fontWeight: 600, overflowWrap: 'break-word' }}>
                  {prescriptionError}
                </p>
                <button
                  onClick={loadPrescriptions}
                  style={{
                    padding: '3px 10px',
                    background: '#fff',
                    border: '1px solid #fca5a5',
                    color: '#ef4444',
                    borderRadius: 6,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Reintentar
                </button>
              </div>
            ) : prescriptions.length === 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', padding: '4px 0' }}>
                <Calendar size={15} color="#cbd5e1" />
                <p style={{ margin: 0, fontSize: 12, color: '#94a3b8' }}>Aún no hay recetas para esta consulta.</p>
              </div>
            ) : (
              prescriptions.map((pres) => (
                <div
                  key={pres.id}
                  onClick={() => onSelectPrescription(pres)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 10px',
                    background: '#fafafa',
                    border: '1px solid #e2e8f0',
                    borderRadius: 8,
                    cursor: 'pointer',
                    flexShrink: 0,
                    transition: 'border-color 0.15s',
                  }}
                  onMouseOver={(e) => {
                    e.currentTarget.style.borderColor = 'var(--vp-brand)'
                  }}
                  onMouseOut={(e) => {
                    e.currentTarget.style.borderColor = '#e2e8f0'
                  }}
                >
                  <Pill size={14} color="var(--vp-brand)" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: '#334155', whiteSpace: 'nowrap' }}>
                      {pres.medications?.length || 0} medicamentos
                    </p>
                    <p style={{ margin: 0, fontSize: 10, color: '#94a3b8', fontVariantNumeric: 'tabular-nums' }}>
                      {new Date(pres.created_at).toLocaleTimeString('es-ES', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
