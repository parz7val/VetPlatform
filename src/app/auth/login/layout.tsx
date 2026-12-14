import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Iniciar Sesión',
  description: 'Inicia sesión en VetPlatform para acceder al portal veterinario o de tutores. Gestiona historiales médicos, citas presenciales o videollamadas y recetas oficiales de tus mascotas.',
  alternates: {
    canonical: '/auth/login',
  },
  openGraph: {
    title: 'Iniciar Sesión · VetPlatform',
    description: 'Accede a VetPlatform, la plataforma veterinaria inteligente con IA clínica. Gestiona historiales médicos de mascotas, citas presenciales y online, y recetas oficiales.',
    url: 'https://example.com/auth/login',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Iniciar Sesión · VetPlatform',
      },
    ],
  },
}

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
