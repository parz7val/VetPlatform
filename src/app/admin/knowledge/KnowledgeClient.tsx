'use client'

import { useMemo, useState } from 'react'
import { AlertCircle, Archive, BookOpen, CheckCircle2, FileText, Loader2, Plus, Trash2 } from 'lucide-react'
import type { ArticleCreateFormState, ArticleListItem, VersionForm, VersionSummary } from '@/types/knowledge'
import ArticleCreateForm from '@/components/admin/knowledge/ArticleCreateForm'
import ArticleListPanel from '@/components/admin/knowledge/ArticleListPanel'
import PreviewModal from '@/components/admin/knowledge/PreviewModal'
import StatusBadge from '@/components/admin/knowledge/StatusBadge'
import VersionEditor from '@/components/admin/knowledge/VersionEditor'
import VersionList from '@/components/admin/knowledge/VersionList'
import { emptyCreateForm } from '@/components/admin/knowledge/utils'
import { useKnowledgeActions } from '@/hooks/useKnowledgeActions'
import { useKnowledgeArticles } from '@/hooks/useKnowledgeArticles'

export default function KnowledgeClient({ initialArticles }: { initialArticles: ArticleListItem[] }) {
  const {
    articles,
    search,
    setSearch,
    statusFilter,
    setStatusFilter,
    listLoading,
    loadError,
    detail,
    setDetail,
    detailLoading,
    selectArticle,
    reloadArticles,
    reloadDetail,
    cancelDetail,
  } = useKnowledgeArticles(initialArticles)

  const [mode, setMode] = useState<'welcome' | 'create' | 'detail'>('welcome')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [createForm, setCreateForm] = useState<ArticleCreateFormState>(emptyCreateForm)
  const [editor, setEditor] = useState<{ versionId: string | null; form: VersionForm } | null>(null)

  const actions = useKnowledgeActions({
    detail,
    setDetail,
    reloadArticles,
    reloadDetail,
    cancelDetail,
    onCreated: (id) => handleSelect(id),
  })

  const draftVersion = useMemo(() => detail?.versions.find((v) => v.status === 'draft') ?? null, [detail])

  const handleSelect = (id: string) => {
    actions.cancelPending()
    actions.clearMessages()
    setSelectedId(id)
    setMode('detail')
    setEditor(null)
    void selectArticle(id)
  }

  const handleSubmitCreate = async () => {
    const ok = await actions.createArticle({
      title: createForm.title,
      slug: createForm.slug.trim() || undefined,
      category: createForm.category,
      content: createForm.content,
      summary: createForm.summary,
      source_url: createForm.source_url,
    })
    if (ok) setCreateForm({ ...emptyCreateForm })
  }

  const handleEditDraft = async (version: VersionSummary) => {
    const form = await actions.fetchVersionForm(version)
    if (form) setEditor({ versionId: version.id, form })
  }

  const handleNewDraft = async () => {
    const form = await actions.requestNewDraftForm()
    if (form) setEditor({ versionId: null, form })
  }

  const handleDeleteDraft = async () => {
    const ok = await actions.deleteDraft()
    if (ok) {
      setSelectedId(null)
      setMode('welcome')
    }
  }

  const startCreate = () => {
    actions.cancelPending()
    actions.clearMessages()
    cancelDetail()
    setMode('create')
    setSelectedId(null)
    setDetail(null)
    setEditor(null)
  }

  const banner = actions.error || loadError
    ? { text: actions.error || loadError, tone: 'error' as const }
    : actions.success
      ? { text: actions.success, tone: 'success' as const }
      : null

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-2xl font-bold text-slate-900">
            <BookOpen size={24} className="text-slate-700" aria-hidden="true" />
            Base de conocimiento
          </h1>
          <p className="mt-1 text-sm text-slate-500">Administra artículos, versiones e ingesta de embeddings.</p>
        </div>
        <button
          type="button"
          onClick={startCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-vp-coral px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-vp-coral-dark"
        >
          <Plus size={16} aria-hidden="true" />
          Nuevo artículo
        </button>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(280px,360px)_1fr]">
        <ArticleListPanel
          articles={articles}
          loading={listLoading}
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          selectedId={selectedId}
          onSelect={handleSelect}
        />

        <section aria-label="Detalle" className="min-w-0">
          {banner && (
            <div
              role={banner.tone === 'error' ? 'alert' : 'status'}
              className={`mb-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm ${
                banner.tone === 'error' ? 'bg-rose-50 text-rose-800 ring-1 ring-rose-200' : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
              }`}
            >
              {banner.tone === 'error' ? <AlertCircle size={16} aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
              <span>{banner.text}</span>
            </div>
          )}

          {mode === 'welcome' && (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-200 bg-white p-16 text-center">
              <FileText size={40} className="text-slate-300" aria-hidden="true" />
              <p className="text-sm text-slate-500">Selecciona un artículo o crea uno nuevo para empezar.</p>
            </div>
          )}

          {mode === 'create' && (
            <ArticleCreateForm
              form={createForm}
              onChange={setCreateForm}
              onSubmit={handleSubmitCreate}
              onCancel={() => setMode('welcome')}
              busy={actions.busy}
            />
          )}

          {mode === 'detail' && detailLoading && (
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-8 text-sm text-slate-400">
              <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Cargando artículo…
            </div>
          )}

          {mode === 'detail' && !detailLoading && detail && (
            <div className="flex flex-col gap-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1 flex items-center gap-2">
                      <StatusBadge status={detail.article.status} />
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">{detail.article.category}</span>
                    </div>
                    <h2 className="text-xl font-bold text-slate-900">{detail.article.title}</h2>
                    <p className="mt-0.5 font-mono text-xs text-slate-400">/{detail.article.slug}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {!draftVersion && (
                      <button type="button" onClick={() => void handleNewDraft()} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                        <Plus size={15} aria-hidden="true" /> Nuevo borrador
                      </button>
                    )}
                    {detail.article.status === 'published' && (
                      <button type="button" onClick={() => void actions.retire()} disabled={actions.busy} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                        <Archive size={15} aria-hidden="true" /> Retirar
                      </button>
                    )}
                    {detail.article.status === 'draft' && (
                      <button type="button" onClick={() => void handleDeleteDraft()} disabled={actions.busy} className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50">
                        <Trash2 size={15} aria-hidden="true" /> Eliminar
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {editor && (
                <VersionEditor
                  isNew={editor.versionId === null}
                  form={editor.form}
                  onChange={(form) => setEditor((s) => (s ? { ...s, form } : s))}
                  onSave={() => {
                    void actions.saveDraft(editor).then((ok) => {
                      if (ok) setEditor(null)
                    })
                  }}
                  onCancel={() => setEditor(null)}
                  busy={actions.busy}
                />
              )}

              <VersionList
                versions={detail.versions}
                busy={actions.busy}
                onPreview={(v) => void actions.loadPreview(v)}
                onEdit={(v) => void handleEditDraft(v)}
                onIngest={(v) => void actions.ingest(v)}
                onPublish={(v) => void actions.publish(v)}
              />
            </div>
          )}
        </section>
      </div>

      {actions.preview && <PreviewModal version={actions.preview} onClose={() => actions.setPreview(null)} />}
    </div>
  )
}
