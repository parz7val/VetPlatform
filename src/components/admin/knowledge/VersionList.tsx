'use client'

import { Eye, Pencil, RefreshCw, Send } from 'lucide-react'
import type { VersionSummary } from '@/types/knowledge'
import StatusBadge from './StatusBadge'

interface VersionListProps {
  versions: VersionSummary[]
  busy: boolean
  onPreview: (version: VersionSummary) => void
  onEdit: (version: VersionSummary) => void
  onIngest: (version: VersionSummary) => void
  onPublish: (version: VersionSummary) => void
}

export default function VersionList({ versions, busy, onPreview, onEdit, onIngest, onPublish }: VersionListProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-5 py-3">
        <h3 className="text-sm font-bold text-slate-900">Versiones</h3>
      </div>
      <ul className="divide-y divide-slate-100">
        {versions.map((version) => (
          <li key={version.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold text-slate-800">v{version.version}</span>
                <StatusBadge status={version.status} />
                {typeof version.chunk_count === 'number' && (
                  <span className="text-xs text-slate-400">{version.chunk_count} chunks</span>
                )}
              </div>
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">{version.title}</p>
              {version.embedding_model && (
                <p className="mt-0.5 text-[11px] text-slate-400">modelo: {version.embedding_model}</p>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => onPreview(version)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Eye size={14} aria-hidden="true" /> Previsualizar
              </button>
              {version.status === 'draft' && (
                <>
                  <button type="button" onClick={() => onEdit(version)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                    <Pencil size={14} aria-hidden="true" /> Editar
                  </button>
                  <button type="button" onClick={() => onIngest(version)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                    <RefreshCw size={14} aria-hidden="true" /> Ingerir
                  </button>
                  <button type="button" onClick={() => onPublish(version)} disabled={busy} className="inline-flex items-center gap-1.5 rounded-lg bg-vp-coral px-3 py-1.5 text-xs font-semibold text-white hover:bg-vp-coral-dark disabled:opacity-50">
                    <Send size={14} aria-hidden="true" /> Publicar
                  </button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
