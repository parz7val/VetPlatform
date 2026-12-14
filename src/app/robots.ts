import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://example.com'
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/',
          '/auth/',
          '/directorio',
          '/rx/',
          '/manifest.webmanifest',
          '/favicon.ico',
          '/favicon.svg',
          '/logo-vp.png',
          '/og-image.png',
          '/og-image.svg',
        ],
        disallow: [
          '/admin/',
          '/vet/',
          '/owner/',
          '/api/',
          '/_next/',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  }
}
