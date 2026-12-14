import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Restablecer Contraseña',
  description: 'Establece una nueva contraseña segura para tu cuenta de VetPlatform.',
  robots: {
    index: false,
    follow: false,
  },
}

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
