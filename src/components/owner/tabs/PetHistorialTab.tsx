'use client'

import { useState } from 'react'
import { Calendar, ClipboardList, ExternalLink, Share2 } from 'lucide-react'
import type { RecordWithVet } from '@/types'
import { EmptyState } from '@/components/ui/empty-state'

export default function HistorialTab({ records }: { records: RecordWithVet[] }) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  // Sólo consultas (medical_records) ordenadas por fecha descendente
  const timeline = [...records].sort((a, b) => (b.visit_date || '').localeCompare(a.visit_date || ''))

  return (
    <>
      <p className="vp-label mb-3 mx-[2px]">Consultas médicas</p>
      
      {timeline.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin consultas registradas"
          description="Aún no hay registros médicos o consultas para esta mascota."
          variant="dashed"
        />
      ) : (
        timeline.map(item => (
          <div key={item.id} className="bg-vp-white rounded-2xl p-4 mb-3 border border-vp-border shadow-sm">
            <div className="flex justify-between items-center mb-2">
              <span className="text-[11px] font-bold text-vp-muted uppercase tracking-widest">
                {item.visit_date ? new Date(item.visit_date.includes('T') ? item.visit_date : `${item.visit_date}T12:00:00`).toLocaleDateString('es-ES', { day:'numeric', month:'short', year:'numeric' }) : '—'}
              </span>
              {item.profiles && (
                <span className="text-[11px] font-bold text-vp-ink bg-vp-surface p-[3px_8px] rounded-md">
                  Dr/a. {item.profiles.full_name?.split(' ')[0]}
                </span>
              )}
            </div>
            
            <p className="text-[15px] font-bold text-vp-ink m-[0_0_6px]">{item.reason}</p>
            
            {item.diagnosis && <p className="text-[13px] text-vp-muted m-[0_0_4px] leading-snug"><strong>Diagnóstico:</strong> {item.diagnosis}</p>}
            {item.treatment && <p className="text-[13px] text-vp-muted m-[0_0_4px] leading-snug"><strong>Tratamiento:</strong> {item.treatment}</p>}
            
            {item.next_visit && (
              <p className="inline-flex items-center gap-1.5 bg-vp-warning text-vp-warning-fg text-[11px] font-bold p-[4px_10px] rounded-lg mt-2 m-0">
                <Calendar size={12} strokeWidth={2} />
                Próxima cita sugerida: {new Date(item.next_visit.split('T')[0] + 'T12:00:00').toLocaleDateString('es-ES', { day:'numeric', month:'long' })}
              </p>
            )}

            {/* Actions for Detail and Share */}
            <div className="flex items-center gap-4 border-t border-slate-100 pt-3.5 mt-3.5 justify-end">
              <a 
                href={`/vet/informes/${item.id}`} 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 font-bold transition-colors no-underline"
              >
                <ExternalLink size={13} />
                Ver Detalle
              </a>
              
              <button
                onClick={() => {
                  const shareUrl = `${window.location.origin}/vet/informes/${item.id}`;
                  if (typeof navigator !== 'undefined' && (navigator as any).share) {
                    (navigator as any).share({
                      title: `Informe Clínico - ${item.reason}`,
                      text: `Diagnóstico de consulta de ${item.reason}`,
                      url: shareUrl
                    }).catch(() => {});
                  } else {
                    navigator.clipboard.writeText(shareUrl)
                      .then(() => {
                        setCopiedId(item.id);
                        setTimeout(() => setCopiedId(null), 2000);
                      })
                      .catch(() => {});
                  }
                }}
                className="inline-flex items-center gap-1 text-xs text-vp-coral hover:text-vp-coral-dark font-bold transition-colors border-none bg-transparent cursor-pointer"
              >
                <Share2 size={13} />
                {copiedId === item.id ? '¡Enlace Copiado!' : 'Compartir'}
              </button>
            </div>
          </div>
        ))
      )}
    </>
  )
}
