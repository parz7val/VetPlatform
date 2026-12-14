'use client'

import React, { useState, useRef } from 'react'
import { FileUp, X, AlertCircle, Loader2, CheckCircle } from 'lucide-react'
import type { PetFile } from '@/types'
import type { SubTabKey } from './types'
import { compressImage } from './imageCompression'

export interface UploadDocModalProps {
  isOpen: boolean
  onClose: () => void
  petId: string
  activeSubTab: SubTabKey
  category: string
  onUploadSuccess: (newDocs: PetFile[]) => void
}

export function UploadDocModal({
  isOpen,
  onClose,
  petId,
  activeSubTab,
  category,
  onUploadSuccess,
}: UploadDocModalProps) {
  const [uploading, setUploading] = useState(false)
  const [currentFileIndex, setCurrentFileIndex] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState('')
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

  const handleClose = () => {
    if (uploading) return
    setError('')
    setFiles([])
    setNotes('')
    onClose()
  }

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault()
    if (files.length === 0) {
      setError('Selecciona al menos un archivo')
      return
    }
    setUploading(true)
    setError('')

    const remainingFiles = [...files]
    const uploadedDocs: PetFile[] = []
    let lastError = ''

    for (let i = 0; i < files.length; i++) {
      setCurrentFileIndex(i)
      const rawFile = files[i]

      try {
        const fileToUpload = await compressImage(rawFile)

        const fd = new FormData()
        fd.append('file', fileToUpload)
        fd.append('pet_id', petId)
        fd.append('file_type', 'other')
        fd.append('notes', notes.trim() || rawFile.name.split('.')[0])
        fd.append('category', category)

        const res = await fetch('/api/files/upload', {
          method: 'POST',
          body: fd,
          credentials: 'include',
        })
        const data = await res.json()

        if (!res.ok) {
          throw new Error(data.error || `Error al subir ${rawFile.name}`)
        }

        uploadedDocs.push(data.file)
        remainingFiles.shift()
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : `Error subiendo ${rawFile.name}`
        console.error(`[UploadDocModal] Error subiendo archivo ${rawFile.name}:`, err)
        lastError = msg
        break
      }
    }

    if (uploadedDocs.length > 0) {
      onUploadSuccess(uploadedDocs)
    }

    setFiles(remainingFiles)
    setUploading(false)
    setCurrentFileIndex(null)

    if (remainingFiles.length === 0) {
      setNotes('')
      onClose()
    } else {
      setError(`Error al subir archivos: ${lastError}. Los archivos no subidos quedaron en la cola.`)
    }
  }

  const folderName =
    activeSubTab === 'passport'
      ? 'Pasaporte'
      : activeSubTab === 'insurance'
      ? 'Seguros'
      : 'Informes'

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-lg bg-white rounded-3xl border border-slate-200/75 shadow-2xl flex flex-col animate-in zoom-in-95 duration-200 max-h-[90vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-[var(--vp-coral-soft)]">
              <FileUp size={15} style={{ color: 'var(--vp-coral)' }} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800 display-font leading-none m-0">
                Subir documentos
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5 font-medium m-0">
                Carpeta: {folderName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={uploading}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors border-none bg-transparent cursor-pointer disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <form
            onSubmit={handleUpload}
            className="px-6 py-5 space-y-4"
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              if (uploading) return
              const newFiles = Array.from(e.dataTransfer.files || [])
              setFiles((prev) => [...prev, ...newFiles])
              setError('')
            }}
          >
            {/* Error */}
            {error && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600 flex items-center gap-2">
                <AlertCircle size={13} />
                <span>{error}</span>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
                Descripción / Notas (común)
              </label>
              <input
                type="text"
                placeholder="Ej. Certificado de vacunas, Radiografía cadera..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                disabled={uploading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral)]/10 transition-all font-medium"
              />
            </div>

            {/* Drop Zone */}
            <div
              onClick={() => !uploading && inputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-200 ${
                isDragging
                  ? 'border-[var(--vp-coral)] bg-[var(--vp-coral)]/5 scale-[0.99]'
                  : 'border-slate-200 hover:border-[var(--vp-coral)] bg-slate-50/40 hover:bg-slate-50/70'
              }`}
            >
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all ${
                    isDragging ? 'bg-[var(--vp-coral)]/20' : 'bg-slate-100'
                  }`}
                >
                  <FileUp
                    size={22}
                    className={isDragging ? 'text-[var(--vp-coral)]' : 'text-slate-400'}
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-700 m-0">
                    {isDragging ? 'Suelta los archivos aquí' : 'Arrastra o haz clic para seleccionar'}
                  </p>
                  <p className="text-[10px] text-slate-400 m-0 mt-0.5">
                    Formatos PDF, DOC, DOCX, Imágenes · Selección múltiple
                  </p>
                </div>
              </div>
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept=".pdf,.doc,.docx,image/*"
                multiple
                disabled={uploading}
                onChange={(e) => {
                  const newFiles = Array.from(e.target.files || [])
                  setFiles((prev) => [...prev, ...newFiles])
                  setError('')
                }}
              />
            </div>

            {/* Selected files list */}
            {files.length > 0 && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-widest m-0">
                    {files.length} archivo{files.length !== 1 ? 's' : ''} seleccionado
                    {files.length !== 1 ? 's' : ''}
                  </p>
                  <div className="max-h-[160px] overflow-y-auto space-y-1.5 scrollbar-none pr-1">
                    {files.map((f, idx) => (
                      <div
                        key={`${f.name}-${idx}`}
                        className={`flex items-center gap-3 p-2.5 rounded-xl border text-xs transition-all ${
                          uploading && currentFileIndex === idx
                            ? 'border-[var(--vp-coral)]/50 bg-[var(--vp-coral)]/5'
                            : uploading && currentFileIndex !== null && idx < currentFileIndex
                            ? 'border-emerald-200 bg-emerald-50/50'
                            : 'border-slate-100 bg-slate-50/60'
                        }`}
                      >
                        <span className="font-semibold text-slate-700 truncate flex-1">
                          {f.name}
                        </span>
                        <span className="text-[9px] text-slate-400 font-mono shrink-0 ml-2">
                          {(f.size / 1024 / 1024).toFixed(2)} MB
                        </span>
                        {!uploading && (
                          <button
                            type="button"
                            onClick={() => setFiles((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 border-none bg-transparent cursor-pointer ml-1"
                          >
                            <X size={13} />
                          </button>
                        )}
                        {uploading && currentFileIndex === idx && (
                          <span className="shrink-0 flex items-center justify-center text-[var(--vp-coral)]">
                            <Loader2 size={13} className="animate-spin" />
                          </span>
                        )}
                        {uploading && currentFileIndex !== null && idx < currentFileIndex && (
                          <span className="shrink-0 flex items-center justify-center text-emerald-500">
                            <CheckCircle size={13} />
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50/50">
          <button
            type="button"
            onClick={handleClose}
            disabled={uploading}
            className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 disabled:opacity-50 border-none bg-transparent cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleUpload}
            disabled={uploading || files.length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:scale-100 cursor-pointer border-none"
            style={{ background: 'var(--vp-coral)' }}
          >
            {uploading ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>
                  Subiendo (
                  {currentFileIndex !== null ? `${currentFileIndex + 1}/${files.length}` : '...'})
                </span>
              </>
            ) : (
              <>
                <FileUp size={13} />
                <span>Subir documentos</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
