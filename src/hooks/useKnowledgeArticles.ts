'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { ArticleDetail, ArticleListItem, ArticleStatusFilter } from '@/types/knowledge'
import { requestJson } from '@/lib/knowledge/client'

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError'
}

export function useKnowledgeArticles(initialArticles: ArticleListItem[]) {
  const [articles, setArticles] = useState<ArticleListItem[]>(initialArticles)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<ArticleStatusFilter>('')
  const [listLoading, setListLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [detail, setDetail] = useState<ArticleDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const detailCtrl = useRef<AbortController | null>(null)
  const listCtrl = useRef<AbortController | null>(null)

  const fetchArticles = useCallback(
    async (signal: AbortSignal) => {
      if (signal.aborted) return
      setListLoading(true)
      try {
        const params = new URLSearchParams()
        if (statusFilter) params.set('status', statusFilter)
        if (search.trim()) params.set('q', search.trim())
        const data = await requestJson<{ articles: ArticleListItem[] }>(`/api/admin/knowledge?${params}`, { signal })
        setArticles(data.articles)
        setLoadError('')
      } catch (err) {
        if (isAbortError(err)) return
        setLoadError(err instanceof Error ? err.message : 'No se pudieron cargar los artículos')
      } finally {
        if (!signal.aborted) setListLoading(false)
      }
    },
    [statusFilter, search],
  )

  useEffect(() => {
    listCtrl.current?.abort()
    const ctrl = new AbortController()
    listCtrl.current = ctrl
    const timer = setTimeout(() => {
      void fetchArticles(ctrl.signal)
    }, 250)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [fetchArticles])

  const reloadArticles = useCallback(async () => {
    listCtrl.current?.abort()
    const ctrl = new AbortController()
    listCtrl.current = ctrl
    await fetchArticles(ctrl.signal)
  }, [fetchArticles])

  const selectArticle = useCallback(async (id: string) => {
    detailCtrl.current?.abort()
    const ctrl = new AbortController()
    detailCtrl.current = ctrl
    setDetailLoading(true)
    setLoadError('')
    try {
      const data = await requestJson<ArticleDetail>(`/api/admin/knowledge/${id}`, { signal: ctrl.signal })
      setDetail(data)
    } catch (err) {
      if (isAbortError(err)) return
      setDetail(null)
      setLoadError(err instanceof Error ? err.message : 'No se pudo cargar el artículo')
    } finally {
      if (!ctrl.signal.aborted) setDetailLoading(false)
    }
  }, [])

  const cancelDetail = useCallback(() => {
    detailCtrl.current?.abort()
  }, [])

  useEffect(
    () => () => {
      detailCtrl.current?.abort()
      listCtrl.current?.abort()
    },
    [],
  )

  return {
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
    reloadDetail: selectArticle,
    cancelDetail,
  }
}
