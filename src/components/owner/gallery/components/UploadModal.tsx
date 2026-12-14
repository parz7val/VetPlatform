import { useRef, type FormEvent } from 'react'
import {
  FileUp,
  X,
  AlertCircle,
  Unlock,
  Lock,
  Loader2,
} from 'lucide-react'
import type { ActiveGalleryFolder } from '../types'
import UploadFileList from './UploadFileList'

interface UploadModalProps {
  isOpen: boolean
  isVet: boolean
  activeFolder: ActiveGalleryFolder
  onFolderChange: (folder: ActiveGalleryFolder) => void
  uploadFiles: File[]
  uploadPreviews: string[]
  uploadNotes: string
  setUploadNotes: (notes: string) => void
  uploadError: string
  uploading: boolean
  currentUploadIndex: number | null
  isDragging: boolean
  setIsDragging: (dragging: boolean) => void
  onFilesSelected: (files: FileList) => void
  onRemoveFile: (index: number) => void
  onClose: () => void
  onSubmit: (e: FormEvent) => void
}

export default function UploadModal({
  isOpen,
  isVet,
  activeFolder,
  onFolderChange,
  uploadFiles,
  uploadPreviews,
  uploadNotes,
  setUploadNotes,
  uploadError,
  uploading,
  currentUploadIndex,
  isDragging,
  setIsDragging,
  onFilesSelected,
  onRemoveFile,
  onClose,
  onSubmit,
}: UploadModalProps) {
  const fileUploadInputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200"
      onClick={() => !uploading && onClose()}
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
              <h3 className="text-sm font-bold text-slate-800 display-font leading-none">
                Subir fotos o vídeos
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5 font-medium">
                {!isVet && activeFolder === 'private'
                  ? 'Subiendo a Fotos Privadas'
                  : 'Subiendo a Galería Compartida'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !uploading && onClose()}
            disabled={uploading}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors border-none bg-transparent cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="overflow-y-auto flex-1">
          <form
            onSubmit={onSubmit}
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
              onFilesSelected(e.dataTransfer.files)
            }}
          >
            {/* Error */}
            {uploadError && (
              <div className="p-3 rounded-2xl bg-red-50 border border-red-100 text-xs font-semibold text-red-600 flex items-center gap-2">
                <AlertCircle size={13} />
                {uploadError}
              </div>
            )}

            {/* Folder/Privacy Selector for Owners inside modal */}
            {!isVet && (
              <div className="space-y-1.5">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                  Carpeta de Destino
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onFolderChange('shared')}
                    disabled={uploading}
                    className={`flex-1 py-2 px-3 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeFolder === 'shared'
                        ? 'border-[var(--vp-coral)] bg-[var(--vp-coral)] text-white'
                        : 'border-slate-200 text-slate-500 bg-white hover:border-slate-350'
                    }`}
                  >
                    <Unlock size={11} />
                    Historial Compartido
                  </button>
                  <button
                    type="button"
                    onClick={() => onFolderChange('private')}
                    disabled={uploading}
                    className={`flex-1 py-2 px-3 rounded-xl text-[11px] font-bold border transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      activeFolder === 'private'
                        ? 'border-[var(--vp-coral)] bg-[var(--vp-coral)] text-white'
                        : 'border-slate-200 text-slate-500 bg-white hover:border-slate-350'
                    }`}
                  >
                    <Lock size={11} />
                    Fotos Privadas
                  </button>
                </div>
              </div>
            )}

            {/* Notes */}
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Descripción / Notas (común)
              </label>
              <input
                type="text"
                placeholder="Ej. Control de la patita, Vacaciones 2026..."
                value={uploadNotes}
                onChange={(e) => setUploadNotes(e.target.value)}
                disabled={uploading}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral)]/10 transition-all font-medium"
              />
            </div>

            {/* Drop Zone */}
            <div
              onClick={() => !uploading && fileUploadInputRef.current?.click()}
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
                    {isDragging ? 'Suelta las fotos aquí' : 'Arrastra o haz clic para seleccionar'}
                  </p>
                  <p className="text-[10px] text-slate-400 m-0 mt-0.5">
                    Formatos JPG, PNG, WEBP, GIF, MP4 · Selección múltiple
                  </p>
                </div>
              </div>
              <input
                ref={fileUploadInputRef}
                type="file"
                className="hidden"
                accept="image/*,video/*,.mp4,.mov,.3gp,.3gpp,.webm,.m4v,.mkv"
                multiple
                disabled={uploading}
                onChange={(e) => e.target.files && onFilesSelected(e.target.files)}
              />
            </div>

            {/* Selected Files & Previews */}
            <UploadFileList
              uploadFiles={uploadFiles}
              uploadPreviews={uploadPreviews}
              uploading={uploading}
              currentUploadIndex={currentUploadIndex}
              onRemoveFile={onRemoveFile}
            />
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50/50">
          <button
            type="button"
            onClick={onClose}
            disabled={uploading}
            className="px-4 py-2 text-xs font-bold text-slate-500 hover:text-slate-700 disabled:opacity-50 border-none bg-transparent cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onSubmit}
            disabled={uploading || uploadFiles.length === 0}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 disabled:scale-100 cursor-pointer border-none"
            style={{ background: 'var(--vp-coral)' }}
          >
            {uploading ? (
              <>
                <Loader2 size={13} className="animate-spin" />
                <span>
                  Subiendo (
                  {currentUploadIndex !== null
                    ? `${currentUploadIndex + 1}/${uploadFiles.length}`
                    : '...'}
                  )
                </span>
              </>
            ) : (
              <>
                <FileUp size={13} />
                <span>Subir a la galería</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}
