/**
 * Onboarding Business Logic Service
 *
 * Patrón Controller-Service: toda la lógica de onboarding reside aquí.
 * Los Server Actions en src/app/actions/vet-onboarding.ts son thin controllers.
 *
 * Principios:
 *  - Guardias de estado: review_status y role verificados antes de cualquier mutación.
 *  - Anti-regresión de rol: si el perfil ya tiene un rol distinto a 'veterinarian', se deniega.
 *  - No se restablecen estados de revisión ya avanzados (pending_review, approved).
 */
import { createClient } from '@/lib/supabase/server'
import { z } from 'zod'
import { formatDbError } from '@/lib/errors/db-error'
import { v4 as uuidv4 } from 'uuid'
import type { VetOnboardingData, Profile } from '@/types'

// ─────────────────────────────────────────────────────────────────
// Private Helpers
// ─────────────────────────────────────────────────────────────────

async function authenticateUser() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) throw new Error('No autorizado. Sesión expirada.')
  return { userId: user.id, admin: supabase }
}

async function ensureCanEditBasicProfile(userId: string, adminClient: any) {
  const { data: profile, error } = await adminClient
    .from('profiles')
    .select('review_status')
    .eq('user_id', userId)
    .single()

  if (error) throw new Error('Error validando el estado del perfil.')
  if (profile?.review_status === 'approved') {
    throw new Error('Tu perfil ya ha sido aprobado. No puedes modificar tus datos.')
  }
}

async function ensureCanSubmitDocuments(userId: string, adminClient: any) {
  const { data: profile, error } = await adminClient
    .from('profiles')
    .select('review_status')
    .eq('user_id', userId)
    .single()

  if (error) throw new Error('Error validando el estado del perfil.')
  if (profile?.review_status === 'pending_review') {
    throw new Error('Tus documentos están siendo revisados por el equipo de soporte. No puedes modificarlos en este momento.')
  }
  if (profile?.review_status === 'approved') {
    throw new Error('Tu perfil ya ha sido aprobado. No puedes modificar tus documentos.')
  }
}

// ─────────────────────────────────────────────────────────────────
// Schemas Zod
// ─────────────────────────────────────────────────────────────────

export const identitySchema = z.object({
  phone:            z.string().trim().min(6, 'El teléfono es obligatorio').max(50, 'Teléfono demasiado largo'),
  university:       z.string().trim().min(2, 'La universidad es obligatoria').max(100, 'Nombre de universidad demasiado largo'),
  specialty:        z.string().trim().min(2, 'La especialidad es obligatoria').max(100, 'Especialidad demasiado larga'),
  experience_years: z.coerce.number().min(0, 'Años de experiencia debe ser un número válido').max(100, 'Años de experiencia excede el límite'),
  license_number:   z.string().trim().min(2, 'El número de licencia es obligatorio').max(50, 'Número de licencia demasiado largo'),
})

