'use client'

import { useState, useRef, useEffect } from 'react'
import SignatureCanvas from 'react-signature-canvas'
import type { VetOnboardingData } from '@/types'
import { processSignatureStep, uploadOnboardingFileAction } from '@/app/actions/vet-onboarding'
import FileUploadField from './FileUploadField'

interface Props {
  initialData: Partial<VetOnboardingData>
  onNext: (data: Partial<VetOnboardingData>) => void
  onBack: () => void
  onError: (msg: string) => void
}

const INK_COLORS = [
  { name: 'Negro', value: '#000000' },
  { name: 'Azul Marino', value: '#000080' },
  { name: 'Azul Real', value: '#4169E1' },
  { name: 'Verde Oscuro', value: '#006400' }
]

export default function StepSignature({ initialData, onNext, onBack, onError }: Props) {
  const [activeTab, setActiveTab] = useState<'draw' | 'upload'>('draw')
  const [penColor, setPenColor] = useState(INK_COLORS[0].value)
  const [uploadUrl, setUploadUrl] = useState(initialData.signature_url || '')
  const [loading, setLoading] = useState(false)
  const sigCanvas = useRef<SignatureCanvas>(null)

  // Limpiar el canvas si hay resize de ventana para evitar distorsión
  useEffect(() => {
    const handleResize = () => {
      if (sigCanvas.current && !sigCanvas.current.isEmpty()) {
        // Redibujar no es simple en esta lib con resize, la recomendación oficial es limpiar o mantener width fijo.
        // Usaremos un ancho fijo (o max-width con aspect ratio) en el CSS para evitar esto.
      }
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  const clearCanvas = () => {
    if (sigCanvas.current) {
      sigCanvas.current.clear()
    }
  }

  const uploadBlob = async (blob: Blob): Promise<string> => {
    const formData = new FormData()
    formData.append('file', blob, 'signature.png')
    const res = await uploadOnboardingFileAction(formData, 'vet-documents', 'signatures')
    if (!res.success || !res.url) {
      throw new Error(res.error || 'Error al subir la firma')
    }
    return res.url
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      let finalUrl = ''

      if (activeTab === 'upload') {
        if (!uploadUrl) throw new Error('Debes subir una imagen de tu firma.')
        finalUrl = uploadUrl
      } else {
        if (!sigCanvas.current || sigCanvas.current.isEmpty()) {
          throw new Error('Debes dibujar tu firma o seleccionar la opción de subir archivo.')
        }
        
        // Extraer blob del canvas
        const canvas = sigCanvas.current.getTrimmedCanvas()
        
        finalUrl = await new Promise<string>((resolve, reject) => {
          canvas.toBlob(async (blob) => {
            if (!blob) {
              reject(new Error('Error al procesar la firma'))
              return
            }
            try {
              const url = await uploadBlob(blob)
              resolve(url)
            } catch (err) {
              reject(err)
            }
          }, 'image/png')
        })
      }
      
      const submitData = { signature_url: finalUrl }
      const res = await processSignatureStep(submitData)
      
      if (!res.success) {
        throw new Error(res.error)
      }
      
      onNext(submitData)
    } catch (err: any) {
      onError(err.message || 'Error al guardar la firma')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-xl">
      <div className="mb-8">
        <h2 className="vp-h1 mb-2">Firma digital</h2>
        <p className="vp-body text-[var(--vp-muted)]">Crea o sube tu firma. Se usará automáticamente en las recetas y certificados que emitas.</p>
      </div>

      <div className="flex border-b border-gray-200 mb-6">
        <button
          type="button"
          onClick={() => setActiveTab('draw')}
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'draw' 
              ? 'border-[var(--vp-coral)] text-[var(--vp-coral)]' 
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Dibujar firma
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`px-4 py-2 font-medium text-sm border-b-2 transition-colors ${
            activeTab === 'upload' 
              ? 'border-[var(--vp-coral)] text-[var(--vp-coral)]' 
              : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Subir archivo
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {activeTab === 'draw' ? (
          <div>
            <div className="border-2 border-gray-200 border-dashed rounded-xl overflow-hidden bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] bg-gray-50">
              <SignatureCanvas 
                ref={sigCanvas}
                penColor={penColor}
                canvasProps={{
                  className: 'w-full h-64 cursor-crosshair'
                }}
                backgroundColor="transparent"
              />
            </div>
            
            <div className="flex flex-wrap items-center justify-between mt-3 gap-4">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-gray-500">Color de tinta:</span>
                <div className="flex gap-2">
                  {INK_COLORS.map(color => (
                    <button
                      key={color.value}
                      type="button"
                      onClick={() => {
                        setPenColor(color.value)
                        // Recolor existing strokes in point data directly to preserve the drawn signature
                        if (sigCanvas.current && !sigCanvas.current.isEmpty()) {
                          const data = sigCanvas.current.toData()
                          const coloredData = data.map((stroke: any) => ({ ...stroke, color: color.value }))
                          sigCanvas.current.fromData(coloredData)
                        }
                      }}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        penColor === color.value ? 'scale-110 border-gray-400' : 'border-transparent hover:scale-105'
                      }`}
                      style={{ backgroundColor: color.value }}
                      title={color.name}
                    />
                  ))}
                </div>
              </div>
              
              <button 
                type="button" 
                onClick={clearCanvas}
                className="text-sm text-gray-500 hover:text-red-500 font-medium"
              >
                Borrar lienzo
              </button>
            </div>
          </div>
        ) : (
          <div className="pt-2">
            <FileUploadField
              label="Sube tu firma (PNG con fondo transparente preferiblemente)"
              accept="image/png, image/jpeg"
              maxSizeMB={2}
              onUploadComplete={setUploadUrl}
              currentUrl={uploadUrl}
              description="La imagen se recortará y redimensionará para encajar en las recetas."
            />
          </div>
        )}

        <div className="bg-orange-50 p-4 rounded-lg mt-6">
          <p className="text-sm text-orange-800">
            <strong>Validez legal:</strong> Esta firma se adjuntará a tus documentos médicos generados en VetPlatform y tiene el mismo peso que una firma física. Asegúrate de que sea tu firma real.
          </p>
        </div>

        <div className="flex items-center justify-between mt-8 pt-4 border-t border-gray-100">
          <button type="button" onClick={onBack} className="text-sm font-medium text-gray-500 hover:text-gray-700">
            ← Volver
          </button>
          <button type="submit" disabled={loading} className="vp-btn vp-btn-primary py-2.5 px-6">
            {loading ? 'Guardando firma...' : 'Finalizar registro →'}
          </button>
        </div>
      </form>
    </div>
  )
}
