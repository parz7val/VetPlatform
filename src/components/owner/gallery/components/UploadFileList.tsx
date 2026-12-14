import { X, Loader2, CheckCircle, Video, Play, Image as ImageIcon } from 'lucide-react'
import { isVideo } from '@/lib/media/mimeSniffer'

interface UploadFileListProps {
  uploadFiles: File[]
  uploadPreviews: string[]
  uploading: boolean
  currentUploadIndex: number | null
  onRemoveFile: (index: number) => void
}

export default function UploadFileList({
  uploadFiles,
  uploadPreviews,
  uploading,
  currentUploadIndex,
  onRemoveFile,
}: UploadFileListProps) {
  if (uploadFiles.length === 0) return null

  return (
    <div className="space-y-3">
      {uploadPreviews.some((p) => p !== '') && (
        <div className="grid grid-cols-4 gap-2">
          {uploadFiles.map((f, idx) => {
            const preview = uploadPreviews[idx]
            const isVid = isVideo(f.name, f.type) || f.type.startsWith('video/')
            return preview ? (
              <div
                key={idx}
                className="relative group aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-100"
              >
                {isVid ? (
                  <video
                    src={preview}
                    preload="metadata"
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <img
                    src={preview}
                    alt={f.name}
                    className="w-full h-full object-cover"
                  />
                )}
                {isVid && (
                  <div className="absolute inset-0 bg-black/20 flex items-center justify-center pointer-events-none">
                    <span className="w-6 h-6 rounded-full bg-black/60 text-white flex items-center justify-center">
                      <Play size={10} className="ml-0.5" fill="currentColor" />
                    </span>
                  </div>
                )}
                {!uploading && (
                  <button
                    type="button"
                    onClick={() => onRemoveFile(idx)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-slate-900/70 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity border-none cursor-pointer"
                  >
                    <X size={10} />
                  </button>
                )}
                {uploading && currentUploadIndex === idx && (
                  <div className="absolute inset-0 rounded-xl bg-black/50 flex items-center justify-center">
                    <Loader2 size={18} className="text-white animate-spin" />
                  </div>
                )}
                {uploading && currentUploadIndex !== null && idx < currentUploadIndex && (
                  <div className="absolute inset-0 rounded-xl bg-emerald-500/60 flex items-center justify-center">
                    <CheckCircle size={18} className="text-white" />
                  </div>
                )}
              </div>
            ) : null
          })}
        </div>
      )}

      <div className="space-y-1.5">
        <p className="text-[9px] uppercase font-bold text-slate-400 tracking-widest">
          {uploadFiles.length} foto{uploadFiles.length !== 1 ? 's' : ''} o vídeo
          {uploadFiles.length !== 1 ? 's' : ''} seleccionado
          {uploadFiles.length !== 1 ? 's' : ''}
        </p>
        <div className="max-h-[120px] overflow-y-auto space-y-1.5 scrollbar-none pr-1">
          {uploadFiles.map((f, idx) => (
            <div
              key={`${f.name}-${idx}`}
              className={`flex items-center gap-3 p-2 rounded-xl border text-xs transition-all ${
                uploading && currentUploadIndex === idx
                  ? 'border-[var(--vp-coral)]/50 bg-[var(--vp-coral)]/5'
                  : uploading && currentUploadIndex !== null && idx < currentUploadIndex
                  ? 'border-emerald-250 bg-emerald-50/50'
                  : 'border-slate-100 bg-slate-50/60'
              }`}
            >
              <span className="text-slate-400">
                {isVideo(f.name, f.type) || f.type.startsWith('video/') ? (
                  <Video size={13} />
                ) : (
                  <ImageIcon size={13} />
                )}
              </span>
              <span className="font-semibold text-slate-700 truncate flex-1">
                {f.name}
              </span>
              <span className="text-[9px] text-slate-400 font-mono">
                {(f.size / 1024 / 1024).toFixed(2)} MB
              </span>
              {!uploading && (
                <button
                  type="button"
                  onClick={() => onRemoveFile(idx)}
                  className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 border-none bg-transparent cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
