import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider, resolveDynamicAiConfig, type AIMessage, type Provider } from '@/lib/ai-provider'
import { recordAiUsage, getUserAiQuotaAndUsage } from '@/services/ai/ai-usage.service'
import { analyzeOpticalQuality } from '@/lib/optical-quality-detector'
import { getLocalDateString } from '@/lib/utils/time'

export type UnifiedDocumentType =
  | 'consultation_report'
  | 'prescription'
  | 'lab_analytics'
  | 'vaccine_card'
  | 'imaging_report'
  | 'kibble_food_label'
  | 'other'

export interface LaboratoryParameter {
  parameter_name: string
  measured_value: number
  unit: string
  reference_interval?: string | null
  is_altered: boolean
  alteration_type?: 'normal' | 'high' | 'low'
  clinical_significance?: string | null
}

export interface MedicationItem {
  drug_name: string
  active_ingredient?: string | null
  dosage: string
  frequency_hours: number
  duration_days?: number | null
  instructions?: string | null
}

export interface VaccinationItem {
  vaccine_name: string
  lot_number?: string | null
  applied_date: string
  booster_due_date?: string | null
}

export interface VitalSigns {
  weight_kg?: number | null
  temperature_celsius?: number | null
  heart_rate_bpm?: number | null
  respiratory_rate_rpm?: number | null
}

export interface KibbleDryMatterBasis {
  protein_dm: number
  fat_dm: number
  fiber_dm: number
  ash_dm: number
  nfe_dm: number
}

export interface KibbleAnalysis {
  product_name: string
  brand?: string | null
  protein_percent: number
  fat_percent: number
  fiber_percent: number
  ash_percent: number
  moisture_percent?: number | null
  calcium_percent?: number | null
  phosphorus_percent?: number | null
  taurine_percent?: number | null
  ingredients_list: string[]
  dry_matter_basis?: KibbleDryMatterBasis
  dry_matter_protein?: number
  dry_matter_fat?: number
  dry_matter_fiber?: number
  dry_matter_ash?: number
  energy_kcal_per_100g?: number
  estimated_kcal_per_kg?: number
  quality_score?: number
  quality_summary?: string
  byproducts_detected?: string[]
}

export interface ClinicalStructuredData {
  laboratory_parameters: LaboratoryParameter[]
  medications: MedicationItem[]
  vaccinations: VaccinationItem[]
  clinical_notes?: string | null
  diagnoses: string[]
  vital_signs?: VitalSigns | null
  kibble_analysis?: KibbleAnalysis | null
  template_type?: string
  [key: string]: unknown
}

export interface UnifiedOcrResult {
  document_id: string
  pet_id: string
  detected_document_type: UnifiedDocumentType
  confidence_score: number
  title: string
  issued_at: string | null
  clinic_name: string | null
  ocr_extracted_text: string
  structured_data: ClinicalStructuredData
  ai_provider?: string
  ai_model?: string
}

export interface ProcessUnifiedOcrParams {
  userId: string
  petId: string
  storagePath?: string
  imageBase64?: string
  mimeType?: string
  fileSizeBytes?: number
  documentTypeHint?: string
  documentId?: string
  modelHint?: string
  providerHint?: Provider | string
}

function isAllowedStorageUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl)
    if (parsed.protocol !== 'https:') return false
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://your-project.supabase.co'
    const allowedHostname = new URL(supabaseUrl).hostname.toLowerCase()
    const h = parsed.hostname.toLowerCase()
    return h === allowedHostname || (h.endsWith('.supabase.co') && !h.includes('localhost') && !h.includes('127.0.0.1'))
  } catch {
    return false
  }
}

interface CachedAgentRow {
  data: { openai_api_key: string | null; model: string | null; is_active: boolean } | null
  cachedAt: number
}
let cachedAgentRow: CachedAgentRow | null = null
const AGENT_CACHE_TTL_MS = 60_000

export function clearAgentRowCache(): void {
  cachedAgentRow = null
}

