import { describe, it, expect } from 'vitest'
import fs from 'fs'
import path from 'path'
import sitemap from '@/app/sitemap'
import robots from '@/app/robots'

describe('SEO & Metadata Mechanical Invariants', () => {
  const rootDir = path.resolve(__dirname, '../../')

  describe('1. Sitemap (src/app/sitemap.ts)', () => {
    it('genera URLs canónicas válidas con protocolos seguros', () => {
      const entries = sitemap()
      expect(Array.isArray(entries)).toBe(true)
      expect(entries.length).toBeGreaterThanOrEqual(5)

      for (const entry of entries) {
        expect(entry.url).toMatch(/^https?:\/\//)
        expect(entry.lastModified).toBeInstanceOf(Date)
        expect(entry.priority).toBeGreaterThanOrEqual(0.1)
        expect(entry.priority).toBeLessThanOrEqual(1.0)
        expect(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never']).toContain(entry.changeFrequency)
      }
    })

    it('incluye las páginas públicas clave de conversión y directorio', () => {
      const entries = sitemap()
      const urls = entries.map(e => e.url)

      const hasRoot = urls.some(u => u.endsWith('example.com') || u.endsWith('example.com/'))
      const hasDirectorio = urls.some(u => u.includes('/directorio'))
      const hasLogin = urls.some(u => u.includes('/auth/login'))
      const hasRegister = urls.some(u => u.includes('/auth/register'))
      const hasRegisterVet = urls.some(u => u.includes('/auth/register-vet'))

      expect(hasRoot, 'Sitemap debe incluir la landing principal').toBe(true)
      expect(hasDirectorio, 'Sitemap debe incluir el directorio público').toBe(true)
      expect(hasLogin, 'Sitemap debe incluir login').toBe(true)
      expect(hasRegister, 'Sitemap debe incluir registro de tutores').toBe(true)
      expect(hasRegisterVet, 'Sitemap debe incluir registro de veterinarios').toBe(true)
    })

    it('PROHIBIDO: Jamás indexa rutas privadas ni APIs en el sitemap', () => {
      const entries = sitemap()
      for (const entry of entries) {
        expect(entry.url).not.toMatch(/\/admin(\/|$)/)
        expect(entry.url).not.toMatch(/\/vet(\/|$)/)
        expect(entry.url).not.toMatch(/\/owner(\/|$)/)
        expect(entry.url).not.toMatch(/\/api(\/|$)/)
      }
    })
  })

  describe('2. Robots.txt (src/app/robots.ts)', () => {
    it('declara reglas de rastreo, referencia al sitemap y bloquea áreas privadas', () => {
      const config = robots()
      expect(config.sitemap).toMatch(/\/sitemap\.xml$/)
      expect(config.host).toBeDefined()

      const rules = Array.isArray(config.rules) ? config.rules : [config.rules]
      const defaultRule = rules.find(r => r.userAgent === '*' || (Array.isArray(r.userAgent) && r.userAgent.includes('*')))

      expect(defaultRule, 'Debe existir una regla para userAgent: *').toBeDefined()

      const disallow = Array.isArray(defaultRule?.disallow) ? defaultRule?.disallow : [defaultRule?.disallow]
      expect(disallow).toContain('/admin/')
      expect(disallow).toContain('/vet/')
      expect(disallow).toContain('/owner/')
      expect(disallow).toContain('/api/')

      const allow = Array.isArray(defaultRule?.allow) ? defaultRule?.allow : [defaultRule?.allow]
      expect(allow).toContain('/')
      expect(allow).toContain('/directorio')
      expect(allow).toContain('/rx/')
    })
  })

  describe('3. Protección noindex en Segmentos Privados', () => {
    it('Admin layout declara robots noindex, nofollow', () => {
      const adminLayoutPath = path.resolve(rootDir, 'src/app/admin/layout.tsx')
      const content = fs.readFileSync(adminLayoutPath, 'utf8')
      expect(content).toContain('robots:')
      expect(content).toContain('index: false')
      expect(content).toContain('follow: false')
    })

    it('Owner layout declara robots noindex, nofollow', () => {
      const ownerLayoutPath = path.resolve(rootDir, 'src/app/owner/layout.tsx')
      const content = fs.readFileSync(ownerLayoutPath, 'utf8')
      expect(content).toContain('robots:')
      expect(content).toContain('index: false')
      expect(content).toContain('follow: false')
    })

    it('Vet layout declara robots noindex, nofollow', () => {
      const vetLayoutPath = path.resolve(rootDir, 'src/app/vet/layout.tsx')
      const content = fs.readFileSync(vetLayoutPath, 'utf8')
      expect(content).toContain('robots:')
      expect(content).toContain('index: false')
      expect(content).toContain('follow: false')
    })

    it('Dev routes declaran robots noindex, nofollow', () => {
      const devPagePath = path.resolve(rootDir, 'src/app/(dev)/voice-agents-ui-preview/page.tsx')
      const content = fs.readFileSync(devPagePath, 'utf8')
      expect(content).toContain('robots:')
      expect(content).toContain('index: false')
      expect(content).toContain('follow: false')
    })
  })

  describe('4. Metadata Pública y Datos Estructurados (Schema.org)', () => {
    it('Root layout declara OpenGraph, Twitter Card y Schema.org JSON-LD', () => {
      const rootLayoutPath = path.resolve(rootDir, 'src/app/layout.tsx')
      const content = fs.readFileSync(rootLayoutPath, 'utf8')

      // Metadatos globales
      expect(content).toContain('metadataBase')
      expect(content).toContain("openGraph:")
      expect(content).toContain("twitter:")
      expect(content).toContain("alternates:")
      expect(content).toContain("canonical:")

      // Schema.org JSON-LD
      expect(content).toContain('https://schema.org')
      expect(content).toContain('SoftwareApplication')
      expect(content).toContain('Organization')
      expect(content).toContain('WebSite')
    })

    it('Páginas públicas de autenticación tienen títulos y descripciones optimizadas', () => {
      const loginLayoutPath = path.resolve(rootDir, 'src/app/auth/login/layout.tsx')
      const loginContent = fs.readFileSync(loginLayoutPath, 'utf8')
      expect(loginContent).toContain("title: 'Iniciar Sesión'")
      expect(loginContent).toContain('description:')
      expect(loginContent).toContain('canonical:')

      const registerLayoutPath = path.resolve(rootDir, 'src/app/auth/register/layout.tsx')
      const registerContent = fs.readFileSync(registerLayoutPath, 'utf8')
      expect(registerContent).toContain("title: 'Registro de Tutor")
      expect(registerContent).toContain('description:')
      expect(registerContent).toContain('canonical:')

      const registerVetPath = path.resolve(rootDir, 'src/app/auth/register-vet/page.tsx')
      const registerVetContent = fs.readFileSync(registerVetPath, 'utf8')
      expect(registerVetContent).toContain('Registro de Veterinario')
      expect(registerVetContent).toContain('description:')
    })

    it('Directorio público declara metadata de título', () => {
      const dirLayoutPath = path.resolve(rootDir, 'src/app/directorio/layout.tsx')
      const dirContent = fs.readFileSync(dirLayoutPath, 'utf8')
      expect(dirContent).toContain('Directorio · VetPlatform')
    })

    it('HomePage declara metadatos canónicos y descripción completa', () => {
      const homePagePath = path.resolve(rootDir, 'src/app/page.tsx')
      const homeContent = fs.readFileSync(homePagePath, 'utf8')
      expect(homeContent).toContain('metadata:')
      expect(homeContent).toContain('VetPlatform — Plataforma Veterinaria Inteligente')
      expect(homeContent).toContain("canonical: '/'")
    })

    it('Prescripciones médicas sensibles declaran noindex para proteger privacidad', () => {
      const rxPagePath = path.resolve(rootDir, 'src/app/rx/[id]/page.tsx')
      const rxContent = fs.readFileSync(rxPagePath, 'utf8')
      expect(rxContent).toContain('robots:')
      expect(rxContent).toContain('index: false')
      expect(rxContent).toContain('follow: false')
    })
  })

  describe('5. Integridad de Assets Estáticos de SEO y PWA', () => {
    it('Existen los archivos de OpenGraph y Favicon en la carpeta pública', () => {
      const publicDir = path.resolve(rootDir, 'public')
      expect(fs.existsSync(path.join(publicDir, 'og-image.png')), 'og-image.png debe existir').toBe(true)
      expect(fs.existsSync(path.join(publicDir, 'og-image.svg')), 'og-image.svg debe existir').toBe(true)
      expect(fs.existsSync(path.join(publicDir, 'favicon.ico')), 'favicon.ico debe existir en public').toBe(true)
      expect(fs.existsSync(path.join(publicDir, 'favicon.svg')), 'favicon.svg debe existir').toBe(true)
      expect(fs.existsSync(path.join(rootDir, 'src/app/favicon.ico')), 'favicon.ico debe existir en src/app').toBe(true)
    })

    it('Manifest PWA es JSON válido y referencia iconos existentes', () => {
      const manifestPath = path.resolve(rootDir, 'public/manifest.webmanifest')
      expect(fs.existsSync(manifestPath), 'manifest.webmanifest debe existir').toBe(true)
      const parsed = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
      expect(parsed.name).toContain('VetPlatform')
      expect(parsed.description).toBeDefined()
      expect(parsed.description.length).toBeGreaterThan(20)
      expect(Array.isArray(parsed.icons)).toBe(true)
      expect(parsed.icons.length).toBeGreaterThanOrEqual(1)

      for (const icon of parsed.icons) {
        const iconPath = path.join(rootDir, 'public', icon.src.replace(/^\//, ''))
        expect(fs.existsSync(iconPath), `Icono ${icon.src} debe existir en disco`).toBe(true)
      }
    })
  })
})
