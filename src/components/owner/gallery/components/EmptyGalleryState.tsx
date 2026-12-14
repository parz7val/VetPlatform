import { Camera } from 'lucide-react'
import type { ActiveGalleryFolder } from '../types'

interface EmptyGalleryStateProps {
  isVet: boolean
  activeFolder: ActiveGalleryFolder
  onOpenUpload: () => void
}

export default function EmptyGalleryState({
  isVet,
  activeFolder,
  onOpenUpload,
}: EmptyGalleryStateProps) {
  const description = isVet
    ? 'Comparte imágenes clínicas, lesiones o evolución de tratamientos.'
    : activeFolder === 'shared'
    ? 'Sube fotos para que tu veterinario pueda ver el historial visual.'
    : 'Sube fotos privadas visibles únicamente para ti.'

  return (
    <div
      onClick={onOpenUpload}
      className="w-full border-[1.5px] border-dashed border-slate-200 rounded-2xl py-12 text-center bg-slate-50/40 cursor-pointer flex flex-col items-center justify-center gap-2 hover:border-[var(--vp-coral)] transition-all duration-200 animate-in fade-in"
    >
      <Camera size={32} strokeWidth={1.5} className="text-slate-400" />
      <p className="text-sm font-semibold text-slate-700 m-0">Añade fotos de tu mascota</p>
      <p className="text-xs text-slate-500 m-0 max-w-xs leading-relaxed px-4">{description}</p>
    </div>
  )
}