const UNIFIED_OCR_PROMPT = `Eres el motor central de OCR e inferencia clínica y nutricional veterinaria de VetPlatform.
Analiza con máxima precisión la imagen o documento clínico/nutricional adjunto.

REGLAS CRÍTICAS DE SEGURIDAD CLÍNICA Y ANTI-ALUCINACIÓN:
0. VALIDACIÓN DE RELEVANCIA CLÍNICA Y BROMATOLÓGICA (OBLIGATORIA Y PRIMORDIAL):
   Antes de clasificar o extraer entidades, evalúa si la imagen es realmente un documento médico veterinario o etiqueta de alimento para mascotas legítima.
   Si la imagen es un fondo de pantalla, wallpaper, paisaje, selfie, persona, animal sin documento, meme, captura de videojuego, dibujo u objeto doméstico sin contenido médico/nutricional explícito:
   DEBES responder inmediatamente con:
   {
     "is_clinical_document": false,
     "detected_document_type": "invalid_non_medical",
     "confidence_score": 0.0,
     "title": "Documento No Clínico",
     "issued_at": null,
     "clinic_name": null,
     "ocr_extracted_text": "",
     "rejection_reason": "NOT_CLINICAL_DOCUMENT",
     "structured_data": {
       "laboratory_parameters": [],
       "medications": [],
       "vaccinations": [],
       "clinical_notes": null,
       "diagnoses": [],
       "vital_signs": null,
       "kibble_analysis": null
     }
   }
   ESTÁ TERMINANTEMENTE PROHIBIDO clasificar imágenes no médicas o fondos de pantalla como "consultation_report" u "other".

1. FIDELIDAD ÓPTICA ESTRICTA: Extrae ÚNICAMENTE la información explícita y visible en el documento. PROHIBIDO deducir o extrapolar principios activos, diagnósticos o dosis farmacológicas no textuales.
2. TOLERANCIA CERO A DAÑO ÓPTICO: Si una dosis, posología, lote, fecha o parámetro analítico está borroso, recortado, ilegible o cubierto por reflejo de flash o luz saturada, DEBES devolver dosage: null (o el campo correspondiente en null) y registrar en instructions o clinical_significance: "No legible por reflejo de luz / daño óptico". PROHIBIDO inventar o calcular dosis estándar por peso o especie.
3. DOCUMENTOS HÍBRIDOS (CONSULTA + RECETA): Si un documento contiene informe clínico de consulta y prescripción de fármacos simultáneamente, clasifícalo preferentemente como "consultation_report", pero extrae obligatoriamente la consulta (notas, diagnósticos, constantes) Y ADEMÁS extrae cada uno de los medicamentos prescritos en "medications".

Tu tarea:
1. Identifica el tipo de documento entre:
   - "prescription": Receta médica o pauta farmacológica.
   - "lab_analytics": Analítica sanguínea, bioquímica, urianálisis, coprológico.
   - "kibble_food_label": Etiqueta bromatológica de alimento, pienso, latas o suplementos.
   - "vaccine_card": Cartilla o pasaporte de vacunación.
   - "consultation_report": Informe de consulta, alta médica, resumen clínico.
   - "imaging_report": Informe de radiografía, ecografía, resonancia.
   - "other": Cualquier otro documento veterinario.

2. Transcribe el texto íntegro visible en "ocr_extracted_text".
3. Extrae de forma estructurada según la categoría:
   - Para recetas ("prescription"): Extrae cada medicamento en "medications" con nombre, principio activo, dosis, frecuencia_horas (ej. 12 para cada 12h, 24 para cada 24h), duracion_dias e instrucciones.
   - Para analíticas ("lab_analytics"): Extrae en "laboratory_parameters" cada parámetro con valor numérico, unidad, rango de referencia, si está alterado (is_altered boolean) y tipo de alteración ("normal", "high", "low").
   - Para cartillas ("vaccine_card"): Extrae en "vaccinations" nombre de la vacuna, número de lote, fecha de aplicación (YYYY-MM-DD) y fecha de refuerzo si existe.
   - Para piensos / etiquetas ("kibble_food_label"): Extrae en "kibble_analysis" nombre del producto, marca, proteína bruta (%), grasa bruta (%), fibra bruta (%), cenizas brutas (%), humedad (%), calcio, fósforo, taurina y lista de ingredientes.
   - Para informes generales: Extrae "clinical_notes", "diagnoses" (lista de diagnósticos) y "vital_signs" (peso, temperatura, frecuencia cardíaca, respiratoria).

Debes responder ÚNICAMENTE con un objeto JSON válido con la siguiente estructura exacta:
{
  "detected_document_type": "prescription" | "lab_analytics" | "kibble_food_label" | "vaccine_card" | "consultation_report" | "imaging_report" | "other",
  "confidence_score": 0.95,
  "title": "Título descriptivo del documento",
  "issued_at": "YYYY-MM-DD" o null,
  "clinic_name": "Nombre de la clínica, veterinario o marca" o null,
  "ocr_extracted_text": "Transcripción completa...",
  "structured_data": {
    "laboratory_parameters": [],
    "medications": [],
    "vaccinations": [],
    "clinical_notes": "...",
    "diagnoses": [],
    "vital_signs": null,
    "kibble_analysis": null
  }
}`

