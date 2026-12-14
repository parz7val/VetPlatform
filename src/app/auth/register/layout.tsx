import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Registro de Tutor de Mascotas',
  description: 'Crea tu cuenta gratis como tutor en VetPlatform. Gestiona el historial médico digital de tus mascotas, agenda citas presenciales o videollamadas y recibe recetas oficiales.',
  alternates: {
    canonical: '/auth/register',
  },
  openGraph: {
    title: 'Registro de Tutor · VetPlatform',
    description: 'Regístrate como tutor en VetPlatform y mantén el historial clínico, citas médicas, vacunas y recetas de tus mascotas organizados en un solo lugar.',
    url: 'https://example.com/auth/register',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Registro de Tutor · VetPlatform',
      },
    ],
  },
}

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
