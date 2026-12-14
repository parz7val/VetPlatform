'use client'

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { ArticleDetail, ArticleListItem, IngestResult, VersionForm, VersionFull, VersionSummary } from '@/types/knowledge'
import { requestJson } from '@/lib/knowledge/client'
import { emptyVersionForm } from '@/components/admin/knowledge/utils'

export interface CreateArticlePayload {
  title: string
  slug?: string
  category: string
  content: string
  summary?: string
  source_url?: string
}

interface UseKnowledgeActionsDeps {
  detail: ArticleDetail | null
  setDetail: Dispatch<SetStateAction<ArticleDetail | null>>
  reloadArticles: () => Promise<void>
  reloadDetail: (id: string) => Promise<void>
  cancelDetail: () => void
  onCreated: (id: string) => void
}

export function useKnowledgeActions({ detail, setDetail, reloadArticles, reloadDetail, cancelDetail, onCreated }: UseKnowledgeActionsDeps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [preview, setPreview] = useState<VersionFull | null>(null)
  // Lecturas y mutaciones usan controladores separados: una lectura (p. ej.
  // previsualizar) nunca debe abortar una mutación en curso; abortar el fetch
  // del cliente no revierte la operación ya lanzada contra la API.
  const readCtrl = useRef<AbortController | null>(null)
  const mutCtrl = useRef<AbortController | null>(null)

  const cancelPending = useCallback(() => {
    readCtrl.current?.abort()
    mutCtrl.current?.abort()
  }, [])

  const beginRead = useCallback(() => {
    readCtrl.current?.abort()
    const next = new AbortController()
    readCtrl.current = next
    return next.signal
  }, [])

  const beginMutation = useCallback(() => {
    mutCtrl.current?.abort()
    const next = new AbortController()
    mutCtrl.current = next
    return next.signal
  }, [])

  const ownsMutation = useCallback((signal: AbortSignal) => mutCtrl.current?.signal === signal, [])

  useEffect(() => cancelPending, [cancelPending])

  const detailRef = useRef<ArticleDetail | null>(detail)
  useEffect(() => {
    detailRef.current = detail
  }, [detail])

  const isStale = (articleId: string, signal: AbortSignal): boolean =>
    signal.aborted || detailRef.current?.article.id !== articleId

  const clearMessages = () => {
    setError('')
    setSuccess('')
  }

  const createArticle = async (payload: CreateArticlePayload): Promise<boolean> => {
    clearMessages()
    setBusy(true)
    const signal = beginMutation()
    try {
      const data = await requestJson<{ article: ArticleListItem }>('/api/admin/knowledge', {
        method: 'POST',
        body: JSON.stringify(payload),
        signal,
      })
      if (signal.aborted) return false
      await reloadArticles()
      if (signal.aborted) return false
      // Primero la navegación (limpia los mensajes) y después el aviso,
      // para que la confirmación no se borre al instante.
      onCreated(data.article.id)
      setSuccess('Artículo creado como borrador.')
      return true
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return false
      setError(err instanceof Error ? err.message : 'No se pudo crear el artículo')
      return false
    } finally {
      if (ownsMutation(signal)) setBusy(false)
    }
  }

  const fetchVersionForm = async (version: VersionSummary): Promise<VersionForm | null> => {
    clearMessages()
    const signal = beginRead()
    try {
      const data = await requestJson<{ version: VersionFull }>(`/api/admin/knowledge/${version.article_id}/versions/${version.id}`, { signal })
      return {
        title: data.version.title,
        content: data.version.content,
        summary: data.version.summary ?? '',
        source_url: data.version.source_url ?? '',
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return null
      setError(err instanceof Error ? err.message : 'No se pudo abrir el borrador')
      return null
    }
  }

  const requestNewDraftForm = async (): Promise<VersionForm | null> => {
    clearMessages()
    if (!detail) return { ...emptyVersionForm }
    const source = detail.article.current_version_id
    if (!source) return { ...emptyVersionForm }
    const signal = beginRead()
    try {
      const data = await requestJson<{ version: VersionFull }>(`/api/admin/knowledge/${detail.article.id}/versions/${source}`, { signal })
      return {
        title: data.version.title,
        content: data.version.content,
        summary: data.version.summary ?? '',
        source_url: data.version.source_url ?? '',
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return null
      console.error('[KnowledgeClient] No se pudo precargar la versión publicada:', err)
      setError('No se pudo precargar la versión publicada; inténtalo de nuevo.')
      return null
    }
  }

  const saveDraft = async (editor: { versionId: string | null; form: VersionForm }): Promise<boolean> => {
    if (!detail) return false
    const articleId = detail.article.id
    clearMessages()
    setBusy(true)
    const signal = beginMutation()
    try {
      const body = JSON.stringify({
        title: editor.form.title,
        content: editor.form.content,
        summary: editor.form.summary,
        source_url: editor.form.source_url,
      })
      if (editor.versionId) {
        await requestJson(`/api/admin/knowledge/${articleId}/versions/${editor.versionId}`, { method: 'PATCH', body, signal })
        if (signal.aborted) return false
        setSuccess('Borrador guardado.')
      } else {
        await requestJson(`/api/admin/knowledge/${articleId}/versions`, { method: 'POST', body, signal })
        if (signal.aborted) return false
        setSuccess('Nuevo borrador creado.')
      }
      if (isStale(articleId, signal)) return false
      await reloadDetail(articleId)
      if (isStale(articleId, signal)) return false
      await reloadArticles()
      return true
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return false
      setError(err instanceof Error ? err.message : 'No se pudo guardar el borrador')
      return false
    } finally {
      if (ownsMutation(signal)) setBusy(false)
    }
  }

  const loadPreview = async (version: VersionSummary) => {
    clearMessages()
    const signal = beginRead()
    try {
      const data = await requestJson<{ version: VersionFull }>(`/api/admin/knowledge/${version.article_id}/versions/${version.id}`, { signal })
      setPreview(data.version)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'No se pudo cargar la vista previa')
    }
  }

  const publish = async (version: VersionSummary) => {
    if (!detail) return
    const articleId = detail.article.id
    if (!confirm(`¿Publicar la versión v${version.version}? Se generarán los embeddings y sustituirá a la publicada actual.`)) return
    clearMessages()
    setBusy(true)
    const signal = beginMutation()
    try {
      const data = await requestJson<{ ingest: IngestResult }>(
        `/api/admin/knowledge/${articleId}/versions/${version.id}/publish`,
        { method: 'POST', body: JSON.stringify({}), signal },
      )
      if (signal.aborted) return
      const i = data.ingest
      setSuccess(`Versión publicada. Chunks: ${i.totalChunks} (nuevos ${i.inserted}, eliminados ${i.deleted}) · modelo ${i.model}.`)
      if (isStale(articleId, signal)) return
      await reloadDetail(articleId)
      if (isStale(articleId, signal)) return
      await reloadArticles()
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'No se pudo publicar')
    } finally {
      if (ownsMutation(signal)) setBusy(false)
    }
  }

  const ingest = async (version: VersionSummary) => {
    if (!detail) return
    const articleId = detail.article.id
    clearMessages()
    setBusy(true)
    const signal = beginMutation()
    try {
      const data = await requestJson<{ ingest: IngestResult }>(
        `/api/admin/knowledge/${articleId}/versions/${version.id}/ingest`,
        { method: 'POST', body: JSON.stringify({}), signal },
      )
      if (signal.aborted) return
      const i = data.ingest
      setSuccess(
        i.alreadyUpToDate
          ? `Ya estaba al día: ${i.totalChunks} chunks · modelo ${i.model}.`
          : `Ingesta completada. Chunks: ${i.totalChunks} (nuevos ${i.inserted}, eliminados ${i.deleted}).`,
      )
      if (isStale(articleId, signal)) return
      await reloadDetail(articleId)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'No se pudo ingerir la versión')
    } finally {
      if (ownsMutation(signal)) setBusy(false)
    }
  }

  const retire = async () => {
    if (!detail) return
    const articleId = detail.article.id
    if (!confirm(`¿Retirar el artículo "${detail.article.title}"? Dejará de estar publicado.`)) return
    clearMessages()
    setBusy(true)
    const signal = beginMutation()
    try {
      await requestJson(`/api/admin/knowledge/${articleId}/retire`, { method: 'POST', body: JSON.stringify({}), signal })
      if (signal.aborted) return
      setSuccess('Artículo retirado.')
      if (isStale(articleId, signal)) return
      await reloadDetail(articleId)
      if (isStale(articleId, signal)) return
      await reloadArticles()
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setError(err instanceof Error ? err.message : 'No se pudo retirar el artículo')
    } finally {
      if (ownsMutation(signal)) setBusy(false)
    }
  }

  const deleteDraft = async (): Promise<boolean> => {
    if (!detail) return false
    const articleId = detail.article.id
    if (!confirm(`¿Eliminar definitivamente el borrador "${detail.article.title}"? Esta acción no se puede deshacer.`)) return false
    clearMessages()
    setBusy(true)
    const signal = beginMutation()
    try {
      await requestJson(`/api/admin/knowledge/${articleId}`, { method: 'DELETE', signal })
      if (signal.aborted) return false
      setSuccess('Borrador eliminado.')
      // Cancela el fetch de detalle en curso para que su resolución tardía no
      // resucite el artículo que acabamos de borrar.
      cancelDetail()
      if (detailRef.current?.article.id === articleId) setDetail(null)
      await reloadArticles()
      return true
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return false
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el borrador')
      return false
    } finally {
      if (ownsMutation(signal)) setBusy(false)
    }
  }

  return {
    busy,
    error,
    success,
    clearMessages,
    cancelPending,
    preview,
    setPreview,
    createArticle,
    fetchVersionForm,
    requestNewDraftForm,
    saveDraft,
    loadPreview,
    publish,
    ingest,
    retire,
    deleteDraft,
  }
}
