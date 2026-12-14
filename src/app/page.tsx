import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import LoginPage from './auth/login/page'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'VetPlatform — Plataforma Veterinaria Inteligente con IA Clínica',
  description: 'VetPlatform es la plataforma veterinaria inteligente con IA clínica. Gestiona historiales médicos digitales, agenda citas presenciales y por videollamada, emite recetas oficiales y conecta a tutores con los mejores veterinarios.',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'VetPlatform — Plataforma Veterinaria Inteligente con IA Clínica',
    description: 'VetPlatform es la plataforma veterinaria inteligente con IA clínica. Gestiona historiales médicos digitales, agenda citas presenciales y por videollamada, emite recetas oficiales y conecta a tutores con los mejores veterinarios.',
    url: 'https://example.com',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'VetPlatform — Plataforma Veterinaria Inteligente',
      },
    ],
  },
}

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('role')
      .eq('user_id', user.id)
      .single()

    const redirects: Record<string, string> = {
      superadmin:   '/admin',
      veterinarian: '/vet/dashboard',
      pet_owner:    '/owner/dashboard',
    }

    redirect(redirects[profile?.role ?? ''] ?? '/auth/login')
  }

  return <LoginPage />
}
