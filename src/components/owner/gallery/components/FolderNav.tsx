import { Lock, Unlock } from 'lucide-react'
import type { ActiveGalleryFolder } from '../types'

interface FolderNavProps {
  activeFolder: ActiveGalleryFolder
  onFolderChange: (folder: ActiveGalleryFolder) => void
}

export default function FolderNav({ activeFolder, onFolderChange }: FolderNavProps) {
  return (
    <div className="flex bg-slate-100 rounded-xl p-1 gap-1 border border-slate-200/50">
      <button
        type="button"
        onClick={() => onFolderChange('shared')}
        className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer border-none ${
          activeFolder === 'shared'
            ? 'bg-white text-slate-800 shadow-sm border border-slate-200/40'
            : 'bg-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
        }`}
      >
        <Unlock size={13} className="text-slate-500" />
        Historial Compartido
      </button>
      <button
        type="button"
        onClick={() => onFolderChange('private')}
        className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer border-none ${
          activeFolder === 'private'
            ? 'bg-white text-slate-800 shadow-sm border border-slate-200/40'
            : 'bg-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
        }`}
      >
        <Lock size={13} className="text-slate-500" />
        Fotos Privadas
      </button>
    </div>
  )
}
