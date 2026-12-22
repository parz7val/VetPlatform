/**
 * schema — validación Zod y tipos del módulo de base de conocimiento.
 *
 * Toda entrada que llega a las rutas API se valida aquí antes de tocar la base
 * de datos. Los mensajes de error son claros y en español.
 */

import { z } from 'zod'
import { ARTICLE_STATUSES, VERSION_STATUSES } from './constants'
import { isSafeHttpUrl } from '@/lib/security/url-safety'

/** slug en kebab-case: minúsculas, números y guiones simples. */
export const slugSchema = z
  .string()
  .trim()
  .min(1, 'El slug es obligatorio')
  .max(120, 'El slug es demasiado largo (máx. 120)')
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'El slug solo admite minúsculas, números y guiones')

/** Genera un slug determinista a partir de un título. */
export const slugify = (input: string): string =>
  input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '')

const titleField = z.string().trim().min(3, 'El título debe tener al menos 3 caracteres').max(200, 'El título es demasiado largo (máx. 200)')
const categoryField = z.string().trim().min(1, 'La categoría es obligatoria').max(80, 'La categoría es demasiado larga (máx. 80)')
const contentField = z.string().trim().min(1, 'El contenido no puede estar vacío').max(200_000, 'El contenido es demasiado largo')
const summaryFieldBase = z.string().trim().max(500, 'El resumen es demasiado largo (máx. 500)')
const sourceUrlFieldBase = z
  .string()
  .trim()
  .max(2000, 'La URL de origen es demasiado larga')
  .refine((val) => val === '' || isSafeHttpUrl(val), 'La URL de origen debe usar protocolo http o https válido')

const summaryField = summaryFieldBase.optional().default('')
const sourceUrlField = sourceUrlFieldBase.optional().default('')

/** Contenido base de una versión (draft) del artículo. */
export const versionContentSchema = z.object({
  title: titleField,
  content: contentField,
  summary: summaryField,
  source_url: sourceUrlField,
})

/** Crear artículo: metadatos + primera versión draft. */
export const createArticleSchema = versionContentSchema.extend({
  slug: slugSchema.optional(),
  category: categoryField,
})

/** Editar metadatos del artículo (no toca versiones). */
export const updateArticleMetaSchema = z
  .object({
    title: titleField.optional(),
    category: categoryField.optional(),
  })
  .refine((value) => value.title !== undefined || value.category !== undefined, {
    message: 'No hay cambios que guardar',
  })

/** Crear una nueva versión draft para un artículo existente. */
export const createVersionSchema = versionContentSchema

/** Editar una versión draft existente (parcial, sin defaults que sobrescriban campos omitidos). */
export const updateVersionSchema = z
  .object({
    title: titleField.optional(),
    content: contentField.optional(),
    summary: summaryFieldBase.optional(),
    source_url: sourceUrlFieldBase.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: 'No hay cambios que guardar' })

/** Opciones opcionales de ingesta (troceado). */
export const ingestOptionsSchema = z
  .object({
    maxChars: z.number().int().min(200).max(4000).optional(),
    overlapChars: z.number().int().min(0).max(1000).optional(),
  })
  .optional()

/** Filtros de listado. */
export const listQuerySchema = z.object({
  status: z.enum(ARTICLE_STATUSES).optional(),
  q: z.string().trim().max(200).optional(),
})

export type CreateArticleInput = z.infer<typeof createArticleSchema>
export type UpdateArticleMetaInput = z.infer<typeof updateArticleMetaSchema>
export type CreateVersionInput = z.infer<typeof createVersionSchema>
export type UpdateVersionInput = z.infer<typeof updateVersionSchema>
export type IngestOptionsInput = z.infer<typeof ingestOptionsSchema>

export type { ArticleStatus } from './constants'
export { ARTICLE_STATUSES, VERSION_STATUSES }

/** Extrae el primer mensaje de error legible de un ZodError. */
export const firstZodError = (error: z.ZodError): string =>
  error.issues[0]?.message ?? 'Datos inválidos'
