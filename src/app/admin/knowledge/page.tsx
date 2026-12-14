import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import AdminLayout from '@/components/admin/AdminLayout'
import { KB_SCHEMA, KB_TABLES } from '@/lib/knowledge/constants'
import KnowledgeClient from './KnowledgeClient'
import type { ArticleListItem } from '@/types/knowledge'

export const dynamic = 'force-dynamic'

export default async function AdminKnowledgePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('full_name, role')
    .eq('user_id', user.id)
    .single()

  if (!profile || profile.role !== 'superadmin') redirect('/unauthorized')

  const { data: articles, error: articlesError } = await admin
    .schema(KB_SCHEMA)
    .from(KB_TABLES.articles)
    .select('id, slug, title, category, status, current_version_id, created_at, updated_at')
    .order('updated_at', { ascending: false })

  if (articlesError) console.error('[KnowledgeAdmin] Error al cargar los artículos:', articlesError.message)

  return (
    <AdminLayout userName={profile.full_name || 'Admin'}>
      <div className="adm-pg">
        <KnowledgeClient initialArticles={(articles ?? []) as ArticleListItem[]} />
      </div>
    </AdminLayout>
  )
}
