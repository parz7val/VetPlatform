'use client'

import React from 'react'
import { X, Pill, FileText, ExternalLink } from 'lucide-react'

interface ViewPrescriptionModalProps {
  isOpen: boolean
  onClose: () => void
  prescription: any
}

export default function ViewPrescriptionModal({
  isOpen,
  onClose,
  prescription
}: ViewPrescriptionModalProps) {
  if (!isOpen || !prescription) return null

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(4px)'
    }}>
      <div style={{
        background: '#fff', borderRadius: 16, width: '100%', maxWidth: 500,
        maxHeight: '90vh', display: 'flex', flexDirection: 'column',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)'
      }}>
        
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '20px 24px', borderBottom: '1px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--vp-brand)' }}>
              <FileText size={20} />
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--vp-ink)' }}>Detalles de la Receta</h2>
              <p style={{ margin: 0, fontSize: 13, color: '#64748b', marginTop: 2 }}>
                {new Date(prescription.created_at).toLocaleString('es-ES', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}>
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: 24, overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {prescription.medications?.map((med: any, index: number) => (
              <div key={index} style={{ padding: 16, border: '1px solid #e2e8f0', borderRadius: 12, background: '#f8fafc' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Pill size={16} color="var(--vp-brand)" />
                  <span style={{ fontSize: 14, fontWeight: 700, color: '#334155' }}>{med.name}</span>
                </div>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginLeft: 24 }}>
                  {med.dose && (
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>Dosis</span>
                      <p style={{ margin: 0, fontSize: 13, color: '#475569', fontWeight: 500 }}>{med.dose}</p>
                    </div>
                  )}
                  {med.frequency && (
                    <div>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>Frecuencia</span>
                      <p style={{ margin: 0, fontSize: 13, color: '#475569', fontWeight: 500 }}>{med.frequency}</p>
                    </div>
                  )}
                  {med.duration && (
                    <div style={{ gridColumn: '1 / span 2' }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#94a3b8', textTransform: 'uppercase' }}>Duración</span>
                      <p style={{ margin: 0, fontSize: 13, color: '#475569', fontWeight: 500 }}>{med.duration}</p>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {prescription.general_notes && (
              <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 16, marginTop: 4 }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#475569', display: 'block', marginBottom: 8 }}>Notas Generales</span>
                <p style={{ margin: 0, fontSize: 13, color: '#64748b', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {prescription.general_notes}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div style={{ padding: '16px 24px', borderTop: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottomLeftRadius: 16, borderBottomRightRadius: 16 }}>
          <a
            href={`/rx/${prescription.id}`}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '8px 16px', background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8,
              fontSize: 13, fontWeight: 600, color: '#334155', textDecoration: 'none',
              display: 'inline-flex', alignItems: 'center', gap: 6
            }}
          >
            <ExternalLink size={14} />
            Ver / Imprimir Receta
          </a>
          <button 
            onClick={onClose}
            style={{ padding: '8px 24px', background: 'var(--vp-coral)', border: 'none', borderRadius: 8, fontSize: 14, fontWeight: 600, color: '#fff', cursor: 'pointer' }}
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  )
}
