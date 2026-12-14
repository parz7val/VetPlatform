'use client'

import React from 'react'
import { Plus, FileText, Trash2, Eye } from 'lucide-react'
import { formatDate } from '@/lib/pet-profile/vitals-calculator'

interface PetDocumentsTabProps {
  filteredDocs: any[]
  docTab: string
  setDocTab: (tab: any) => void
  setShowUploadModal: (val: boolean) => void
  setUploadType: (type: 'photo' | 'document') => void
  handleDeleteFile: (id: string, type: 'photo' | 'document') => void
}

export default function PetDocumentsTab({
  filteredDocs,
  docTab,
  setDocTab,
  setShowUploadModal,
  setUploadType,
  handleDeleteFile,
}: PetDocumentsTabProps) {
  return (
    <div className="bg-white rounded-3xl border border-slate-200/70 p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-6 rounded-full bg-vp-coral" />
          <h2 className="text-base font-bold text-slate-800 display-font">Documentos clínicos</h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl gap-0.5 border border-slate-200/40 overflow-x-auto">
            {[
              { key: 'todos', label: 'Todos' },
              { key: 'informes', label: 'Informes' },
              { key: 'analisis', label: 'Análisis' },
              { key: 'imagenes', label: 'Imágenes' },
              { key: 'consentimientos', label: 'Consentimientos' },
            ].map(t => (
              <button
                key={t.key}
                onClick={() => setDocTab(t.key)}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                  docTab === t.key ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              setUploadType('document')
              setShowUploadModal(true)
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] cursor-pointer shrink-0"
            style={{ background: 'var(--vp-coral)' }}
          >
            <Plus size={13} strokeWidth={2.5} />
            <span>Adjuntar documento</span>
          </button>
        </div>
      </div>

      <div className="divide-y divide-slate-100">
        {filteredDocs.length > 0 ? (
          filteredDocs.map((doc) => (
            <div 
              key={doc.id} 
              onClick={() => doc.publicUrl && window.open(doc.publicUrl, '_blank')}
              className={`py-3.5 flex items-center justify-between gap-4 group hover:bg-slate-50/60 px-3 rounded-2xl transition-colors ${
                doc.publicUrl ? 'cursor-pointer' : ''
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-slate-100 text-slate-500 group-hover:bg-vp-coral-soft group-hover:text-vp-coral transition-colors">
                  <FileText size={18} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{doc.file_name || doc.notes}</p>
                  <p className="text-[10px] text-slate-400 mt-0.5">
                    {doc.category || 'Documento'} · {formatDate(doc.created_at || '2026-04-15')}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                {doc.publicUrl && (
                  <a
                    href={doc.publicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                    title="Ver documento"
                  >
                    <Eye size={13} />
                  </a>
                )}
                <button
                  onClick={() => handleDeleteFile(doc.id, 'document')}
                  className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  title="Eliminar"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>
          ))
        ) : (
          <p className="text-xs text-slate-400 py-12 text-center">No hay documentos cargados en esta categoría.</p>
        )}
      </div>
    </div>
  )
}
