import { describe, it, expect } from 'vitest'
import { createArticleSchema, updateVersionSchema } from '../schema'

describe('Knowledge Base Zod Schemas (SEC-39 & SEC-40)', () => {
  it('updateVersionSchema does not inject empty defaults for omitted summary/source_url (SEC-39)', () => {
    const parsed = updateVersionSchema.safeParse({ title: 'Nuevo título actualizado' })
    expect(parsed.success).toBe(true)
    if (parsed.success) {
      expect(parsed.data.title).toBe('Nuevo título actualizado')
      expect(parsed.data.summary).toBeUndefined()
      expect(parsed.data.source_url).toBeUndefined()
    }
  })

  it('updateVersionSchema rejects an empty object instead of passing defaults (SEC-39)', () => {
    const parsed = updateVersionSchema.safeParse({})
    expect(parsed.success).toBe(false)
  })

  it('rejects javascript: and data: URIs in source_url while accepting https:// and empty string (SEC-40)', () => {
    const xssCreate = createArticleSchema.safeParse({
      title: 'Guía clínica válida',
      content: 'Contenido clínico de prueba',
      category: 'canino',
      source_url: 'javascript:alert(document.cookie)',
    })
    expect(xssCreate.success).toBe(false)

    const dataUriPatch = updateVersionSchema.safeParse({
      source_url: 'data:text/html,<script>alert(1)</script>',
    })
    expect(dataUriPatch.success).toBe(false)

    const validHttps = updateVersionSchema.safeParse({
      source_url: 'https://vet-docs.example.org/guia',
    })
    expect(validHttps.success).toBe(true)

    const clearedUrl = updateVersionSchema.safeParse({
      source_url: '',
    })
    expect(clearedUrl.success).toBe(true)
  })
})
