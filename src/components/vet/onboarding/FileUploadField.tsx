'use client'

import { useState, useRef, useEffect } from 'react'
import {
  uploadOnboardingFileAction,
  getOnboardingPreviewUrlAction,
  removeOnboardingFileAction,
} from '@/app/actions/vet-onboarding'
import { UploadCloud, FileIcon, X, CheckCircle2, Loader2, Image as ImageIcon } from 'lucide-react'

interface FileUploadFieldProps {
  label: string
  description?: string
  accept: string // e.g., 'image/png, image/jpeg, application/pdf'
  maxSizeMB?: number
  onUploadComplete: (url: string) => void
  currentUrl?: string | null
  bucketName?: string
  folderName?: string
}

export default function FileUploadField({
  label,
  description,
  accept,
  maxSizeMB = 10,
  onUploadComplete,
  currentUrl,
  bucketName = 'vet-documents',
  folderName = 'uploads'
}: FileUploadFieldProps) {
  const [isUploading, setIsUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Intentar cargar la vista previa firmada si ya existe una URL guardada
  useEffect(() => {
    let isMounted = true
    const loadPreview = async () => {
      if (!currentUrl || !currentUrl.includes('/')) return
      
      const isImage = currentUrl.match(/\.(jpeg|jpg|gif|png|webp)$/i)
      if (!isImage) {
        setPreviewUrl(null)
        return
      }

      // El formato guardado suele ser 'bucketName/userId/folder/file.ext'
      try {
        const preview = await getOnboardingPreviewUrlAction(currentUrl)
        if (preview && isMounted) {
          setPreviewUrl(preview)
        }
      } catch (err) {
        console.error('Error fetching preview:', err)
      }
    }
    
    if (currentUrl && !previewUrl) {
      loadPreview()
    }
    
    return () => { 
      isMounted = false
      // Revoke local blob object URLs on unmount/change to avoid memory leaks
      if (previewUrl?.startsWith('blob:')) URL.revokeObjectURL(previewUrl)
    }
  }, [currentUrl, previewUrl])

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0])
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault()
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0])
    }
  }

  const handleFile = async (file: File) => {
    setError(null)
    
    if (file.size > maxSizeMB * 1024 * 1024) {
      setError(`El archivo supera el tamaño máximo de ${maxSizeMB}MB`)
      return
    }

    const allowedTypes = accept.split(',').map(t => t.trim())
    if (!allowedTypes.some(type => {
      if (type.endsWith('/*')) return file.type.startsWith(type.replace('/*', ''))
      if (type.startsWith('.')) return file.name.endsWith(type)
      return file.type === type
    })) {
      setError(`Formato no soportado. Debe ser: ${accept}`)
      return
    }

    // Si es imagen, mostrar preview local inmediatamente
    if (file.type.startsWith('image/')) {
      const objectUrl = URL.createObjectURL(file)
      setPreviewUrl(objectUrl)
    } else {
      setPreviewUrl(null)
    }

    setIsUploading(true)

    try {
      const formData = new FormData()
      formData.append('file', file)
      const uploadRes = await uploadOnboardingFileAction(formData, bucketName, folderName)

      if (!uploadRes.success || !uploadRes.url) {
        throw new Error(uploadRes.error || 'Error al subir el archivo')
      }

      onUploadComplete(uploadRes.url)
    } catch (err: any) {
      console.error('[FileUploadField]', err)
      setError(err.message || 'Error al subir el archivo')
      setPreviewUrl(null)
    } finally {
      setIsUploading(false)
    }
  }

  const clearFile = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    // Clean up orphaned storage file via Server Action
    if (currentUrl) {
      removeOnboardingFileAction(currentUrl).catch(err => console.error('[FileUploadField] remove error:', err))
    }
    onUploadComplete('')
    setPreviewUrl(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const isPdf = currentUrl?.toLowerCase().includes('.pdf')

  return (
    <div className="w-full animate-in fade-in duration-500">
      <label className="block text-sm font-semibold mb-2 text-gray-800">
        {label}
      </label>
      
      {!currentUrl && !isUploading ? (
        <div
          className={`relative group border-2 border-dashed rounded-2xl p-6 md:p-8 text-center transition-all duration-300 cursor-pointer overflow-hidden
            ${dragActive 
              ? 'border-coral-500 bg-coral-50/50 scale-[1.01]' 
              : 'border-gray-200 hover:border-coral-400 hover:bg-gray-50 hover:shadow-sm'
            }
          `}
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={accept}
            onChange={handleChange}
            className="hidden"
          />
          
          <div className={`mb-4 inline-flex items-center justify-center w-14 h-14 rounded-full transition-colors duration-300 ${dragActive ? 'bg-coral-100 text-coral-600' : 'bg-gray-100 text-gray-400 group-hover:bg-coral-50 group-hover:text-coral-500'}`}>
            <UploadCloud size={28} strokeWidth={1.5} />
          </div>
          
          <p className="text-sm font-medium text-gray-800 mb-1">
            Arrastra tu archivo aquí o haz clic para explorar
          </p>
          {description && (
            <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">{description}</p>
          )}
        </div>
      ) : (
        <div className="relative group border border-gray-200 rounded-2xl p-3 bg-white shadow-sm hover:shadow-md transition-all flex items-center justify-between">
          <div className="flex items-center gap-4 overflow-hidden">
            {/* Preview Box */}
            <div className="w-14 h-14 shrink-0 rounded-xl overflow-hidden bg-gray-50 border border-gray-100 flex items-center justify-center relative">
              {isUploading ? (
                <Loader2 className="animate-spin text-coral-500" size={24} />
              ) : previewUrl ? (
                <img src={previewUrl} alt="Preview" className="w-full h-full object-cover" />
              ) : isPdf ? (
                <FileIcon className="text-blue-500" size={28} strokeWidth={1.5} />
              ) : (
                <ImageIcon className="text-gray-400" size={28} strokeWidth={1.5} />
              )}
              {isUploading && (
                <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px]" />
              )}
            </div>

            {/* Info */}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-800 truncate flex items-center gap-2">
                {isUploading ? 'Subiendo documento...' : 'Documento guardado'}
                {!isUploading && <CheckCircle2 size={16} className="text-green-500" />}
              </p>
              <p className="text-xs text-gray-500 truncate">
                {isUploading ? 'Por favor espera unos segundos' : 'Haz clic en la X para reemplazarlo'}
              </p>
            </div>
          </div>

          {!isUploading && (
            <button
              onClick={clearFile}
              className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full transition-colors mr-1"
              title="Eliminar archivo"
            >
              <X size={20} strokeWidth={2.5} />
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-500 font-medium flex items-center gap-1.5 animate-in slide-in-from-top-1">
          <X size={14} className="rounded-full bg-red-100 text-red-600 p-0.5" /> {error}
        </p>
      )}
    </div>
  )
}
