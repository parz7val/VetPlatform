'use client'

import { Loader2 } from 'lucide-react'
import { KB_CATEGORY_SUGGESTIONS } from '@/lib/knowledge/constants'
import type { ArticleCreateFormState } from '@/types/knowledge'
import { inputClass, labelClass } from './utils'

interface ArticleCreateFormProps {
  form: ArticleCreateFormState
  onChange: (next: ArticleCreateFormState) => void
  onSubmit: () => void
  onCancel: () => void
  busy: boolean
}

export default function ArticleCreateForm({ form, onChange, onSubmit, onCancel, busy }: ArticleCreateFormProps) {
  const set = (field: keyof ArticleCreateFormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onChange({ ...form, [field]: e.target.value })

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="mb-5 text-lg font-bold text-slate-900">Nuevo artículo</h2>
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-title" className={labelClass}>Título *</label>
            <input id="new-title" className={inputClass} value={form.title} onChange={set('title')} />
          </div>
          <div>
            <label htmlFor="new-slug" className={labelClass}>Slug (opcional)</label>
            <input id="new-slug" className={inputClass} placeholder="se-genera-del-titulo" value={form.slug} onChange={set('slug')} />
          </div>
        </div>
        <div>
          <label htmlFor="new-category" className={labelClass}>Categoría *</label>
          <input id="new-category" list="kb-categories" className={inputClass} value={form.category} onChange={set('category')} />
          <datalist id="kb-categories">
            {KB_CATEGORY_SUGGESTIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
        <div>
          <label htmlFor="new-summary" className={labelClass}>Resumen (opcional)</label>
          <input id="new-summary" className={inputClass} value={form.summary} onChange={set('summary')} />
        </div>
        <div>
          <label htmlFor="new-source" className={labelClass}>URL de origen (opcional)</label>
          <input id="new-source" type="url" className={inputClass} placeholder="https://…" value={form.source_url} onChange={set('source_url')} />
        </div>
        <div>
          <label htmlFor="new-content" className={labelClass}>Contenido *</label>
          <textarea id="new-content" rows={12} className={`${inputClass} resize-y font-mono text-[13px] leading-relaxed`} value={form.content} onChange={set('content')} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50">
            Cancelar
          </button>
          <button type="button" onClick={onSubmit} disabled={busy} className="inline-flex items-center gap-2 rounded-xl bg-vp-coral px-5 py-2.5 text-sm font-semibold text-white hover:bg-vp-coral-dark disabled:opacity-50">
            {busy && <Loader2 size={14} className="animate-spin" aria-hidden="true" />}
            Crear borrador
          </button>
        </div>
      </div>
    </div>
  )
}
