'use client'

import React, { useState } from 'react'
import {
  BookOpen,
  ShieldCheck,
  Pill,
  FileText,
  Calendar,
  ExternalLink,
  Share2,
  Loader2,
} from 'lucide-react'
import type { PetFile } from '@/types'
import { formatDate } from '@/lib/utils/date'

export interface DocCardProps {
  doc: PetFile
  addToast: (msg: string, type?: 'success' | 'error') => void
}

export function DocCard({ doc, addToast }: DocCardProps) {
  const [isOpening, setIsOpening] = useState(false)

  const getCategoryIconAndTheme = () => {
    if (doc.category === 'passport') {
      return { icon: <BookOpen size={20} strokeWidth={2} />, color: 'var(--vp-brand)', bg: 'var(--vp-brand-soft)' }
    }
    if (doc.category?.startsWith('insurance')) {
      return { icon: <ShieldCheck size={20} strokeWidth={2} />, color: '#0d9488', bg: '#f0fdfa' }
    }
    if (doc.category === 'uploaded_prescriptions' || doc.category === 'prescriptions') {
      return { icon: <Pill size={20} strokeWidth={2} />, color: '#8b5cf6', bg: '#f5f3ff' }
    }
    return { icon: <FileText size={20} strokeWidth={2} />, color: '#1e40af', bg: '#eff6ff' }
  }
  const { icon, color, bg } = getCategoryIconAndTheme()

  const handleOpenDoc = async () => {
    if (isOpening) return
    setIsOpening(true)
    try {
      const res = await fetch(`/api/files/${doc.id}`)
      const data = await res.json()
      if (!res.ok || !data.url) {
        addToast(data.error || 'El documento no está disponible en este momento.', 'error')
        return
      }
      window.open(data.url, '_blank', 'noopener,noreferrer')
    } catch {
      addToast('Error de conexión al abrir el documento.', 'error')
    } finally {
      setIsOpening(false)
    }
  }

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/api/files/${doc.id}?redirect=true`
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      (navigator as any).share({
        title: doc.notes || doc.file_name || 'Documento Clínico',
        text: `Documento de mascota: ${doc.notes || doc.file_name || 'Informe'}`,
        url: shareUrl,
      }).catch((err: any) => console.log('Share failed', err))
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(shareUrl)
        .then(() => addToast('¡Enlace del documento copiado!', 'success'))
        .catch(() => {})
    }
  }

  return (
    <div className="bg-white rounded-2xl p-4 flex gap-3.5 items-start border border-slate-150 hover:shadow-sm transition-all duration-200">
      <div 
        className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center" 
        style={{ background: bg, color }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-slate-800 m-[0_0_4px] whitespace-nowrap overflow-hidden text-ellipsis">
          {doc.notes || doc.file_name || 'Documento'}
        </p>
        <p className="text-[11px] text-slate-400 font-semibold m-0 flex items-center gap-1">
          <Calendar size={11} />
          {formatDate(doc.created_at, 'short')}
        </p>
      </div>
      <div className="flex items-center gap-3 self-center shrink-0">
        <button
          type="button"
          onClick={handleOpenDoc}
          disabled={isOpening}
          className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900 font-semibold transition-colors border-none bg-transparent cursor-pointer p-0 disabled:opacity-50"
        >
          {isOpening ? <Loader2 size={13} className="animate-spin text-vp-coral" /> : <ExternalLink size={13} />}
          <span>{isOpening ? 'Abriendo…' : 'Abrir'}</span>
        </button>
        
        <button
          type="button"
          onClick={handleShare}
          className="inline-flex items-center gap-1 text-xs text-vp-coral hover:text-vp-coral-dark font-semibold transition-colors border-none bg-transparent cursor-pointer p-0"
        >
          <Share2 size={13} />
          Compartir
        </button>
      </div>
    </div>
  )
}
