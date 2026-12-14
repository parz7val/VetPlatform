import type { SupabaseClient } from '@supabase/supabase-js'
import { kb, describeDbError } from '@/lib/knowledge/kb-data'
import { KB_TABLES } from '@/lib/knowledge/constants'

export type DeleteDraftResult =
  | { ok: true }
  | { ok: false; status: number; error: string }

/**
 * Elimina un artículo que nunca se publicó. Solo se permite en estado
 * 'draft': lo publicado/retirado debe retirarse para preservar la auditoría.
 * Las versiones, chunks y jobs se eliminan en cascada por las FKs del esquema.
 * El `.eq('status', 'draft')` en el DELETE cierra la ventana TOCTOU entre la
 * comprobación y el borrado.
 */
export async function deleteDraftArticle(admin: SupabaseClient, id: string): Promise<DeleteDraftResult> {
  const { data: article, error: fetchError } = await kb(admin)
    .from(KB_TABLES.articles)
    .select('id, status')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    console.error('[KnowledgeService] Error al consultar el artículo antes de eliminar:', fetchError.message)
    return { ok: false, status: 500, error: describeDbError(fetchError) }
  }
  if (!article) return { ok: false, status: 404, error: 'Artículo no encontrado' }
  if (article.status !== 'draft') {
    return { ok: false, status: 409, error: 'Solo se pueden eliminar borradores. Para lo publicado usa "Retirar".' }
  }

  const { error } = await kb(admin).from(KB_TABLES.articles).delete().eq('id', id).eq('status', 'draft')
  if (error) {
    console.error('[KnowledgeService] Error al eliminar el borrador:', error.message)
    return { ok: false, status: 400, error: describeDbError(error) }
  }
  return { ok: true }
}

/**
 * Si el artículo nunca se ha publicado (sigue en borrador), su título es el
 * del borrador que se está editando: lo sincronizamos para que el listado
 * refleje los cambios antes de la primera publicación. Fallo silencioso a
 * propósito: la edición de la versión ya se guardó.
 */
export async function syncArticleTitleIfDraft(admin: SupabaseClient, articleId: string, title: string): Promise<void> {
  const { error } = await kb(admin)
    .from(KB_TABLES.articles)
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', articleId)
    .eq('status', 'draft')
  if (error) console.error('[KnowledgeService] Falló la sincronización del título del artículo:', error.message)
}
