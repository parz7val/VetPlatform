import { describe, it, expect, vi, beforeEach } from 'vitest'
import jpeg from 'jpeg-js'
import { PNG } from 'pngjs'
import { processUnifiedOcr, clearAgentRowCache } from '../unified-ocr.service'

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}))

vi.mock('@/lib/ai-provider', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ai-provider')>()
  return {
    ...actual,
    callAIProvider: vi.fn(),
  }
})

vi.mock('@/services/ai/ai-usage.service', () => ({
  recordAiUsage: vi.fn().mockResolvedValue({ id: 'rec-1', costUsd: 0.001 }),
  getUserAiQuotaAndUsage: vi.fn().mockResolvedValue({
    userId: 'user-123',
    canUseAi: true,
    ocrRemaining: 5,
    ocrQuota: 15,
    tokensRemaining: 100000,
  }),
}))

import { createAdminClient } from '@/lib/supabase/admin'
import { callAIProvider } from '@/lib/ai-provider'
import { getUserAiQuotaAndUsage } from '@/services/ai/ai-usage.service'

/**
 * Genera un PNG determinista con un hotspot saturado en el centro que
 * reproduce un reflejo de flash. Evita depender de ficheros binarios
 * externos (el benchmark local vive fuera del repo y no existe en CI).
 */
function buildFlashGlarePng(width = 1200, height = 900): Buffer {
  const png = new PNG({ width, height })
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (width * y + x) << 2
      const inHotspot =
        x >= width * 0.4 && x <= width * 0.6 && y >= height * 0.3 && y <= height * 0.7
      const value = inHotspot ? 255 : 180
      png.data[i] = value
      png.data[i + 1] = value
      png.data[i + 2] = value
      png.data[i + 3] = 255
    }
  }
  return PNG.sync.write(png)
}

