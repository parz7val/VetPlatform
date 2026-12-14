'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Moon, Activity, Droplet, Smile, Star, ShoppingCart, Battery, ShieldAlert, X, ShieldCheck } from 'lucide-react'

interface LaikaPromoCardProps {
  petName: string
}

export default function LaikaPromoCard({ petName }: LaikaPromoCardProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [isDismissed, setIsDismissed] = useState(true)

  useEffect(() => {
    const dismissed = localStorage.getItem('laika_banner_dismissed') === 'true'
    if (!dismissed) {
      setIsDismissed(false)
    }
  }, [])

  const handleDismiss = () => {
    localStorage.setItem('laika_banner_dismissed', 'true')
    setIsDismissed(true)
  }

  if (isDismissed) return null

  return (
    <div className="laika-promo-card vp-card" style={{ position: 'relative' }}>
      <button 
        onClick={handleDismiss} 
        className="laika-dismiss-btn"
        aria-label="Cerrar banner"
        type="button"
      >
        <X size={16} />
      </button>
      <div className="laika-top-content">
        <div className="laika-info">
          <div className="laika-badge-container">
            <span className="laika-badge">Compatible con Laika</span>
          </div>
          <h3 className="laika-title">Conoce más sobre la salud de {petName} con Laika</h3>
          <p className="laika-desc">
            El collar inteligente que monitoriza 24/7 su bienestar y te da insights para cuidarlo mejor cada día.
          </p>

          <ul className="laika-features-list">
            <li className="laika-feature-item">
              <div className="feature-icon-wrapper bg-purple">
                <Moon size={15} />
              </div>
              <div className="feature-text">
                <strong>Sueño y descanso</strong>
                <span>Calidad, duración y ciclos</span>
              </div>
            </li>
            <li className="laika-feature-item">
              <div className="feature-icon-wrapper bg-orange">
                <Activity size={15} />
              </div>
              <div className="feature-text">
                <strong>Actividad y ejercicio</strong>
                <span>Pasos, minutos activos y calorías</span>
              </div>
            </li>
            <li className="laika-feature-item">
              <div className="feature-icon-wrapper bg-blue">
                <Droplet size={15} />
              </div>
              <div className="feature-text">
                <strong>Hidratación</strong>
                <span>Agua bebida y alertas</span>
              </div>
            </li>
            <li className="laika-feature-item">
              <div className="feature-icon-wrapper bg-green">
                <Smile size={15} />
              </div>
              <div className="feature-text">
                <strong>Estrés y comportamiento</strong>
                <span>Niveles de estrés y patrones</span>
              </div>
            </li>
          </ul>
        </div>

        <div className="laika-image-container">
          <img src="/laika-collar-promo.png" alt="Laika Smart Collar" className="laika-product-img" />
          <div className="laika-rating-group">
            <div className="stars-row">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star key={s} size={14} fill="#FBBF24" stroke="none" />
              ))}
            </div>
            <span className="laika-rating-text">+10.000 mascotas conectadas</span>
          </div>
        </div>
      </div>

      <div className="laika-actions">
        <button 
          onClick={() => setModalOpen(true)}
          className="laika-btn-discover"
          type="button"
        >
          Descubrir Laika
        </button>
        <Link 
          href="/owner/store"
          className="laika-btn-buy"
        >
          <ShoppingCart size={15} />
          <span>Comprar collar</span>
        </Link>
      </div>

      <div className="laika-footer-claims">
        <div className="claim-item">
          <Battery size={13} className="claim-icon" />
          <span>Batería hasta 7 días</span>
        </div>
        <div className="claim-item">
          <Droplet size={13} className="claim-icon" />
          <span>Resistente al agua</span>
        </div>
        <div className="claim-item">
          <ShieldAlert size={13} className="claim-icon" />
          <span>Datos seguros y privados</span>
        </div>
        <div className="claim-item">
          <ShieldCheck size={13} className="claim-icon" />
          <span>Recomendado por veterinarios</span>
        </div>
      </div>

      {/* Discover Laika Modal */}
      {modalOpen && (
        <div className="laika-modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="laika-modal-content" onClick={e => e.stopPropagation()}>
            <div className="laika-modal-header">
              <h3 className="laika-modal-title">¿Cómo funciona Laika?</h3>
              <button className="laika-modal-close" onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            
            <div className="laika-modal-body">
              <div className="laika-modal-image-wrapper">
                <img src="/laika-collar-promo.png" alt="Smart Collar" className="laika-modal-img" />
              </div>

              <p className="laika-modal-intro">
                Laika es un collar inteligente que recopila datos biológicos y de comportamiento para analizarlos con nuestro motor de IA.
              </p>

              <div className="laika-tech-grid">
                <div className="tech-item">
                  <Moon className="tech-icon text-purple" size={20} />
                  <div>
                    <h4 className="tech-title">Monitoreo del Sueño</h4>
                    <p className="tech-desc">Utiliza giroscopios para detectar micro-movimientos por la noche. Identifica fases de sueño REM, profundo y ligero para evaluar la calidad del descanso.</p>
                  </div>
                </div>

                <div className="tech-item">
                  <Activity className="tech-icon text-orange" size={20} />
                  <div>
                    <h4 className="tech-title">Actividad Física</h4>
                    <p className="tech-desc">Registra los niveles de ejercicio diario, alertándote si tu mascota está demasiado sedentaria o si supera su objetivo de pasos recomendado por raza.</p>
                  </div>
                </div>

                <div className="tech-item">
                  <Droplet className="tech-icon text-blue" size={20} />
                  <div>
                    <h4 className="tech-title">Consumo de Agua</h4>
                    <p className="tech-desc">Detecta la frecuencia de hidratación, alertando sobre cambios anormales que puedan indicar infecciones, deshidratación o problemas metabólicos.</p>
                  </div>
                </div>

                <div className="tech-item">
                  <Smile className="tech-icon text-green" size={20} />
                  <div>
                    <h4 className="tech-title">Niveles de Estrés</h4>
                    <p className="tech-desc">Cruza la frecuencia del ritmo cardíaco con patrones de lamido repetitivo y ladridos para alertar sobre ansiedad por separación o dolores ocultos.</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="laika-modal-footer">
              <Link href="/owner/store" className="laika-modal-cta" onClick={() => setModalOpen(false)}>
                Ver en la tienda
              </Link>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .laika-promo-card {
          width: 100%;
          box-sizing: border-box;
          background: linear-gradient(135deg, #FAF8FF 0%, #F5F1FF 100%);
          border-color: #E2D7FC;
        }
        .laika-top-content {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 20px;
        }
        .laika-info {
          flex: 1;
        }
        .laika-badge-container {
          margin-bottom: 10px;
        }
        .laika-badge {
          background: #EEEDFE;
          color: #534AB7;
          font-family: var(--vp-font-body);
          font-size: 11px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: var(--vp-r-pill);
          text-transform: uppercase;
          letter-spacing: 0.05em;
        }
        .laika-title {
          font-family: var(--vp-font-display);
          font-size: 19px;
          font-weight: 800;
          color: var(--vp-ink);
          margin: 0 0 10px 0;
          line-height: 1.25;
        }
        .laika-desc {
          font-size: 13.5px;
          color: var(--vp-muted);
          margin: 0 0 20px 0;
          line-height: 1.45;
        }
        .laika-features-list {
          list-style: none;
          padding: 0;
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .laika-feature-item {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .feature-icon-wrapper {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: var(--vp-white);
          flex-shrink: 0;
        }
        .feature-icon-wrapper.bg-purple { background: #8B5CF6; }
        .feature-icon-wrapper.bg-orange { background: #F97316; }
        .feature-icon-wrapper.bg-blue { background: #0EA5E9; }
        .feature-icon-wrapper.bg-green { background: #10B981; }
        
        .feature-text {
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .feature-text strong {
          font-size: 13px;
          font-weight: 700;
          color: var(--vp-ink);
        }
        .feature-text span {
          font-size: 11.5px;
          color: var(--vp-muted);
        }
        .laika-image-container {
          width: 180px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .laika-product-img {
          width: 150px;
          height: 150px;
          object-fit: contain;
          margin-bottom: 8px;
        }
        .laika-rating-group {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 4px;
        }
        .stars-row {
          display: flex;
          gap: 2px;
        }
        .laika-rating-text {
          font-size: 11px;
          font-weight: 500;
          color: var(--vp-muted);
        }
        .laika-actions {
          display: flex;
          gap: 12px;
          margin-bottom: 20px;
        }
        .laika-btn-discover {
          flex: 1;
          background: var(--vp-coral);
          color: var(--vp-white);
          border: none;
          padding: 12px;
          border-radius: var(--vp-r-sm);
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 700;
          cursor: pointer;
          transition: background var(--vp-t-fast), transform 0.1s;
          text-align: center;
        }
        .laika-btn-discover:hover {
          background: var(--vp-coral-dark);
        }
        .laika-btn-discover:active {
          transform: scale(0.98);
        }
        .laika-btn-buy {
          flex: 1;
          background: var(--vp-white);
          color: var(--vp-coral);
          border: 1.5px solid var(--vp-coral);
          padding: 10px;
          border-radius: var(--vp-r-sm);
          font-family: var(--vp-font-body);
          font-size: 13.5px;
          font-weight: 700;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          text-decoration: none;
          transition: background var(--vp-t-fast), transform 0.1s;
        }
        .laika-btn-buy:hover {
          background: var(--vp-coral-soft);
        }
        .laika-btn-buy:active {
          transform: scale(0.98);
        }
        .laika-footer-claims {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          padding-top: 14px;
          border-top: var(--vp-border-width) solid #E2D7FC;
        }
        .claim-item {
          display: flex;
          align-items: center;
          gap: 6px;
          color: var(--vp-muted);
          font-size: 11.5px;
          font-weight: 500;
        }
        .claim-icon {
          color: #7C3AED;
          flex-shrink: 0;
        }

        /* Modal Styles */
        .laika-modal-overlay {
          position: fixed;
          inset: 0;
          background: rgba(0, 0, 0, 0.5);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 20px;
          z-index: 300;
        }
        .laika-modal-content {
          background: var(--vp-white);
          border-radius: var(--vp-r-lg);
          width: 100%;
          maxWidth: 460px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 20px 25px -5px rgba(0,0,0,0.15);
          animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes slideUp {
          from { transform: translateY(30px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .laika-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 16px 20px;
          border-bottom: var(--vp-border-width) solid var(--vp-border);
        }
        .laika-modal-title {
          font-family: var(--vp-font-display);
          font-size: 17px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0;
        }
        .laika-modal-close {
          background: transparent;
          border: none;
          color: var(--vp-muted);
          cursor: pointer;
          padding: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: background var(--vp-t-fast);
        }
        .laika-modal-close:hover {
          background: var(--vp-surface);
          color: var(--vp-ink);
        }
        .laika-modal-body {
          padding: 20px;
          overflow-y: auto;
          max-height: 70vh;
        }
        .laika-modal-image-wrapper {
          display: flex;
          justify-content: center;
          margin-bottom: 16px;
        }
        .laika-modal-img {
          width: 140px;
          height: 140px;
          object-fit: contain;
        }
        .laika-modal-intro {
          font-size: 13.5px;
          color: var(--vp-ink);
          line-height: 1.5;
          margin: 0 0 20px 0;
          text-align: center;
        }
        .laika-tech-grid {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .tech-item {
          display: flex;
          align-items: flex-start;
          gap: 14px;
        }
        .tech-icon {
          flex-shrink: 0;
          margin-top: 2px;
        }
        .text-purple { color: #8B5CF6; }
        .text-orange { color: #F97316; }
        .text-blue { color: #0EA5E9; }
        .text-green { color: #10B981; }
        
        .tech-title {
          font-size: 13.5px;
          font-weight: 700;
          color: var(--vp-ink);
          margin: 0 0 4px 0;
        }
        .tech-desc {
          font-size: 12.5px;
          color: var(--vp-muted);
          margin: 0;
          line-height: 1.45;
        }
        .laika-modal-footer {
          padding: 16px 20px;
          border-top: var(--vp-border-width) solid var(--vp-border);
        }
        .laika-modal-cta {
          display: block;
          width: 100%;
          text-align: center;
          background: var(--vp-coral);
          color: var(--vp-white);
          font-family: var(--vp-font-body);
          font-size: 14px;
          font-weight: 700;
          padding: 12px;
          border-radius: var(--vp-r-sm);
          text-decoration: none;
          transition: background var(--vp-t-fast);
          box-sizing: border-box;
        }
        .laika-modal-cta:hover {
          background: var(--vp-coral-dark);
        }

        .laika-dismiss-btn {
          position: absolute;
          top: 16px;
          right: 16px;
          background: none;
          border: none;
          color: var(--vp-muted);
          cursor: pointer;
          padding: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 50%;
          transition: background var(--vp-t-fast), color var(--vp-t-fast);
        }
        .laika-dismiss-btn:hover {
          background: rgba(0, 0, 0, 0.05);
          color: var(--vp-ink);
        }

        @media (max-width: 580px) {
          .laika-top-content {
            flex-direction: column-reverse;
            align-items: center;
            gap: 16px;
          }
          .laika-image-container {
            width: 100%;
          }
          .laika-actions {
            flex-direction: column;
            gap: 10px;
          }
          .laika-footer-claims {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  )
}
