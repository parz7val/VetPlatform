import type { ArticleStatus, VersionStatus } from '@/lib/knowledge/constants'
import type { ArticleCreateFormState, VersionForm } from '@/types/knowledge'

export const STATUS_META: Record<ArticleStatus | VersionStatus, { label: string; className: string }> = {
  draft: { label: 'Borrador', className: 'bg-amber-50 text-amber-700 ring-amber-600/20' },
  published: { label: 'Publicado', className: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20' },
  retired: { label: 'Retirado', className: 'bg-slate-100 text-slate-600 ring-slate-500/20' },
}

export const inputClass =
  'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-800 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-900/5'
export const labelClass = 'mb-1 block text-xs font-semibold text-slate-500'

export const emptyVersionForm: VersionForm = { title: '', content: '', summary: '', source_url: '' }

export const emptyCreateForm: ArticleCreateFormState = {
  title: '',
  slug: '',
  category: 'general',
  summary: '',
  source_url: '',
  content: '',
}