function calculateKibbleMetrics(raw: KibbleAnalysis): KibbleAnalysis {
  const moisture = raw.moisture_percent ?? 9.5
  const dryMatterFactor = Math.max(0.01, (100.0 - moisture) / 100.0)

  const proteinDm = parseFloat((raw.protein_percent / dryMatterFactor).toFixed(2))
  const fatDm = parseFloat((raw.fat_percent / dryMatterFactor).toFixed(2))
  const fiberDm = parseFloat((raw.fiber_percent / dryMatterFactor).toFixed(2))
  const ashDm = parseFloat((raw.ash_percent / dryMatterFactor).toFixed(2))

  const nfeAsFed = Math.max(0, 100.0 - (moisture + raw.protein_percent + raw.fat_percent + raw.fiber_percent + raw.ash_percent))
  const nfeDm = parseFloat((nfeAsFed / dryMatterFactor).toFixed(2))

  const atwaterEnergyKcal = parseFloat(
    (((3.5 * raw.protein_percent) + (8.5 * raw.fat_percent) + (3.5 * nfeAsFed)) * 10).toFixed(1)
  )

  const byproductsKeywords = [
    'subproducto', 'harina de carne y hueso', 'grasas animales no especificadas',
    'derivados de origen animal', 'derivados de origen vegetal', 'subproductos animales',
    'subproductos vegetales', 'bha', 'bht', 'propilgalato', 'etoxiquina'
  ]
  const byproductsDetected: string[] = []
  if (Array.isArray(raw.ingredients_list)) {
    for (const ing of raw.ingredients_list) {
      const lowerIng = String(ing).toLowerCase()
      for (const kw of byproductsKeywords) {
        if (lowerIng.includes(kw) && !byproductsDetected.includes(String(ing))) {
          byproductsDetected.push(String(ing))
        }
      }
    }
  }

  let score = 75
  if (proteinDm >= 28.0) score += 10
  else if (proteinDm < 20.0) score -= 20

  if (fatDm >= 12.0) score += 5
  else if (fatDm < 8.0) score -= 10

  if (ashDm > 9.0) score -= 10
  if (byproductsDetected.length > 0) score -= Math.min(30, byproductsDetected.length * 10)

  const energyKcal100g = parseFloat((atwaterEnergyKcal / 10).toFixed(1))

  const summary = `Proteína en Materia Seca: ${proteinDm}%, Grasa DM: ${fatDm}%, Carbohidratos ENE: ${nfeDm}%, Energía estimada: ${atwaterEnergyKcal} kcal/kg (${energyKcal100g} kcal/100g).`

  return {
    ...raw,
    moisture_percent: moisture,
    dry_matter_protein: proteinDm,
    dry_matter_fat: fatDm,
    dry_matter_fiber: fiberDm,
    dry_matter_ash: ashDm,
    dry_matter_basis: {
      protein_dm: proteinDm,
      fat_dm: fatDm,
      fiber_dm: fiberDm,
      ash_dm: ashDm,
      nfe_dm: nfeDm,
    },
    energy_kcal_per_100g: energyKcal100g,
    estimated_kcal_per_kg: atwaterEnergyKcal,
    quality_score: Math.min(100, Math.max(1, score)),
    quality_summary: summary,
    byproducts_detected: byproductsDetected,
  }
}