export const verificationSchema = z.object({
  id_number:             z.string().trim().min(5, 'El documento de identidad debe tener al menos 5 caracteres').max(30, 'Documento demasiado largo').regex(/^[a-zA-Z0-9-\s]+$/, 'El documento solo puede contener letras, números y guiones'),
  identity_doc_url:      z.string().trim().regex(/^vet-documents\//, 'Ruta de documento frontal inválida (SSRF protection)'),
  identity_doc_back_url: z.string().trim().regex(/^vet-documents\//, 'Ruta de documento reverso inválida (SSRF protection)'),
  selfie_url:            z.string().trim().regex(/^vet-documents\//, 'Ruta de selfie inválida').optional().or(z.literal('')),
})

export const documentationSchema = z.object({
  degree_url:       z.string().trim().regex(/^vet-documents\//, 'Ruta de título universitario inválida'),
  college_cert_url: z.string().trim().regex(/^vet-documents\//, 'Ruta de certificado de colegiación inválida'),
})

export const profileSchema = z.object({
  bio:        z.string().trim().max(500, 'La descripción no puede exceder los 500 caracteres').optional().or(z.literal('')),
  avatar_url: z.string().trim().regex(/^(http|vet-documents\/)/, 'Ruta de avatar inválida').optional().or(z.literal('')),
})

export const signatureSchema = z.object({
  signature_url: z.string().trim().regex(/^vet-documents\//, 'Ruta de firma inválida'),
})

export type IdentityStepInput = z.infer<typeof identitySchema>
export type VerificationStepInput = z.infer<typeof verificationSchema>
export type DocumentationStepInput = z.infer<typeof documentationSchema>
export type ProfileStepInput = z.infer<typeof profileSchema>
export type SignatureStepInput = z.infer<typeof signatureSchema>

// ─────────────────────────────────────────────────────────────────
// Service Functions
// ─────────────────────────────────────────────────────────────────

export async function processIdentityStep(data: unknown) {
  try {
    const { userId, admin } = await authenticateUser()
    const parsed = identitySchema.safeParse(data)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message }
    const validated = parsed.data

    await ensureCanEditBasicProfile(userId, admin)

    const { data: existingProfile, error: getErr } = await admin
      .from('profiles').select('role, review_status').eq('user_id', userId).single()

    if (getErr) return { success: false, error: 'Perfil no encontrado' }
    if (existingProfile.role && existingProfile.role !== 'veterinarian') {
      return { success: false, error: 'Acceso denegado: tu cuenta ya está registrada con otro rol.' }
    }

    const newStatus = existingProfile.review_status === 'pending_review' ? 'pending_review' : 'draft'

    const updateQuery = admin.from('profiles').update({
      phone:                validated.phone,
      university:           validated.university,
      specialty:            validated.specialty,
      experience_years:     validated.experience_years,
      license_number:       validated.license_number,
      review_status:        newStatus,
      onboarding_completed: true,
      onboarding_step:      3,
      role:                 'veterinarian',
      updated_at:           new Date().toISOString(),
    }).eq('user_id', userId)

    const { data: updatedRows, error } = typeof (updateQuery as any)?.select === 'function'
      ? await (updateQuery as any).select('id')
      : await updateQuery

    if (error) {
      console.error('[processIdentityStep] Error:', error)
      return { success: false, error: formatDbError(error, 'Error al guardar los datos del perfil') }
    }
    if (updatedRows && Array.isArray(updatedRows) && updatedRows.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no se pudo actualizar' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: formatDbError(err, 'Error interno del servidor') }
  }
}

export async function processVerificationStep(data: unknown) {
  try {
    const { userId, admin } = await authenticateUser()
    const parsed = verificationSchema.safeParse(data)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message }
    const validated = parsed.data

    await ensureCanSubmitDocuments(userId, admin)

    const updateQuery = admin.from('profiles').update({
      id_number:             validated.id_number,
      identity_doc_url:      validated.identity_doc_url,
      identity_doc_back_url: validated.identity_doc_back_url,
      selfie_url:            validated.selfie_url || null,
      onboarding_step:       4,
      updated_at:            new Date().toISOString(),
    }).eq('user_id', userId)

    const { data: updatedRows, error } = typeof (updateQuery as any)?.select === 'function'
      ? await (updateQuery as any).select('id')
      : await updateQuery

    if (error) {
      console.error('[processVerificationStep] Error:', error)
      return { success: false, error: formatDbError(error, 'Error al guardar verificación de identidad') }
    }
    if (updatedRows && Array.isArray(updatedRows) && updatedRows.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no se pudo actualizar' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: formatDbError(err, 'Error interno del servidor') }
  }
}

export async function processDocumentationStep(data: unknown) {
  try {
    const { userId, admin } = await authenticateUser()
    const parsed = documentationSchema.safeParse(data)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message }
    const validated = parsed.data

    await ensureCanSubmitDocuments(userId, admin)

    const updateQuery = admin.from('profiles').update({
      degree_url:       validated.degree_url,
      college_cert_url: validated.college_cert_url,
      onboarding_step:  5,
      updated_at:       new Date().toISOString(),
    }).eq('user_id', userId)

    const { data: updatedRows, error } = typeof (updateQuery as any)?.select === 'function'
      ? await (updateQuery as any).select('id')
      : await updateQuery

    if (error) {
      console.error('[processDocumentationStep] Error:', error)
      return { success: false, error: formatDbError(error, 'Error al guardar documentación') }
    }
    if (updatedRows && Array.isArray(updatedRows) && updatedRows.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no se pudo actualizar' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: formatDbError(err, 'Error interno del servidor') }
  }
}

export async function submitForReview() {
  try {
    const { userId, admin } = await authenticateUser()
    await ensureCanSubmitDocuments(userId, admin)

    const { data: profile, error: profErr } = await admin
      .from('profiles')
      .select('id, id_number, identity_doc_url, identity_doc_back_url, degree_url, college_cert_url, full_name, phone, university, specialty, license_number, signature_url')
      .eq('user_id', userId)
      .single()

    if (profErr || !profile) return { success: false, error: 'Perfil no encontrado' }

    if (!profile.full_name || !profile.phone || !profile.university || !profile.specialty || !profile.license_number) {
      return { success: false, error: 'Tus datos profesionales están incompletos. Completa el Paso de Información antes de continuar.' }
    }
    if (!profile.id_number || !profile.identity_doc_url || !profile.identity_doc_back_url || !profile.degree_url || !profile.college_cert_url) {
      return { success: false, error: 'Faltan documentos obligatorios. Sube tu DNI (ambas caras), título universitario y certificado.' }
    }

    const updateQuery = admin.from('profiles').update({
      review_status:   'pending_review',
      onboarding_step: 6,
      updated_at:      new Date().toISOString(),
    }).eq('user_id', userId)

    const { data: updatedRows, error } = typeof (updateQuery as any)?.select === 'function'
      ? await (updateQuery as any).select('id')
      : await updateQuery

    if (error) {
      console.error('[submitForReview] Error:', error)
      return { success: false, error: formatDbError(error, 'Error al enviar para revisión') }
    }
    if (updatedRows && Array.isArray(updatedRows) && updatedRows.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no se pudo actualizar' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: formatDbError(err, 'Error interno del servidor') }
  }
}

export async function processProfileStep(data: unknown) {
  try {
    const { userId, admin } = await authenticateUser()
    const parsed = profileSchema.safeParse(data)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message }
    const validated = parsed.data

    await ensureCanEditBasicProfile(userId, admin)

    const updateQuery = admin.from('profiles').update({
      bio:             validated.bio || null,
      avatar_url:      validated.avatar_url || null,
      onboarding_step: 8,
      updated_at:      new Date().toISOString(),
    }).eq('user_id', userId)

    const { data: updatedRows, error } = typeof (updateQuery as any)?.select === 'function'
      ? await (updateQuery as any).select('id')
      : await updateQuery

    if (error) {
      console.error('[processProfileStep] Error:', error)
      return { success: false, error: formatDbError(error, 'Error al guardar el perfil') }
    }
    if (updatedRows && Array.isArray(updatedRows) && updatedRows.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no se pudo actualizar' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: formatDbError(err, 'Error interno del servidor') }
  }
}

export async function processSignatureStep(data: unknown) {
  try {
    const { userId, admin } = await authenticateUser()
    const parsed = signatureSchema.safeParse(data)
    if (!parsed.success) return { success: false, error: parsed.error.issues[0]?.message }
    const validated = parsed.data

    await ensureCanEditBasicProfile(userId, admin)

    const updateQuery = admin.from('profiles').update({
      signature_url:   validated.signature_url,
      onboarding_step: 9,
      updated_at:      new Date().toISOString(),
    }).eq('user_id', userId)

    const { data: updatedRows, error } = typeof (updateQuery as any)?.select === 'function'
      ? await (updateQuery as any).select('id')
      : await updateQuery

    if (error) {
      console.error('[processSignatureStep] Error:', error)
      return { success: false, error: formatDbError(error, 'Error al guardar la firma') }
    }
    if (updatedRows && Array.isArray(updatedRows) && updatedRows.length === 0) {
      return { success: false, error: 'Perfil no encontrado o no se pudo actualizar' }
    }
    return { success: true }
  } catch (err: any) {
    return { success: false, error: formatDbError(err, 'Error interno del servidor') }
  }
}

export async function completeOnboarding() {
  try {
    await authenticateUser()
    return { success: true }
  } catch (err: any) {
    return { success: false, error: err.message || 'Error interno del servidor' }
  }
}

export async function getOnboardingProfile() {
  try {
    const { userId, admin } = await authenticateUser()

    const { data: profile, error } = await admin
      .from('profiles')
      .select('onboarding_step, onboarding_completed, role, email, full_name, phone, university, specialty, experience_years, license_number, id_number, identity_doc_url, identity_doc_back_url, selfie_url, degree_url, college_cert_url, avatar_url, bio, signature_url, review_status, review_note')
      .eq('user_id', userId)
      .maybeSingle()

    if (error) {
      console.error('[getOnboardingProfile] Error fetching profile:', error)
      return { data: null }
    }

    return { data: profile as (Profile & VetOnboardingData) | null }
  } catch {
    return { data: null }
  }
}

/**
 * Sube un archivo de onboarding (documentos, selfie, firma) a Supabase Storage.
 * Valida sesión y añade el ID de usuario a la ruta.
 */
export async function uploadOnboardingFile(
  formData: FormData,
  bucketName: string = 'vet-documents',
  folderName: string = 'uploads'
): Promise<{ success: boolean; url?: string; error?: string }> {
  try {
    const { userId, admin } = await authenticateUser()
    const file = formData.get('file') as File | null
    if (!file) return { success: false, error: 'No se recibió ningún archivo' }

    const allowedBuckets = ['vet-documents', 'pet-files', 'avatars']
    if (!allowedBuckets.includes(bucketName)) {
      return { success: false, error: 'Bucket de almacenamiento no permitido' }
    }

    const fileExt = file.name.split('.').pop() || 'png'
    const fileName = `${uuidv4()}.${fileExt}`
    const filePath = `${userId}/${folderName}/${fileName}`

    const { error: uploadError } = await admin.storage
      .from(bucketName)
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: '3600'
      })

    if (uploadError) return { success: false, error: uploadError.message }

    return { success: true, url: `${bucketName}/${filePath}` }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al subir archivo'
    return { success: false, error: msg }
  }
}

/**
 * Genera una URL pública o firmada para la previsualización de un archivo de onboarding.
 */
export async function getOnboardingPreviewUrl(
  storagePath: string
): Promise<string | null> {
  if (!storagePath) return null
  if (storagePath.startsWith('http')) return storagePath

  try {
    const { userId, admin } = await authenticateUser()
    const parts = storagePath.split('/')
    const bucket = parts.shift()!
    const path = parts.join('/')

    if (!bucket || !path) return null

    if (bucket === 'pet-files') {
      const { data } = admin.storage.from(bucket).getPublicUrl(path)
      return data?.publicUrl ?? null
    }

    // Para buckets privados, verificar propiedad o rol superadmin
    if (bucket === 'vet-documents' && !path.startsWith(userId)) {
      const { data: profile } = await admin
        .from('profiles')
        .select('role')
        .eq('user_id', userId)
        .single()
      if (profile?.role !== 'superadmin') {
        return null
      }
    }

    const { data } = await admin.storage.from(bucket).createSignedUrl(path, 3600)
    return data?.signedUrl ?? null
  } catch {
    return null
  }
}

/**
 * Elimina un archivo temporal o huérfano de storage durante el onboarding.
 */
export async function removeOnboardingFile(
  storagePath: string
): Promise<{ success: boolean; error?: string }> {
  if (!storagePath) return { success: true }
  try {
    const { userId, admin } = await authenticateUser()
    const parts = storagePath.split('/')
    const bucket = parts.shift()!
    const path = parts.join('/')

    if (!path.startsWith(userId)) {
      const { data: profile } = await admin
        .from('profiles')
        .select('role')
        .eq('user_id', userId)
        .single()
      if (profile?.role !== 'superadmin') {
        return { success: false, error: 'Permiso denegado' }
      }
    }

    const { error } = await admin.storage.from(bucket).remove([path])
    if (error) return { success: false, error: error.message }
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Error al eliminar archivo'
    return { success: false, error: msg }
  }
}
