import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Recuperar Contraseña',
  description: 'Recupera el acceso a tu cuenta en VetPlatform de forma segura a través de tu correo electrónico.',
  alternates: {
    canonical: '/auth/forgot-password',
  },
  openGraph: {
    title: 'Recuperar Contraseña · VetPlatform',
    description: 'Recupera el acceso a tu cuenta en VetPlatform de forma segura.',
    url: 'https://example.com/auth/forgot-password',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Recuperar Contraseña · VetPlatform',
      },
    ],
  },
}

export default function ForgotPasswordLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
