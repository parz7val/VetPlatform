import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, DM_Sans } from 'next/font/google'
import { ToastProvider } from '@/components/ui/toast'
import './globals.css'

const bricolageGrotesque = Bricolage_Grotesque({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-vp-display',
  display: 'swap',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-vp-body',
  display: 'swap',
})

const APP_URL = 'https://example.com'
const APP_NAME = 'VetPlatform'
const APP_DESCRIPTION = 'VetPlatform es la plataforma veterinaria inteligente con IA clínica. Gestiona historiales médicos digitales, agenda citas presenciales y por videollamada, emite recetas oficiales y conecta a tutores con los mejores veterinarios.'

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'VetPlatform — Plataforma Veterinaria Inteligente con IA Clínica',
    template: '%s · VetPlatform',
  },
  description: APP_DESCRIPTION,
  keywords: [
    'veterinaria',
    'clínica veterinaria',
    'historial clínico mascotas',
    'software veterinario',
    'IA clínica veterinaria',
    'portal tutores mascotas',
    'citas veterinarias online',
    'videoconsulta veterinaria',
    'receta veterinaria digital',
    'telemedicina veterinaria',
    'directorio veterinarios',
    'expediente clínico animal',
    'salud de mascotas',
    'vetplatform',
  ],
  authors: [{ name: 'VetPlatform', url: APP_URL }],
  creator: 'VetPlatform',
  publisher: 'VetPlatform',
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  icons: {
    icon: [
      { url: '/favicon.svg?v=2', type: 'image/svg+xml' },
      { url: '/favicon.ico?v=2', sizes: 'any' },
      { url: '/logo-vp.png?v=2', type: 'image/png', sizes: '512x512' },
    ],
    apple: [
      { url: '/logo-vp.png?v=2', sizes: '180x180', type: 'image/png' },
    ],
    shortcut: '/favicon.ico?v=2',
  },
  manifest: '/manifest.webmanifest',
  openGraph: {
    type: 'website',
    locale: 'es_ES',
    url: APP_URL,
    siteName: APP_NAME,
    title: 'VetPlatform — Plataforma Veterinaria Inteligente con IA Clínica',
    description: APP_DESCRIPTION,
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        type: 'image/png',
        alt: 'VetPlatform — Plataforma Veterinaria Inteligente',
      },
      {
        url: '/og-image.svg',
        width: 1200,
        height: 630,
        type: 'image/svg+xml',
        alt: 'VetPlatform — Plataforma Veterinaria Inteligente',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'VetPlatform — Plataforma Veterinaria Inteligente con IA Clínica',
    description: APP_DESCRIPTION,
    images: ['/og-image.png'],
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
    'apple-mobile-web-app-status-bar-style': 'default',
    'apple-mobile-web-app-title': APP_NAME,
    'mobile-web-app-capable': 'yes',
  },
}

export const viewport: Viewport = {
  themeColor: '#3ba99c',
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${APP_URL}/#website`,
      url: APP_URL,
      name: APP_NAME,
      alternateName: 'VetPlatform Platform',
      description: APP_DESCRIPTION,
      inLanguage: 'es-ES',
      publisher: {
        '@id': `${APP_URL}/#organization`,
      },
    },
    {
      '@type': 'Organization',
      '@id': `${APP_URL}/#organization`,
      name: APP_NAME,
      url: APP_URL,
      logo: {
        '@type': 'ImageObject',
        url: `${APP_URL}/logo-vp.png`,
        width: 512,
        height: 512,
      },
      description: APP_DESCRIPTION,
      contactPoint: {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        email: 'soporte@example.com',
        availableLanguage: ['Spanish', 'es'],
      },
    },
    {
      '@type': 'SoftwareApplication',
      '@id': `${APP_URL}/#app`,
      name: APP_NAME,
      applicationCategory: ['HealthApplication', 'MedicalApplication', 'BusinessApplication'],
      operatingSystem: 'Web, iOS, Android',
      description: APP_DESCRIPTION,
      url: APP_URL,
      featureList: [
        'IA clínica para asistencia y redacción diagnóstica',
        'Historiales clínicos digitales y fichas de mascotas',
        'Videollamadas y telemedicina veterinaria en tiempo real',
        'Agendamiento de citas presenciales y a domicilio',
        'Emisión y validación segura de recetas médicas',
        'Directorio veterinario con geolocalización',
        'Portal integral para tutores de mascotas',
      ],
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
    {
      '@type': 'VeterinaryCare',
      '@id': `${APP_URL}/#veterinary-network`,
      name: 'Red Veterinaria VetPlatform',
      description: 'Red conectada de profesionales y clínicas veterinarias para atención presencial y teleconsulta médica.',
      url: `${APP_URL}/directorio`,
      areaServed: {
        '@type': 'Country',
        name: 'Worldwide',
      },
    },
  ],
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`h-full ${bricolageGrotesque.variable} ${dmSans.variable}`}
      suppressHydrationWarning
    >
      <head>
        <link rel="dns-prefetch" href="https://your-project.supabase.co" />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-full flex flex-col antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  )
}
