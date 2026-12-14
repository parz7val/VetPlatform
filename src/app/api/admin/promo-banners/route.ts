import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import {
  getAllPromoBanners,
  createPromoBanner,
  updatePromoBanner,
  deletePromoBanner
} from '@/services/marketingBanners.service'

export const dynamic = 'force-dynamic'

async function checkAdminAuth() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from('profiles')
    .select('role')
    .eq('user_id', user.id)
    .single()

  return profile?.role === 'superadmin' || profile?.role === 'admin'
}

function isValidCtaUrl(url: unknown): boolean {
  if (!url || typeof url !== 'string') return false
  const trimmed = url.trim()
  const lower = trimmed.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false
  }
  return trimmed.startsWith('/') || trimmed.startsWith('https://')
}

function isValidImageUrl(url: unknown): boolean {
  if (!url) return true
  if (typeof url !== 'string') return false
  const trimmed = url.trim()
  const lower = trimmed.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return false
  }
  return trimmed.startsWith('/') || trimmed.startsWith('https://')
}

function sanitizeText(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return ''
  return val.replace(/[<>]/g, '').trim().slice(0, maxLen)
}

export async function GET() {
  const isAdmin = await checkAdminAuth()
  if (!isAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  try {
    const banners = await getAllPromoBanners()
    return NextResponse.json({ banners })
  } catch (error: any) {
    console.error('[admin-promo-banners] Error:', error?.message || error)
    return NextResponse.json({ error: 'Error al obtener banners' }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  const isAdmin = await checkAdminAuth()
  if (!isAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  try {
    const body = await req.json().catch(() => ({}))

    if (body.ctaUrl && !isValidCtaUrl(body.ctaUrl)) {
      return NextResponse.json({ error: 'URL de destino no válida o insegura' }, { status: 400 })
    }

    if (body.imageUrl && !isValidImageUrl(body.imageUrl)) {
      return NextResponse.json({ error: 'URL de imagen no válida o insegura' }, { status: 400 })
    }

    const sanitizedPayload = {
      ...body,
      title: sanitizeText(body.title, 100),
      subtitle: sanitizeText(body.subtitle, 250),
      tag: sanitizeText(body.tag, 30),
      ctaText: sanitizeText(body.ctaText, 50),
      ctaUrl: body.ctaUrl ? String(body.ctaUrl).trim() : '/marketplace',
      imageUrl: body.imageUrl ? String(body.imageUrl).trim() : null,
    }

    const banner = await createPromoBanner(sanitizedPayload)
    return NextResponse.json({ banner })
  } catch (error: any) {
    console.error('[admin-promo-banners] Create Error:', error?.message || error)
    return NextResponse.json({ error: 'Error al crear banner' }, { status: 500 })
  }
}

export async function PATCH(req: NextRequest) {
  const isAdmin = await checkAdminAuth()
  if (!isAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  try {
    const { id, ...updates } = await req.json().catch(() => ({}))
    if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 })

    if (updates.ctaUrl !== undefined && !isValidCtaUrl(updates.ctaUrl)) {
      return NextResponse.json({ error: 'URL de destino no válida o insegura' }, { status: 400 })
    }

    if (updates.imageUrl !== undefined && !isValidImageUrl(updates.imageUrl)) {
      return NextResponse.json({ error: 'URL de imagen no válida o insegura' }, { status: 400 })
    }

    const sanitizedUpdates = { ...updates }
    if (updates.title !== undefined) sanitizedUpdates.title = sanitizeText(updates.title, 100)
    if (updates.subtitle !== undefined) sanitizedUpdates.subtitle = sanitizeText(updates.subtitle, 250)
    if (updates.tag !== undefined) sanitizedUpdates.tag = sanitizeText(updates.tag, 30)
    if (updates.ctaText !== undefined) sanitizedUpdates.ctaText = sanitizeText(updates.ctaText, 50)
    if (updates.ctaUrl !== undefined) sanitizedUpdates.ctaUrl = String(updates.ctaUrl).trim()
    if (updates.imageUrl !== undefined) sanitizedUpdates.imageUrl = updates.imageUrl ? String(updates.imageUrl).trim() : null

    const banner = await updatePromoBanner(id, sanitizedUpdates)
    return NextResponse.json({ banner })
  } catch (error: any) {
    console.error('[admin-promo-banners] Patch Error:', error?.message || error)
    return NextResponse.json({ error: 'Error al actualizar banner' }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest) {
  const isAdmin = await checkAdminAuth()
  if (!isAdmin) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')
    if (!id) return NextResponse.json({ error: 'id requerido' }, { status: 400 })

    await deletePromoBanner(id)
    return NextResponse.json({ success: true })
  } catch (error: any) {
    console.error('[admin-promo-banners] Delete Error:', error?.message || error)
    return NextResponse.json({ error: 'Error al eliminar banner' }, { status: 500 })
  }
}
