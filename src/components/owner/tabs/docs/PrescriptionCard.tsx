'use client'

import React, { useState } from 'react'
import {
  Pill,
  MoreVertical,
  Printer,
  Share2,
  Trash2,
  ExternalLink,
  QrCode,
  Info,
} from 'lucide-react'
import type { Prescription } from '@/types'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import { formatDate } from '@/lib/utils/date'
import { PrescriptionQrModal } from './PrescriptionQrModal'

export interface PrescriptionCardProps {
  p: Prescription
  isVet: boolean
  openDropdownId: string | null
  setOpenDropdownId: (id: string | null) => void
  handleAnularClick: (id: string) => Promise<void>
  addToast: (msg: string, type?: 'success' | 'error') => void
  today: Date
}

export function PrescriptionCard({
  p,
  isVet,
  openDropdownId,
  setOpenDropdownId,
  handleAnularClick,
  addToast,
  today,
}: PrescriptionCardProps) {
  const expiry = getPrescriptionExpiryDate(p.created_at, p.medications)
  const isExpired = expiry < today
  const dateFormatted = formatDate(expiry, 'medium')
  const [showQrModal, setShowQrModal] = useState(false)
  const rxUrl = typeof window !== 'undefined' ? `${window.location.origin}/rx/${p.id}` : `/rx/${p.id}`

  const handleShare = () => {
    const shareUrl = `${window.location.origin}/rx/${p.id}`
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      (navigator as any)
        .share({
          title: `Receta Electrónica - ${p.medications?.map((m) => m.name).join(', ') || ''}`,
          text: `Receta veterinaria (Código: ${p.id.slice(0, 8).toUpperCase()})`,
          url: shareUrl,
        })
        .catch((err: unknown) => console.log('Share failed', err))
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard
        .writeText(shareUrl)
        .then(() => addToast('¡Enlace de receta copiado!', 'success'))
        .catch(() => {})
    }
  }

  return (
    <>
      <div className="bg-white border border-slate-200 rounded-2xl p-5 hover:shadow-md transition-all duration-200 flex flex-col justify-between relative">
        <div>
          {/* Card Header */}
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Pill size={15} className="text-vp-coral" />
              <span className="text-xs font-bold text-slate-700">
                Receta •{' '}
                {formatDate(p.created_at, 'medium')}
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-lg ${
                  isExpired ? 'bg-slate-100 text-slate-500' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {isExpired ? `Venció el ${dateFormatted}` : `Vence el ${dateFormatted}`}
              </span>
            </div>

            {isVet ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setOpenDropdownId(openDropdownId === p.id ? null : p.id)
                  }}
                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 transition-colors border-none bg-transparent cursor-pointer"
                >
                  <MoreVertical size={16} />
                </button>
                {openDropdownId === p.id && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setOpenDropdownId(null)} />
                    <div className="absolute right-0 mt-1 w-36 bg-white border border-slate-200 rounded-xl shadow-lg z-20 py-1 overflow-hidden">
                      <a
                        href={`/vet/prescriptions/${p.id}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setOpenDropdownId(null)}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 no-underline"
                      >
                        <Printer size={14} className="text-slate-400" />
                        Imprimir
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenDropdownId(null)
                          handleShare()
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 border-none bg-transparent cursor-pointer"
                      >
                        <Share2 size={14} className="text-slate-400" />
                        Compartir
                      </button>
                      <div className="border-t border-slate-100 my-1" />
                      <button
                        type="button"
                        onClick={() => handleAnularClick(p.id)}
                        className="w-full px-3 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2 border-none bg-transparent cursor-pointer"
                      >
                        <Trash2 size={14} className="text-rose-400" />
                        Anular
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <a
                  href={`/rx/${p.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 font-semibold transition-colors no-underline"
                >
                  <ExternalLink size={13} />
                  Ver
                </a>
                <button
                  type="button"
                  onClick={() => setShowQrModal(true)}
                  className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-800 font-semibold transition-colors border-none bg-transparent cursor-pointer"
                >
                  <QrCode size={13} />
                  QR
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
            )}
          </div>

          {/* Medications badges */}
          <div className="flex flex-wrap gap-1.5 my-4">
            {p.medications?.map((m, idx) => (
              <span
                key={idx}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium border border-blue-100"
              >
                <Pill size={11} className="text-blue-500" />
                {m.name} - {m.dose} ({m.frequency} / {m.duration})
              </span>
            ))}
          </div>
        </div>

        {/* Diet and Notes footer */}
        {(p.diet_instructions || p.general_notes) && (
          <div className="pt-3 border-t border-slate-100 flex items-start gap-2">
            <Info size={14} className="shrink-0 text-slate-400 mt-0.5" />
            <div className="flex-1 min-w-0">
              {p.diet_instructions && (
                <p className="text-xs text-slate-600 truncate m-0 mb-0.5">
                  <span className="font-bold">Dieta:</span> {p.diet_instructions}
                </p>
              )}
              {p.general_notes && (
                <p className="text-xs text-slate-500 truncate m-0">
                  <span className="font-bold">Notas:</span> {p.general_notes}
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <PrescriptionQrModal
        isOpen={showQrModal}
        onClose={() => setShowQrModal(false)}
        prescriptionId={p.id}
        rxUrl={rxUrl}
        addToast={addToast}
      />
    </>
  )
}