export async function processUnifiedOcr(params: ProcessUnifiedOcrParams): Promise<UnifiedOcrResult> {
  const admin = createAdminClient()

  // 1. Verificar cuota AI del usuario
  const quota = await getUserAiQuotaAndUsage(params.userId)
  if (!quota.canUseAi || quota.ocrRemaining <= 0) {
    throw new Error('FEATURE_GATE_SUBSCRIPTION_REQUIRED: Has alcanzado el límite mensual de escaneos OCR.')
  }

  // 2. Obtener buffer del archivo (base64 o storage bucket)
  let fileBuffer: Buffer | null = null
  let mimeType = params.mimeType || 'image/jpeg'

  if (params.imageBase64) {
    const rawB64 = params.imageBase64.replace(/^data:.*?;base64,/, '')
    fileBuffer = Buffer.from(rawB64, 'base64')
  } else if (params.storagePath) {
    let cleanPath = params.storagePath.trim()
    if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
      const urlMatch = cleanPath.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/(.+)$/)
      if (urlMatch) {
        cleanPath = urlMatch[2]
      }
    }
    cleanPath = cleanPath.replace(/^\/+/, '')
    if (cleanPath.startsWith('clinical-documents/')) {
      cleanPath = cleanPath.replace(/^clinical-documents\//, '')
    } else if (cleanPath.startsWith('pet-documents/')) {
      cleanPath = cleanPath.replace(/^pet-documents\//, '')
    }

    // Intentar primero en clinical-documents
    const { data: b1, error: e1 } = await admin.storage
      .from('clinical-documents')
      .download(cleanPath)

    if (b1 && !e1) {
      fileBuffer = Buffer.from(await b1.arrayBuffer())
      if (b1.type) mimeType = b1.type
    } else {
      // Fallback a pet-documents
      const { data: b2, error: e2 } = await admin.storage
        .from('pet-documents')
        .download(cleanPath)

      if (b2 && !e2) {
        fileBuffer = Buffer.from(await b2.arrayBuffer())
        if (b2.type) mimeType = b2.type
      } else if (params.storagePath.startsWith('http://') || params.storagePath.startsWith('https://')) {
        if (!isAllowedStorageUrl(params.storagePath)) {
          console.warn('[unified-ocr] SSRF Bloqueado: intento de lectura de URL no autorizada:', params.storagePath)
        } else {
          try {
            const fetchRes = await fetch(params.storagePath)
            if (fetchRes.ok) {
              fileBuffer = Buffer.from(await fetchRes.arrayBuffer())
              const ct = fetchRes.headers.get('content-type')
              if (ct) mimeType = ct
            }
          } catch {
            // Ignorar error de fetch
          }
        }
      }
    }
  }

  if (!fileBuffer || fileBuffer.length === 0) {
    const err: any = new Error('No se pudo recuperar el archivo para procesamiento OCR.')
    err.statusCode = 422
    err.errorCode = 'STORAGE_BLOB_CORRUPT'
    throw err
  }

  // 2.5 Pre-Flight de Calidad Óptica (< 60 ms, 0 Tokens IA)
  const quality = analyzeOpticalQuality(fileBuffer, mimeType)
  if (!quality.isAcceptable) {
    const error: any = new Error(quality.errorMessage || 'El documento no cumple con los estándares ópticos mínimos para OCR.')
    error.statusCode = 422
    error.errorCode = quality.errorCode || 'OPTICAL_DEFECT_DETECTED'
    error.details = quality
    throw error
  }

  // 3. Resolver configuración dinámica de IA con caché en memoria (TTL 60s)
  const isDefaultQuery = !params.modelHint && !params.providerHint
  const now = Date.now()
  let agent = isDefaultQuery && cachedAgentRow && (now - cachedAgentRow.cachedAt) < AGENT_CACHE_TTL_MS
    ? cachedAgentRow.data
    : null

  if (!agent && isDefaultQuery && cachedAgentRow && (now - cachedAgentRow.cachedAt) < AGENT_CACHE_TTL_MS) {
    agent = cachedAgentRow.data
  } else if (!agent) {
    const { data: dbAgent } = await admin
      .from('ai_agent')
      .select('openai_api_key, model, is_active')
      .eq('id', 'default')
      .maybeSingle()
    agent = dbAgent
    if (isDefaultQuery) {
      cachedAgentRow = { data: dbAgent, cachedAt: now }
    }
  }

  const { apiKey, model, provider } = resolveDynamicAiConfig(
    agent?.openai_api_key,
    params.modelHint || agent?.model,
    params.providerHint as Provider
  )

  if (!apiKey) {
    const err: any = new Error('Servicio de IA no configurado en el servidor.')
    err.statusCode = 500
    err.errorCode = 'UNEXPECTED_SERVER_ERROR'
    throw err
  }

  // 4. Invocar proveedor multimodal
  const base64Str = fileBuffer.toString('base64')
  const dataUrl = `data:${mimeType};base64,${base64Str}`

  const userPrompt = `Analiza esta imagen/documento clínico o nutricional de la mascota ID "${params.petId}".
Pista sobre el tipo de documento: "${params.documentTypeHint || 'autodetectar'}".
Extrae de manera rigurosa todos los campos solicitados en formato JSON estricto.`

  const messages: AIMessage[] = [
    { role: 'system', content: UNIFIED_OCR_PROMPT },
    {
      role: 'user',
      content: [
        { type: 'text', text: userPrompt },
        { type: 'image_url', image_url: { url: dataUrl } },
      ],
    },
  ]

  const startTime = Date.now()
  const { reply } = await callAIProvider(apiKey, model, messages, 0.1, 4000, { jsonMode: true })

  // 5. Parsear respuesta JSON resiliente
  let parsedJson: any = {}
  try {
    const cleaned = reply.replace(/```json\s*/gi, '').replace(/```\s*$/gi, '').trim()
    parsedJson = JSON.parse(cleaned)
  } catch {
    const jsonMatch = reply.match(/\{[\s\S]*\}/)
    if (jsonMatch) {
      try {
        parsedJson = JSON.parse(jsonMatch[0])
      } catch {
        parsedJson = {}
      }
    }
  }

  // Verificación y Compuerta de Relevancia Clínica Anti-Alucinación
  const isExplicitlyNonClinical =
    parsedJson?.is_clinical_document === false ||
    parsedJson?.detected_document_type === 'invalid_non_medical' ||
    parsedJson?.rejection_reason === 'NOT_CLINICAL_DOCUMENT'

  const rawExtracted = (parsedJson?.ocr_extracted_text || '').trim()
  const hasLabParams = Array.isArray(parsedJson?.structured_data?.laboratory_parameters) && parsedJson.structured_data.laboratory_parameters.length > 0
  const hasMeds = Array.isArray(parsedJson?.structured_data?.medications) && parsedJson.structured_data.medications.length > 0
  const hasVacs = Array.isArray(parsedJson?.structured_data?.vaccinations) && parsedJson.structured_data.vaccinations.length > 0
  const hasDiags = Array.isArray(parsedJson?.structured_data?.diagnoses) && parsedJson.structured_data.diagnoses.length > 0
  const hasKibble = Boolean(parsedJson?.structured_data?.kibble_analysis)
  const hasNotes = Boolean(parsedJson?.structured_data?.clinical_notes && parsedJson.structured_data.clinical_notes.length > 25)

  const hasClinicalEntities = hasLabParams || hasMeds || hasVacs || hasDiags || hasKibble || hasNotes
  const hasInsufficientClinicalContent = rawExtracted.length < 25 && !hasClinicalEntities

  if (isExplicitlyNonClinical || hasInsufficientClinicalContent) {
    if (params.documentId) {
      try {
        await admin
          .from('clinical_documents')
          .delete()
          .eq('id', params.documentId)
      } catch (errCleanup) {
        console.error('[unified-ocr] Error al purgar documento preliminar no clínico:', errCleanup)
      }
    }

    const nonClinicalError: any = new Error(
      'La imagen seleccionada no parece ser un documento clínico veterinario legible (receta, analítica, carnet o informe).'
    )
    nonClinicalError.statusCode = 422
    nonClinicalError.errorCode = 'DOCUMENT_NOT_CLINICAL'
    throw nonClinicalError
  }

  const detectedType: UnifiedDocumentType =
    parsedJson.detected_document_type ||
    (params.documentTypeHint as UnifiedDocumentType) ||
    'consultation_report'

  const structuredData: ClinicalStructuredData = {
    laboratory_parameters: Array.isArray(parsedJson.structured_data?.laboratory_parameters)
      ? parsedJson.structured_data.laboratory_parameters
      : [],
    medications: Array.isArray(parsedJson.structured_data?.medications)
      ? parsedJson.structured_data.medications
      : [],
    vaccinations: Array.isArray(parsedJson.structured_data?.vaccinations)
      ? parsedJson.structured_data.vaccinations
      : [],
    clinical_notes: parsedJson.structured_data?.clinical_notes ?? null,
    diagnoses: Array.isArray(parsedJson.structured_data?.diagnoses)
      ? parsedJson.structured_data.diagnoses
      : [],
    vital_signs: parsedJson.structured_data?.vital_signs ?? null,
    kibble_analysis: parsedJson.structured_data?.kibble_analysis
      ? calculateKibbleMetrics(parsedJson.structured_data.kibble_analysis)
      : null,
    template_type: detectedType,
    schema_version: 1,
  }

  const title = (parsedJson.title || 'Documento Clínico').slice(0, 150)
  const issuedAt = parsedJson.issued_at || getLocalDateString(new Date(), 'Europe/Madrid')
  const clinicName = (parsedJson.clinic_name || null)?.slice(0, 150) ?? null
  const ocrText = parsedJson.ocr_extracted_text || reply.slice(0, 20000)
  const confidence = typeof parsedJson.confidence_score === 'number' ? parsedJson.confidence_score : 0.9

  // 6. Persistir en public.clinical_documents
  let documentId = params.documentId
  const dbDocType = detectedType === 'kibble_food_label' ? 'other' : detectedType

  if (!documentId && params.storagePath) {
    const { data: existing } = await admin
      .from('clinical_documents')
      .select('id')
      .eq('file_url', params.storagePath)
      .maybeSingle()
    if (existing?.id) {
      documentId = existing.id
    }
  }

  if (documentId) {
    await admin
      .from('clinical_documents')
      .update({
        title,
        document_type: dbDocType,
        issued_at: issuedAt,
        clinic_name: clinicName,
        ocr_extracted_text: ocrText,
        structured_data: structuredData,
        updated_at: new Date().toISOString(),
      })
      .eq('id', documentId)
  } else {
    // Si no se proporcionó documentId ni existía previo, insertar nuevo
    const fileUrl = params.storagePath || 'uploaded-ocr-file'
    const { data: inserted, error: insertErr } = await admin
      .from('clinical_documents')
      .insert({
        pet_id: params.petId,
        owner_id: params.userId,
        title,
        document_type: dbDocType,
        file_url: fileUrl,
        file_size_bytes: params.fileSizeBytes || fileBuffer.length,
        mime_type: mimeType,
        issued_at: issuedAt,
        clinic_name: clinicName,
        ocr_extracted_text: ocrText,
        structured_data: structuredData,
      })
      .select('id')
      .single()

    if (!insertErr && inserted) {
      documentId = inserted.id
    }
  }

  // 7. Registrar uso de IA
  const promptTokensEstimate = Math.ceil((base64Str.length * 0.75) / 4) + 200
  const completionTokensEstimate = Math.ceil(reply.length / 4)

  await recordAiUsage({
    userId: params.userId,
    feature: 'ocr_kibble',
    promptTokens: promptTokensEstimate,
    completionTokens: completionTokensEstimate,
    model,
    metadata: {
      document_id: documentId,
      pet_id: params.petId,
      detected_type: detectedType,
      latency_ms: Date.now() - startTime,
    },
  })

  return {
    document_id: documentId || '',
    pet_id: params.petId,
    detected_document_type: detectedType,
    confidence_score: confidence,
    title,
    issued_at: issuedAt,
    clinic_name: clinicName,
    ocr_extracted_text: ocrText,
    structured_data: structuredData,
    ai_provider: provider,
    ai_model: model,
  }
}
