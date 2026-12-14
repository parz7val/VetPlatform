'use client'

import { Loader2, Search } from 'lucide-react'
import { ARTICLE_STATUSES } from '@/lib/knowledge/constants'
import type { ArticleListItem, ArticleStatusFilter } from '@/types/knowledge'
import StatusBadge from './StatusBadge'
import { STATUS_META, inputClass } from './utils'

const STATUS_FILTERS: { value: ArticleStatusFilter; label: string }[] = [
  { value: '', label: 'Todos' },
  ...ARTICLE_STATUSES.map((s) => ({ value: s, label: STATUS_META[s].label })),
]

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })

interface ArticleListPanelProps {
  articles: ArticleListItem[]
  loading: boolean
  search: string
  onSearchChange: (value: string) => void
  statusFilter: ArticleStatusFilter
  onStatusFilterChange: (value: ArticleStatusFilter) => void
  selectedId: string | null
  onSelect: (id: string) => void
}

export default function ArticleListPanel({
  articles,
  loading,
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  selectedId,
  onSelect,
}: ArticleListPanelProps) {
  return (
    <section aria-label="Listado de artículos" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3">
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar por título…"
            aria-label="Buscar artículos por título"
            className={`${inputClass} pl-9`}
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.value
            return (
              <button
                key={f.value || 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => onStatusFilterChange(f.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active ? 'bg-vp-coral text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {f.label}
              </button>
            )
          })}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {loading && (
          <div className="flex items-center gap-2 px-1 py-3 text-sm text-slate-400">
            <Loader2 size={14} className="animate-spin" aria-hidden="true" /> Cargando…
          </div>
        )}
        {!loading && articles.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No hay artículos que coincidan.
          </div>
        )}
        {articles.map((article) => {
          const active = article.id === selectedId
          return (
            <button
              key={article.id}
              type="button"
              onClick={() => onSelect(article.id)}
              aria-current={active ? 'true' : undefined}
              className={`flex flex-col gap-1.5 rounded-2xl border p-3.5 text-left transition ${
                active ? 'border-vp-coral bg-vp-coral-soft' : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="line-clamp-2 text-sm font-semibold text-slate-800">{article.title}</span>
                <StatusBadge status={article.status} />
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-500">{article.category}</span>
                <span>· {formatDate(article.updated_at)}</span>
              </div>
            </button>
          )
        })}
      </div>
    </section>
  )
}
