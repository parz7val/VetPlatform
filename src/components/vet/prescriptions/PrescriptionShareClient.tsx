'use client'

import { useState, useEffect, useRef } from 'react'
import {
  Share2, Link2, Mail, MessageSquare, QrCode, Check,
  X, Printer, ChevronDown, ExternalLink
} from 'lucide-react'
import QRCode from 'qrcode'

interface PrescriptionShareClientProps {
  prescriptionId: string
  prescriptionCode: string
  petName: string
  vetName: string
  expiryDateFormatted: string
}

export default function PrescriptionShareClient({
  prescriptionId,
  prescriptionCode,
  petName,
  vetName,
  expiryDateFormatted,
}: PrescriptionShareClientProps) {
  const [showShareMenu, setShowShareMenu] = useState(false)
  const [showQRModal, setShowQRModal] = useState(false)
  const [copied, setCopied] = useState(false)
  const [qrDataUrl, setQrDataUrl] = useState('')
  const [shareUrl, setShareUrl] = useState('')
  const [isShareSupported, setIsShareSupported] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const url = `${window.location.origin}/rx/${prescriptionId}`
      setShareUrl(url)
    }
    if (typeof navigator !== 'undefined' && 'share' in navigator) {
      setIsShareSupported(true)
    }
  }, [prescriptionId])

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
    const subject = encodeURIComponent(`Receta Electrónica - ${petName} (${prescriptionCode})`)
    const body = encodeURIComponent(
      `Hola,\n\nTe comparto la receta veterinaria de ${petName} emitida por el/la Dr/a. ${vetName}.\n\nCódigo de receta: ${prescriptionCode}\nVencimiento: ${expiryDateFormatted}\n\nAccede al documento digital en:\n${shareUrl}\n\nVetPlatform – Salud y Bienestar Animal`
    )
    window.open(`mailto:?subject=${subject}&body=${body}`)
    setShowShareMenu(false)
  }

  const handleInAppMessage = () => {
    const messageBody = encodeURIComponent(
      `📋 Receta ${prescriptionCode} para ${petName}\n🗓️ Vence: ${expiryDateFormatted}\n🔗 Enlace: ${shareUrl}`
    )
    window.open(`/owner/messages/new?subject=${encodeURIComponent(`Receta ${prescriptionCode}`)}&body=${messageBody}`)
    setShowShareMenu(false)
  }

  const handlePrint = () => {
    window.print()
  }

  const handleDownloadQR = () => {
    if (!qrDataUrl) return
    const link = document.createElement('a')
    link.download = `receta-${prescriptionCode}-qr.png`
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
                  <>
                    <button
                      onClick={async () => {
                        try {
                          const nav = navigator as Navigator & { share?: (data: { title: string; text: string; url: string }) => Promise<void> }
                          if (nav.share) {
                            await nav.share({
                              title: `Receta Electrónica - ${petName}`,
                              text: `Receta veterinaria de ${petName} (Código: ${prescriptionCode})`,
                              url: shareUrl
                            })
                          }
                        } catch (err) {
                          console.log('Share failed', err)
                        }
                        setShowShareMenu(false)
                      }}
                      className="psc-menu-item"
                    >
                      <span className="psc-menu-icon link" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}>
                        <Share2 size={14} />
                      </span>
                      <div>
                        <p className="psc-menu-label">Compartir...</p>
                        <p className="psc-menu-sub">Compartir con otras apps</p>
                      </div>
                    </button>
                    <div className="psc-menu-divider" />
                  </>
                )}

                <button onClick={handleCopyLink} className="psc-menu-item">
                  <span className="psc-menu-icon link">
                    {copied ? <Check size={14} /> : <Link2 size={14} />}
                  </span>
                  <div>
                    <p className="psc-menu-label">{copied ? '¡Copiado!' : 'Copiar enlace'}</p>
                    <p className="psc-menu-sub">Enlace para compartir</p>
                  </div>
                </button>

                <button onClick={handleOpenQR} className="psc-menu-item">
                  <span className="psc-menu-icon qr">
                    <QrCode size={14} />
                  </span>
                  <div>
                    <p className="psc-menu-label">Código QR</p>
                    <p className="psc-menu-sub">Ver código para escanear</p>
                  </div>
                </button>

                <div className="psc-menu-divider" />

                <button onClick={handleEmail} className="psc-menu-item">
                  <span className="psc-menu-icon email">
                    <Mail size={14} />
                  </span>
                  <div>
                    <p className="psc-menu-label">Enviar por email</p>
                    <p className="psc-menu-sub">Abrir correo electrónico</p>
                  </div>
                </button>

                <button onClick={handleInAppMessage} className="psc-menu-item">
                  <span className="psc-menu-icon msg">
                    <MessageSquare size={14} />
                  </span>
                  <div>
                    <p className="psc-menu-label">Mensaje en la app</p>
                    <p className="psc-menu-sub">Enviar a través de chat</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {copied && (
        <div className="psc-toast no-print">
          <Check size={14} /> Enlace copiado al portapapeles
        </div>
      )}

      {/* QR Modal */}
      {showQRModal && (
        <div className="psc-modal-backdrop no-print" onClick={() => setShowQRModal(false)}>
          <div className="psc-modal" onClick={e => e.stopPropagation()}>
            <div className="psc-modal-header">
              <div>
                <h2 className="psc-modal-title">Código QR de Receta</h2>
                <p className="psc-modal-sub">Código único: {prescriptionCode}</p>
              </div>
              <button onClick={() => setShowQRModal(false)} className="psc-modal-close">
                <X size={16} />
              </button>
            </div>

            <div className="psc-qr-container">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="Código QR de receta" className="psc-qr-img" />
              ) : (
                <div className="psc-qr-placeholder">Generando...</div>
              )}
            </div>

            <div className="psc-modal-info">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
                <div>
                  <p className="psc-modal-info-label">Paciente</p>
                  <p className="psc-modal-info-val">{petName}</p>
                </div>
                <div>
                  <p className="psc-modal-info-label">Veterinario</p>
                  <p className="psc-modal-info-val truncate">{vetName}</p>
                </div>
              </div>
              <p className="psc-modal-info-label">Dirección web</p>
              <div className="psc-url-row">
                <span className="psc-url-text">{shareUrl}</span>
                <button onClick={() => window.open(shareUrl, '_blank')} className="psc-url-open" title="Abrir en pestaña nueva">
                  <ExternalLink size={12} />
                </button>
              </div>
            </div>

            <div className="psc-modal-actions">
              <button onClick={handleDownloadQR} className="vp-btn vp-btn-secondary">
                Descargar PNG
              </button>
              <button onClick={handleCopyLink} className="vp-btn vp-btn-primary">
                {copied ? '¡Copiado!' : 'Copiar enlace'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style>{`
        /* ── Share Client Styles ─────────────────────────── */
        .psc-action-bar {
          display: flex;
          align-items: center;
          gap: 12px;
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
          top: calc(100% + 6px);
          right: 0;
          z-index: 100;
          background: var(--vp-white);
          border-radius: var(--vp-r-md);
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.08);
          border: var(--vp-border-width) solid var(--vp-border-md);
          min-width: 230px;
          overflow: hidden;
          padding: 6px;
        }
        .psc-menu-item {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 8px 10px;
          background: transparent;
          border: none;
          cursor: pointer;
          text-align: left;
          border-radius: var(--vp-r-sm);
          transition: background var(--vp-t-fast);
        }
        .psc-menu-item:hover {
          background: var(--vp-surface);
        }
        .psc-menu-icon {
          width: 30px;
          height: 30px;
          border-radius: var(--vp-r-xs);
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .psc-menu-icon.link { background: var(--vp-brand-soft); color: var(--vp-brand); }
        .psc-menu-icon.qr   { background: var(--vp-success); color: var(--vp-success-fg); }
        .psc-menu-icon.email{ background: var(--vp-info); color: var(--vp-info-fg); }
        .psc-menu-icon.msg  { background: var(--vp-warning); color: var(--vp-warning-fg); }
        
        .psc-menu-label {
          font-size: 13px;
          font-weight: 600;
          color: var(--vp-ink);
          margin: 0;
        }
        .psc-menu-sub {
          font-size: 11px;
          color: var(--vp-muted);
          margin: 1px 0 0;
        }
        .psc-menu-divider {
          height: var(--vp-border-width);
          background: var(--vp-border);
          margin: 6px 0;
        }

        /* Toast */
        .psc-toast {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          background: var(--vp-ink);
          color: var(--vp-white);
          padding: 10px 20px;
          border-radius: var(--vp-r-pill);
          font-size: 13px;
          font-weight: 500;
          display: flex;
          align-items: center;
          gap: 8px;
          z-index: 999;
          box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
          animation: psc-toast-in var(--vp-t-med);
        }
        @keyframes psc-toast-in {
          from { opacity: 0; transform: translate(-50%, 8px); }
          to   { opacity: 1; transform: translate(-50%, 0); }
        }

        /* Modal */
        .psc-modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(26, 26, 26, 0.4);
          backdrop-filter: blur(2px);
          z-index: 200;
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
