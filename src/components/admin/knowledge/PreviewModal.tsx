'use client'

import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { VersionFull } from '@/types/knowledge'
import StatusBadge from './StatusBadge'
import { isSafeHttpUrl } from '@/lib/security/url-safety'

interface PreviewModalProps {
  version: VersionFull
  onClose: () => void
}

export default function PreviewModal({ version, onClose }: PreviewModalProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Vista previa: ${version.title}`}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2">
              <StatusBadge status={version.status} />
              <span className="text-xs text-slate-400">v{version.version}</span>
            </div>
            <h2 className="text-lg font-bold text-slate-900">{version.title}</h2>
            {version.summary && <p className="mt-1 text-sm text-slate-500">{version.summary}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar vista previa" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">
          <article className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{version.content}</article>
          {version.source_url && (
            <p className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-400">
              Fuente:{' '}
              {isSafeHttpUrl(version.source_url) ? (
                <a href={version.source_url} target="_blank" rel="noopener noreferrer" className="text-slate-600 underline">
                  {version.source_url}
                </a>
              ) : (
                <span className="text-slate-600">{version.source_url}</span>
              )}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
