'use client'

import { useState, useEffect, useRef } from 'react'
import {
  Share2, Link2, Mail, MessageSquare, QrCode, Check,
  X, Printer, ChevronDown, ExternalLink
} from 'lucide-react'
import QRCode from 'qrcode'

interface ReportShareClientProps {
  reportId: string
  petName: string
  vetName: string
  visitDateFormatted: string
  reason: string
}

export default function ReportShareClient({
  reportId,
  petName,
  vetName,
  visitDateFormatted,
  reason
}: ReportShareClientProps) {
  const [showShareMenu, setShowShareMenu] = useState(false)
  const [showQRModal, setShowQRModal] = useState(false)
  const [copied, setCopied] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [isShareSupported, setIsShareSupported] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const url = `${window.location.origin}/vet/informes/${reportId}`
    setShareUrl(url)
    if (typeof navigator !== 'undefined' && (navigator as any).share) {
      setIsShareSupported(true)
    }
  }, [reportId])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowShareMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const generateQR = async () => {
    if (!shareUrl) return
    try {
      const dataUrl = await QRCode.toDataURL(shareUrl, {
        width: 300,
        margin: 2,
        color: { dark: '#1a1a1a', light: '#ffffff' },
        errorCorrectionLevel: 'M'
      })
      setQrDataUrl(dataUrl)
    } catch (e) {
      console.error('QR generation failed', e)
    }
  }

  const handleCopyLink = async () => {
    if (!shareUrl) return
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
      setShowShareMenu(false)
    } catch {
      // fallback
      const ta = document.createElement('textarea')
      ta.value = shareUrl
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    }
  }

  const handleOpenQR = async () => {
    setShowShareMenu(false)
    await generateQR()
    setShowQRModal(true)
  }

  const handleEmail = () => {
    const subject = encodeURIComponent(`Informe Clínico - ${petName} (${reason})`)
    const body = encodeURIComponent(
      `Hola,\n\nTe comparto el informe clínico de la consulta de ${petName} realizada por el/la Dr/a. ${vetName}.\n\nFecha: ${visitDateFormatted}\nMotivo: ${reason}\n\nAccede al informe digital en:\n${shareUrl}\n\nVetPlatform – Salud y Bienestar Animal`
    )
    window.open(`mailto:?subject=${subject}&body=${body}`)
    setShowShareMenu(false)
  }

  const handleInAppMessage = () => {
    const messageBody = encodeURIComponent(
      `📋 Informe Clínico de ${petName}\n🗓️ Fecha: ${visitDateFormatted}\n🔗 Enlace: ${shareUrl}`
    )
    window.open(`/owner/messages/new?subject=${encodeURIComponent(`Informe de ${petName}`)}&body=${messageBody}`)
    setShowShareMenu(false)
  }

  const handlePrint = () => {
    window.print()
  }

  const handleDownloadQR = () => {
    if (!qrDataUrl) return
    const link = document.createElement('a')
    link.download = `informe-${reportId.slice(0, 8)}-qr.png`
    link.href = qrDataUrl
    link.click()
  }

  return (
    <>
      {/* Action Bar */}
      <div className="psc-action-bar no-print">
        <div className="psc-actions">
          {/* Print */}
          <button
            onClick={handlePrint}
            className="vp-btn vp-btn-secondary vp-btn-sm"
          >
            <Printer size={14} />
            <span>Imprimir</span>
          </button>

          {/* Share dropdown */}
          <div className="psc-share-wrapper" ref={menuRef}>
            <button
              onClick={() => setShowShareMenu(v => !v)}
              className="vp-btn vp-btn-primary vp-btn-sm"
            >
              <Share2 size={14} />
              <span>Compartir</span>
              <ChevronDown size={12} className={`psc-chevron ${showShareMenu ? 'open' : ''}`} />
            </button>

            {showShareMenu && (
              <div className="psc-share-menu">
                {isShareSupported && (
                  <button
                    onClick={() => {
                      if (typeof navigator !== 'undefined' && (navigator as any).share) {
                        (navigator as any).share({
                          title: `Informe Clínico de ${petName}`,
                          text: `Consulta de ${petName} - ${reason}`,
                          url: shareUrl
                        }).catch(() => {});
                      }
                      setShowShareMenu(false);
                    }}
                    className="psc-menu-item font-semibold"
                  >
                    <Share2 size={14} className="text-vp-coral" />
                    <span>Compartir sistema</span>
                  </button>
                )}

                <button onClick={handleCopyLink} className="psc-menu-item font-semibold">
                  {copied ? <Check size={14} className="text-emerald-600" /> : <Link2 size={14} className="text-slate-500" />}
                  <span>{copied ? 'Copiado!' : 'Copiar enlace'}</span>
                </button>

                <button onClick={handleOpenQR} className="psc-menu-item font-semibold">
                  <QrCode size={14} className="text-slate-500" />
                  <span>Código QR</span>
                </button>

                <button onClick={handleEmail} className="psc-menu-item font-semibold">
                  <Mail size={14} className="text-slate-500" />
                  <span>Enviar por Email</span>
                </button>

                <button onClick={handleInAppMessage} className="psc-menu-item font-semibold">
                  <MessageSquare size={14} className="text-slate-500" />
                  <span>Mensaje en Chat</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* QR Modal */}
      {showQRModal && (
        <div className="psc-modal-overlay no-print" onClick={() => setShowQRModal(false)}>
          <div className="psc-modal" onClick={e => e.stopPropagation()}>
            <div className="psc-modal-header">
              <div>
                <h3 className="psc-modal-title">Código QR del Informe</h3>
                <p className="psc-modal-sub">Escanea para abrir en cualquier dispositivo</p>
              </div>
              <button onClick={() => setShowQRModal(false)} className="psc-modal-close">
                <X size={16} />
              </button>
            </div>

            <div className="psc-qr-container">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR Code" className="psc-qr-img" />
              ) : (
                <div className="psc-qr-placeholder">Generando QR...</div>
              )}
            </div>

            <div className="psc-modal-info">
              <p className="psc-modal-info-label">Paciente</p>
              <p className="psc-modal-info-val">{petName}</p>

              <div style={{ height: 12 }} />

              <p className="psc-modal-info-label">Enlace Directo</p>
              <div className="psc-url-row">
                <span className="psc-url-text">{shareUrl}</span>
                <a href={shareUrl} target="_blank" rel="noreferrer" className="psc-url-open" title="Abrir enlace">
                  <ExternalLink size={12} />
                </a>
              </div>
            </div>

            <div className="psc-modal-actions">
              <button onClick={() => setShowQRModal(false)} className="vp-btn vp-btn-secondary vp-btn-sm font-bold">
                Cerrar
              </button>
              <button onClick={handleDownloadQR} className="vp-btn vp-btn-primary vp-btn-sm font-bold">
                Descargar PNG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shared Styles matching PrescriptionShareClient */}
      <style>{`
        .psc-action-bar {
          display: flex;
          justify-content: flex-end;
          align-items: center;
        }
        .psc-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .psc-share-wrapper {
          position: relative;
        }
        .psc-chevron {
          transition: transform var(--vp-t-fast);
        }
        .psc-chevron.open {
          transform: rotate(180deg);
        }
        .psc-share-menu {
          position: absolute;
          right: 0;
          top: calc(100% + 6px);
          background: var(--vp-white);
          border: var(--vp-border-width) solid var(--vp-border-md);
          border-radius: var(--vp-r-sm);
          box-shadow: var(--vp-shadow-md);
          min-width: 170px;
          padding: 6px 0;
          z-index: 50;
          display: flex;
          flex-direction: column;
        }
        .psc-menu-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 8px 14px;
          background: transparent;
          border: none;
          font-family: var(--vp-font-body);
          font-size: 12px;
          color: var(--vp-ink);
          text-align: left;
          cursor: pointer;
          transition: background var(--vp-t-fast);
        }
        .psc-menu-item:hover {
          background: var(--vp-bg);
        }
        .psc-modal-overlay {
          position: fixed;
          left: 0;
          top: 0;
          right: 0;
          bottom: 0;
          background: rgba(0, 0, 0, 0.4);
          backdrop-filter: blur(4px);
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
        }
        .psc-modal {
          background: var(--vp-white);
          border-radius: var(--vp-r-lg);
          max-width: 400px;
          width: 100%;
          box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
          border: var(--vp-border-width) solid var(--vp-border);
          overflow: hidden;
        }
        .psc-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 20px;
          border-bottom: var(--vp-border-width) solid var(--vp-border);
        }
        .psc-modal-title {
          font-family: var(--vp-font-display);
          font-size: 16px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
        }
        .psc-modal-sub {
          font-size: 12px;
          color: var(--vp-muted);
          margin: 2px 0 0;
        }
        .psc-modal-close {
          background: var(--vp-surface);
          border: none;
          border-radius: var(--vp-r-xs);
          padding: 6px;
          cursor: pointer;
          color: var(--vp-muted);
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
          display: flex;
          align-items: center;
        }
        .psc-modal-close:hover {
          background: var(--vp-border);
          color: var(--vp-ink);
        }
        .psc-qr-container {
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: var(--vp-bg);
          border-bottom: var(--vp-border-width) solid var(--vp-border);
        }
        .psc-qr-img {
          width: 190px;
          height: 190px;
          border-radius: var(--vp-r-md);
          border: 4px solid var(--vp-white);
          box-shadow: var(--vp-shadow-sm);
        }
        .psc-qr-placeholder {
          width: 190px;
          height: 190px;
          background: var(--vp-surface);
          border-radius: var(--vp-r-md);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 13px;
          color: var(--vp-muted);
        }
        .psc-modal-info {
          padding: 18px 20px;
        }
        .psc-modal-info-label {
          font-size: 10px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--vp-muted);
          margin: 0 0 2px;
        }
        .psc-modal-info-val {
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
        }
        .psc-url-row {
          display: flex;
          align-items: center;
          gap: 8px;
          background: var(--vp-bg);
          border: var(--vp-border-width) solid var(--vp-border);
          border-radius: var(--vp-r-xs);
          padding: 6px 10px;
          margin-top: 4px;
        }
        .psc-url-text {
          font-size: 11px;
          color: var(--vp-muted);
          flex: 1;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .psc-url-open {
          background: transparent;
          border: none;
          cursor: pointer;
          color: var(--vp-brand);
          padding: 2px;
          display: flex;
          align-items: center;
        }
        .psc-modal-actions {
          display: flex;
          gap: 10px;
          padding: 16px 20px;
          border-top: var(--vp-border-width) solid var(--vp-border);
          background: var(--vp-bg);
        }
        .psc-modal-actions button {
          flex: 1;
          justify-content: center;
        }
      `}</style>
    </>
  )
}
