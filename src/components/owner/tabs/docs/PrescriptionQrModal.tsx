'use client'

import React, { useState, useEffect } from 'react'
import { X, Loader2 } from 'lucide-react'

export interface PrescriptionQrModalProps {
  isOpen: boolean
  onClose: () => void
  prescriptionId: string
  rxUrl: string
  addToast: (msg: string, type?: 'success' | 'error') => void
}

export function PrescriptionQrModal({
  isOpen,
  onClose,
  prescriptionId,
  rxUrl,
  addToast,
}: PrescriptionQrModalProps) {
  const [qrDataUrl, setQrDataUrl] = useState('')

  useEffect(() => {
    if (!isOpen || qrDataUrl) return

    let isMounted = true
    import('qrcode')
      .then((QRCodeModule) => {
        const QRCode = QRCodeModule.default
        return QRCode.toDataURL(rxUrl, {
          width: 260,
          margin: 2,
          color: { dark: '#1a1a1a', light: '#ffffff' },
          errorCorrectionLevel: 'M',
        })
      })
      .then((dataUrl) => {
        if (isMounted) setQrDataUrl(dataUrl)
      })
      .catch((e) => {
        console.error('QR generation failed', e)
      })

    return () => {
      isMounted = false
    }
  }, [isOpen, rxUrl, qrDataUrl])

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4 animate-in fade-in"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xs w-full overflow-hidden animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <p className="text-sm font-bold text-slate-800 m-0">Código QR — Receta</p>
            <p className="text-[11px] text-slate-400 m-0 mt-0.5 font-mono">
              {prescriptionId.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 border-none bg-transparent cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex items-center justify-center p-6 bg-slate-50 border-b border-slate-100">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="QR de receta"
              className="w-48 h-48 rounded-xl border-4 border-white shadow-md"
            />
          ) : (
            <div className="w-48 h-48 rounded-xl bg-slate-100 flex items-center justify-center">
              <Loader2 size={24} className="animate-spin text-slate-400" />
            </div>
          )}
        </div>

        <div className="px-5 py-4 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 m-0">
            Dirección verificación
          </p>
          <p className="text-[11px] text-slate-500 font-mono break-all m-0">{rxUrl}</p>
        </div>

        <div className="px-5 pb-4 flex gap-2">
          {qrDataUrl && (
            <button
              type="button"
              onClick={() => {
                const link = document.createElement('a')
                link.download = `receta-${prescriptionId.slice(0, 8).toUpperCase()}-qr.png`
                link.href = qrDataUrl
                link.click()
              }}
              className="flex-1 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border-none cursor-pointer transition-colors"
            >
              Descargar
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard
                .writeText(rxUrl)
                .then(() => {
                  addToast('¡Enlace copiado!', 'success')
                  onClose()
                })
                .catch(() => {})
            }}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white border-none cursor-pointer transition-colors"
            style={{ background: 'var(--vp-coral)' }}
          >
            Copiar enlace
          </button>
        </div>
      </div>
    </div>
  )
}
