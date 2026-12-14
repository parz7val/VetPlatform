import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Verificar Correo Electrónico',
  description: 'Verifica tu cuenta de correo para comenzar a usar VetPlatform.',
  robots: {
    index: false,
    follow: false,
  },
}

export default function VerifyEmailLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
