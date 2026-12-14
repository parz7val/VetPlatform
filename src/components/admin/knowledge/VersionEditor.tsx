'use client'

import { Loader2 } from 'lucide-react'
import type { VersionForm } from '@/types/knowledge'
import { inputClass, labelClass } from './utils'

interface VersionEditorProps {
  isNew: boolean
  form: VersionForm
  onChange: (next: VersionForm) => void
  onSave: () => void
  onCancel: () => void
  busy: boolean
}

export default function VersionEditor({ isNew, form, onChange, onSave, onCancel, busy }: VersionEditorProps) {
  const set = (field: keyof VersionForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onChange({ ...form, [field]: e.target.value })

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <h3 className="mb-4 text-sm font-bold text-slate-900">{isNew ? 'Nuevo borrador' : 'Editar borrador'}</h3>
      <div className="flex flex-col gap-4">
        <div>
          <label htmlFor="edit-title" className={labelClass}>Título *</label>
          <input id="edit-title" className={inputClass} value={form.title} onChange={set('title')} />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-summary" className={labelClass}>Resumen</label>
            <input id="edit-summary" className={inputClass} value={form.summary} onChange={set('summary')} />
          </div>
          <div>
            <label htmlFor="edit-source" className={labelClass}>URL de origen</label>
            <input id="edit-source" type="url" className={inputClass} value={form.source_url} onChange={set('source_url')} />
          </div>
        </div>
        <div>
          <label htmlFor="edit-content" className={labelClass}>Contenido *</label>
          <textarea id="edit-content" rows={14} className={`${inputClass} resize-y font-mono text-[13px] leading-relaxed`} value={form.content} onChange={set('content')} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancelar
          </button>
          <button type="button" onClick={onSave} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-vp-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-vp-coral-dark disabled:opacity-50">
            {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Guardar borrador
          </button>
        </div>
      </div>
    </div>
  )
}
