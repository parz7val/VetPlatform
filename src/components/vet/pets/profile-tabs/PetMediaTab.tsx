'use client'

import React, { useState } from 'react'
import { Plus, Video, Play, Images, Trash2, Archive, Loader2 } from 'lucide-react'
import { formatDate } from '@/lib/pet-profile/vitals-calculator'
import FluidImageViewer, { FluidImageItem } from '@/components/shared/FluidImageViewer'
import { downloadBatchAsZip, type BatchProgress } from '@/lib/media/batchDownloader'
import { isVideo } from '@/lib/media/mimeSniffer'

interface PetMediaTabProps {
  filteredMedia: any[]
  mediaTab: 'todos' | 'fotos' | 'videos'
  setMediaTab: (tab: 'todos' | 'fotos' | 'videos') => void
  setShowUploadModal: (val: boolean) => void
  setUploadType: (type: 'photo' | 'document') => void
  handleDeleteFile: (id: string, type: 'photo' | 'document') => void
}

export default function PetMediaTab({
  filteredMedia,
  mediaTab,
  setMediaTab,
  setShowUploadModal,
  setUploadType,
  handleDeleteFile,
}: PetMediaTabProps) {
  const [activePhotoIndex, setActivePhotoIndex] = useState<number | null>(null)
  const [isBatchDownloading, setIsBatchDownloading] = useState(false)
  const [batchProgress, setBatchProgress] = useState<BatchProgress | null>(null)

  const isItemVideo = (item: any) => Boolean(item.isVideo || item.file_type === 'video' || isVideo(item.file_name || '', item.mime_type))

  // Map to FluidImageItem
  const fluidImages: FluidImageItem[] = filteredMedia.map((item, idx) => ({
    id: item.id || `media-${idx}`,
    url: item.publicUrl || '',
    title: item.notes || item.file_name || `Archivo #${idx + 1}`,
    description: item.notes,
    createdAt: item.created_at,
    fileType: isItemVideo(item) ? 'video' : 'photo',
    mimeType: item.mime_type,
  }))

  const handleDownloadAll = async () => {
    if (fluidImages.length === 0 || isBatchDownloading) return
    setIsBatchDownloading(true)
    try {
      await downloadBatchAsZip({
        items: fluidImages,
        zipFilename: `paciente_fotos_lote_${fluidImages.length}`,
        concurrency: 3,
        onProgress: setBatchProgress,
      })
    } catch (err) {
      console.error('Error in batch download:', err)
    } finally {
      setIsBatchDownloading(false)
      setBatchProgress(null)
    }
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200/70 p-6 shadow-sm space-y-6 animate-in fade-in duration-200">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="w-1.5 h-6 rounded-full bg-vp-coral" />
          <h2 className="text-base font-bold text-slate-800 display-font">Fotos y vídeos</h2>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-slate-100 p-1 rounded-xl gap-0.5 border border-slate-200/40">
            {(['todos', 'fotos', 'videos'] as const).map(t => (
              <button
                key={t}
                onClick={() => setMediaTab(t)}
                className={`px-3 py-1 rounded-lg text-[10px] font-bold capitalize transition-all cursor-pointer ${
                  mediaTab === t ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          {fluidImages.length > 1 && (
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={isBatchDownloading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200/70 transition-all border border-slate-200/50 cursor-pointer disabled:opacity-50"
              title="Descargar todas las fotos en archivo ZIP"
            >
              {isBatchDownloading ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>{batchProgress?.percent || 0}%</span>
                </>
              ) : (
                <>
                  <Archive size={13} className="text-slate-500" />
                  <span>Descargar Lote (.ZIP)</span>
                </>
              )}
            </button>
          )}

          <button
            onClick={() => {
              setUploadType('photo')
              setShowUploadModal(true)
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 active:scale-[0.98] cursor-pointer"
            style={{ background: 'var(--vp-coral)' }}
          >
            <Plus size={13} strokeWidth={2.5} />
            <span>Subir imagen/vídeo</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {filteredMedia.map((item, idx) => (
          <div
            key={item.id}
            onClick={() => {
              if (item.publicUrl) {
                setActivePhotoIndex(idx)
              }
            }}
            className="group relative flex flex-col gap-2 bg-slate-50/50 border border-slate-100 p-2.5 rounded-2xl cursor-pointer hover:border-vp-coral/40 transition-all"
          >
            <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-200 flex items-center justify-center">
              {item.publicUrl ? (
                isItemVideo(item) ? (
                  <div className="w-full h-full relative bg-slate-900 flex items-center justify-center">
                    <video
                      src={item.publicUrl}
                      preload="metadata"
                      muted
                      playsInline
                      className="w-full h-full object-cover group-hover:scale-105 transition-all pointer-events-none"
                    />
                    <div className="absolute inset-0 bg-black/25 flex items-center justify-center group-hover:bg-black/10 transition-colors pointer-events-none">
                      <span className="w-8 h-8 rounded-full bg-black/60 backdrop-blur-sm text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play size={14} className="ml-0.5" fill="currentColor" />
                      </span>
                    </div>
                  </div>
                ) : (
                  <img src={item.publicUrl} alt={item.notes} className="w-full h-full object-cover group-hover:scale-105 transition-all" />
                )
              ) : (
                <div 
                  className="w-full h-full flex items-center justify-center text-white"
                  style={{ background: item.bgGradient || 'linear-gradient(135deg, #64748b, #334155)' }}
                >
                  {isItemVideo(item) ? (
                    <span className="w-10 h-10 rounded-full bg-black/45 flex items-center justify-center">
                      <Video size={18} />
                    </span>
                  ) : (
                    <Images size={24} />
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  if (confirm('¿Eliminar esta imagen/vídeo?')) {
                    handleDeleteFile(item.id, 'photo')
                  }
                }}
                className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/50 hover:bg-red-600 text-white opacity-0 group-hover:opacity-100 transition-all cursor-pointer z-10"
                title="Eliminar archivo"
              >
                <Trash2 size={12} />
              </button>
            </div>

            <div>
              <p className="text-xs font-bold text-slate-700 truncate">{item.notes || item.file_name || 'Sin título'}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{formatDate(item.created_at || '2026-04-15')}</p>
            </div>
          </div>
        ))}
      </div>

      {/* ── Ultra-fluid Image Viewer Modal ── */}
      <FluidImageViewer
        images={fluidImages}
        initialIndex={activePhotoIndex ?? 0}
        isOpen={activePhotoIndex !== null}
        onClose={() => setActivePhotoIndex(null)}
        onIndexChange={setActivePhotoIndex}
        onDelete={(id) => handleDeleteFile(String(id), 'photo')}
        canDelete={true}
      />
    </div>
  )
}