describe('Unified OCR Service', () => {
  const mockStorageDownload = vi.fn()
  const mockInsertSingle = vi.fn()
  const mockUpdateSingle = vi.fn()
  const mockFrom = vi.fn()
  const validMockJpeg = jpeg.encode({ data: Buffer.alloc(1200 * 900 * 4, 200), width: 1200, height: 900 }, 80).data
  const validBase64Jpeg = 'data:image/jpeg;base64,' + validMockJpeg.toString('base64')
  // `Buffer#buffer` puede apuntar a un pool compartido (64 KB) con un
  // `byteOffset` distinto de 0, según el historial de asignaciones del proceso.
  // `Buffer.from(arrayBuffer)` copia el pool entero, así que el servicio
  // recibía basura antes del JPEG y rechazaba la imagen como corrupta.
  // Copiar solo los bytes propios del JPEG hace el test determinista.
  const validMockJpegArrayBuffer = Uint8Array.from(validMockJpeg).buffer as ArrayBuffer

  beforeEach(() => {
    vi.clearAllMocks()
    // `mockResolvedValueOnce` encolado por un test fallido se filtra al
    // siguiente; `clearAllMocks` no vacía esas colas, `mockReset` sí.
    vi.mocked(callAIProvider).mockReset()
    mockStorageDownload.mockReset()
    clearAgentRowCache()

    mockStorageDownload.mockResolvedValue({
      data: {
        arrayBuffer: vi.fn().mockResolvedValue(validMockJpegArrayBuffer),
        type: 'image/jpeg',
      },
      error: null,
    })

    mockInsertSingle.mockResolvedValue({
      data: { id: 'doc-uuid-123' },
      error: null,
    })

    mockFrom.mockImplementation((table: string) => {
      if (table === 'ai_agent') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { openai_api_key: 'AIzaSyMockKey', model: 'gemini-1.5-flash', is_active: true },
                error: null,
              }),
            }),
          }),
        }
      }

      if (table === 'clinical_documents') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
          insert: vi.fn().mockReturnValue({
            select: vi.fn().mockReturnValue({
              single: mockInsertSingle,
            }),
          }),
          update: vi.fn().mockReturnValue({
            eq: mockUpdateSingle.mockResolvedValue({ data: null, error: null }),
          }),
        }
      }

      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
      }
    })

    vi.mocked(createAdminClient).mockReturnValue({
      storage: {
        from: vi.fn().mockReturnValue({
          download: mockStorageDownload,
        }),
      },
      from: mockFrom,
    } as any)
  })

  it('rejects processing when user has exceeded monthly OCR quota', async () => {
    vi.mocked(getUserAiQuotaAndUsage).mockResolvedValueOnce({
      userId: 'user-123',
      canUseAi: false,
      ocrRemaining: 0,
      ocrQuota: 15,
      tokensRemaining: 0,
    } as any)

    await expect(
      processUnifiedOcr({
        userId: 'user-123',
        petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        storagePath: 'pet-123/file.jpg',
      })
    ).rejects.toThrow('FEATURE_GATE_SUBSCRIPTION_REQUIRED')
  })

  it('processes prescription documents and extracts medications', async () => {
    const aiResponse = JSON.stringify({
      detected_document_type: 'prescription',
      confidence_score: 0.98,
      title: 'Receta: Antibiótico Amoxicilina',
      issued_at: '2026-11-10',
      clinic_name: 'Clínica Veterinaria Central',
      ocr_extracted_text: 'Amoxicilina 250mg cada 12 horas por 7 días',
      structured_data: {
        medications: [
          {
            drug_name: 'Amoxicilina Clavulánico',
            dosage: '250mg',
            frequency_hours: 12,
            duration_days: 7,
            instructions: 'Con comida',
          },
        ],
      },
    })

    vi.mocked(callAIProvider).mockResolvedValueOnce({ reply: aiResponse })

    const result = await processUnifiedOcr({
      userId: 'user-123',
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      storagePath: 'pet-123/rx.jpg',
      documentTypeHint: 'prescription',
    })

    expect(result.detected_document_type).toBe('prescription')
    expect(result.title).toBe('Receta: Antibiótico Amoxicilina')
    expect(result.structured_data.medications).toHaveLength(1)
    expect(result.structured_data.medications[0].drug_name).toBe('Amoxicilina Clavulánico')
    expect(result.document_id).toBe('doc-uuid-123')
  })

  it('processes kibble food labels and calculates dry matter bromatology', async () => {
    const aiResponse = JSON.stringify({
      detected_document_type: 'kibble_food_label',
      confidence_score: 0.95,
      title: 'Pienso Premium Adulto Pollo',
      issued_at: '2026-11-10',
      clinic_name: 'Royal Paws',
      ocr_extracted_text: 'Proteína 28% Grasa 15% Fibra 3% Ceniza 7% Humedad 10%',
      structured_data: {
        kibble_analysis: {
          product_name: 'Premium Adult Chicken',
          brand: 'Royal Paws',
          protein_percent: 28,
          fat_percent: 15,
          fiber_percent: 3,
          ash_percent: 7,
          moisture_percent: 10,
          ingredients_list: ['Pollo deshidratado', 'Arroz', 'Grasa de pollo'],
        },
      },
    })

    vi.mocked(callAIProvider).mockResolvedValueOnce({ reply: aiResponse })

    const result = await processUnifiedOcr({
      userId: 'user-123',
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      imageBase64: validBase64Jpeg,
      documentTypeHint: 'kibble_food_label',
    })

    expect(result.detected_document_type).toBe('kibble_food_label')
    expect(result.structured_data.kibble_analysis).toBeDefined()
    expect(result.structured_data.kibble_analysis?.dry_matter_protein).toBeGreaterThan(28)
    expect(result.structured_data.kibble_analysis?.estimated_kcal_per_kg).toBeGreaterThan(3000)
    expect(result.structured_data.kibble_analysis?.quality_score).toBeGreaterThan(70)
  })

  it('dynamically adapts provider and elevates MiniMax text model to MiniMax-VL-01', async () => {
    process.env.MINIMAX_API_KEY = 'mm-test-env-key'
    mockFrom.mockImplementation((table: string) => {
      if (table === 'ai_agent') {
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { openai_api_key: 'sk-proj-legacy-key', model: 'MiniMax-M3.1-Flash', is_active: true },
                error: null,
              }),
            }),
          }),
        }
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: mockInsertSingle,
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: mockUpdateSingle.mockResolvedValue({ data: null, error: null }),
        }),
      }
    })

    const aiResponse = JSON.stringify({
      detected_document_type: 'prescription',
      confidence_score: 0.98,
      title: 'Receta MiniMax Dynamic',
      ocr_extracted_text: 'Amoxicilina 500mg',
      structured_data: {
        medications: [{ drug_name: 'Amoxicilina', dosage: '500mg', frequency_hours: 12 }],
      },
    })

    vi.mocked(callAIProvider).mockResolvedValueOnce({ reply: aiResponse })

    const result = await processUnifiedOcr({
      userId: 'user-123',
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      imageBase64: validBase64Jpeg,
    })

    expect(result.ai_provider).toBe('minimax')
    expect(result.ai_model).toBe('MiniMax-VL-01')
    expect(vi.mocked(callAIProvider)).toHaveBeenCalledWith(
      'mm-test-env-key',
      'MiniMax-VL-01',
      expect.any(Array),
      0.1,
      4000,
      { jsonMode: true }
    )
  })

  it('blocks SSRF attempts on unauthorized external URLs', async () => {
    mockStorageDownload.mockResolvedValueOnce({ data: null, error: new Error('Not found') })
    mockStorageDownload.mockResolvedValueOnce({ data: null, error: new Error('Not found') })

    await expect(
      processUnifiedOcr({
        userId: 'user-123',
        petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        storagePath: 'http://169.254.169.254/latest/meta-data/',
      })
    ).rejects.toThrow('No se pudo recuperar el archivo para procesamiento OCR.')
  })

  it('reuses in-memory cached AI agent configuration on successive requests within TTL', async () => {
    const aiResponse = JSON.stringify({
      is_clinical_document: true,
      detected_document_type: 'prescription',
      confidence_score: 0.95,
      title: 'Receta Cacheada',
      ocr_extracted_text: 'Receta Médica Veterinaria - Amoxicilina 500mg cada 12 horas por 7 días.',
      structured_data: {
        medications: [{ drug_name: 'Amoxicilina', dosage: '500mg', frequency_hours: 12 }],
      },
    })

    vi.mocked(callAIProvider).mockResolvedValue({ reply: aiResponse })

    let aiAgentQueryCount = 0
    mockFrom.mockImplementation((table: string) => {
      if (table === 'ai_agent') {
        aiAgentQueryCount++
        return {
          select: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              maybeSingle: vi.fn().mockResolvedValue({
                data: { openai_api_key: 'AIzaSyMockKey', model: 'gemini-1.5-flash', is_active: true },
                error: null,
              }),
            }),
          }),
        }
      }
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
          }),
        }),
        insert: vi.fn().mockReturnValue({
          select: vi.fn().mockReturnValue({
            single: mockInsertSingle,
          }),
        }),
        update: vi.fn().mockReturnValue({
          eq: mockUpdateSingle.mockResolvedValue({ data: null, error: null }),
        }),
      }
    })

    // Primera llamada (puebla la caché)
    await processUnifiedOcr({
      userId: 'user-123',
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      imageBase64: validBase64Jpeg,
    })

    // Segunda llamada (debe servirse desde la caché sin consultar DB)
    await processUnifiedOcr({
      userId: 'user-123',
      petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
      imageBase64: validBase64Jpeg,
    })

    expect(aiAgentQueryCount).toBe(1)
  })

  it('rejects degraded image with flash reflection via pre-flight gate with 422 status and 0 AI tokens', async () => {
    const m6Buffer = buildFlashGlarePng()
    const m6Base64 = 'data:image/png;base64,' + m6Buffer.toString('base64')

    try {
      await processUnifiedOcr({
        userId: 'user-123',
        petId: 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
        imageBase64: m6Base64,
        mimeType: 'image/png',
      })
      expect.fail('Should have rejected with optical glare')
    } catch (err: any) {
      expect(err.statusCode).toBe(422)
      expect(err.errorCode).toBe('OPTICAL_GLARE_DETECTED')
      expect(err.message).toContain('Reflejo de luz detectado')
      expect(callAIProvider).not.toHaveBeenCalled()
    }
  })
})
