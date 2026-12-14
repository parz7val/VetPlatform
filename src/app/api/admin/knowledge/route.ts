import { NextRequest, NextResponse } from 'next/server'
import { requireSuperadmin } from '@/lib/knowledge/guard'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES } from '@/lib/knowledge/constants'
import { createArticleSchema, listQuerySchema, slugify, firstZodError } from '@/lib/knowledge/schema'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin } = guard.ctx

  const parsedQuery = listQuerySchema.safeParse({
    status: req.nextUrl.searchParams.get('status') ?? undefined,
    q: req.nextUrl.searchParams.get('q') ?? undefined,
  })
  if (!parsedQuery.success) {
    return NextResponse.json({ error: firstZodError(parsedQuery.error) }, { status: 400 })
  }

  let query = kb(admin)
    .from(KB_TABLES.articles)
    .select('id, slug, title, category, status, current_version_id, created_at, updated_at')
    .order('updated_at', { ascending: false })

  if (parsedQuery.data.status) query = query.eq('status', parsedQuery.data.status)
  if (parsedQuery.data.q) query = query.ilike('title', `%${parsedQuery.data.q}%`)

  const { data, error } = await query
  if (error) {
    console.error('[KnowledgeAdmin] Error al listar artículos:', error.message)
    return NextResponse.json({ error: describeDbError(error) }, { status: 500 })
  }

  return NextResponse.json({ articles: data ?? [] })
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const guard = await requireSuperadmin()
  if (!guard.ok) return guard.response
  const { admin, userId } = guard.ctx

  const body = await req.json().catch(() => null)
  const parsed = createArticleSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: firstZodError(parsed.error) }, { status: 400 })
  }

  const { title, slug, category, content, summary, source_url } = parsed.data
  const finalSlug = slug ?? slugify(title)
  if (!finalSlug) {
    return NextResponse.json({ error: 'No se pudo generar un slug a partir del título' }, { status: 400 })
  }

  const now = new Date().toISOString()

  const { data: article, error: articleError } = await kb(admin)
    .from(KB_TABLES.articles)
    .insert({
      slug: finalSlug,
      title,
      category,
      status: 'draft',
      created_by: userId,
      updated_by: userId,
      created_at: now,
      updated_at: now,
    })
    .select('id, slug, title, category, status, current_version_id, created_at, updated_at')
    .single()

  if (articleError || !article) {
    if (articleError) console.error('[KnowledgeAdmin] Error al crear el artículo:', articleError.message)
    return NextResponse.json({ error: describeDbError(articleError) }, { status: 400 })
  }

  const { data: version, error: versionError } = await kb(admin)
    .from(KB_TABLES.versions)
    .insert({
      article_id: article.id,
      version: 1,
      status: 'draft',
      title,
      content,
      summary: summary || null,
      source_url: source_url || null,
      created_by: userId,
      created_at: now,
      updated_at: now,
    })
    .select('id, version, status')
    .single()

  if (versionError || !version) {
    if (versionError) console.error('[KnowledgeAdmin] Error al crear la primera versión:', versionError.message)
    // Rollback best-effort del artículo huérfano para no dejar basura.
    await kb(admin).from(KB_TABLES.articles).delete().eq('id', article.id)
    return NextResponse.json({ error: describeDbError(versionError) }, { status: 400 })
  }

  return NextResponse.json({ article, version }, { status: 201 })
}
