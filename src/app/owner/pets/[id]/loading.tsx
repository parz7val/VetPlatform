export default function PetLoading() {
  return (
    <>
      <style>{`
        @keyframes vp-pulse { 
          0%, 100% { opacity: 1; } 
          50% { opacity: .4; } 
        }
        .vp-sk-light { 
          background: var(--vp-surface); 
          border-radius: 10px; 
          animation: vp-pulse 1.6s ease-in-out infinite; 
        }
        .vp-sk-circle { 
          border-radius: 50% !important; 
        }
        
        .pet-loading-container {
          min-height: 100vh;
          background: var(--vp-bg);
          width: 100%;
        }
        .pet-header-bar-container {
          position: sticky;
          top: 0;
          z-index: 45;
          background: var(--vp-white);
          border-bottom: var(--vp-border-width) solid var(--vp-border);
          width: 100%;
        }
        .pet-loading-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 12px 16px;
          max-width: 960px;
          margin: 0 auto;
          height: 52px;
          box-sizing: border-box;
        }
        .pet-loading-content {
          display: flex;
          flex-direction: column;
          gap: 16px;
          max-width: 960px;
          margin: 0 auto;
          padding: 16px;
          box-sizing: border-box;
        }
        .pet-loading-left-col {
          width: 100%;
        }
        .pet-loading-right-col {
          width: 100%;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        
        @media (min-width: 768px) {
          .pet-loading-content {
            display: grid;
            grid-template-columns: 340px 1fr;
            gap: 24px;
            padding: 24px 0;
          }
        }

        /* Responsive styling for Vet Card skeleton */
        .pet-vet-content-sk {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 16px;
        }
        .pet-vet-left-sk {
          display: flex;
          align-items: flex-start;
          gap: 14px;
          flex: 1;
          min-w: 240px;
        }
        .pet-vet-right-sk {
          display: flex;
          align-items: center;
        }
        
        @media (max-width: 480px) {
          .pet-vet-content-sk {
            flex-direction: column;
            align-items: stretch;
          }
          .pet-vet-right-sk {
            width: 100%;
          }
          .pet-vet-right-sk .vp-sk-light {
            width: 100% !important;
            border-radius: var(--vp-r-sm) !important;
          }
        }

        /* Responsive styling for Laika Banner skeleton */
        .laika-promo-card-sk {
          width: 100%;
          box-sizing: border-box;
          background: linear-gradient(135deg, #FAF8FF 0%, #F5F1FF 100%);
          border-color: #E2D7FC !important;
        }
        .laika-top-content-sk {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 24px;
          margin-bottom: 20px;
        }
        .laika-info-sk {
          flex: 1;
        }
        .laika-badge-container-sk {
          margin-bottom: 10px;
        }
        .laika-image-container-sk {
          width: 180px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .laika-actions-sk {
          display: flex;
          gap: 12px;
          margin-bottom: 20px;
        }
        .laika-footer-claims-sk {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 10px;
          padding-top: 14px;
          border-top: var(--vp-border-width) solid #E2D7FC;
        }
        
        @media (max-width: 580px) {
          .laika-top-content-sk {
            flex-direction: column-reverse;
            align-items: center;
            gap: 16px;
          }
          .laika-image-container-sk {
            width: 100%;
          }
          .laika-actions-sk {
            flex-direction: column;
            gap: 10px;
          }
          .laika-footer-claims-sk {
            grid-template-columns: 1fr;
          }
        }
      `}</style>

      {/* Hide global top header in mobile */}
      <style>{`
        @media (max-width: 767px) {
          .owner-top-header { display: none !important; }
        }
      `}</style>

      <div className="pet-loading-container">
        {/* Custom Header Bar Skeleton */}
        <div className="pet-header-bar-container">
          <header className="pet-loading-header">
            <div className="vp-sk-light" style={{ width: 32, height: 32, borderRadius: '50%' }} />
            <div className="vp-sk-light" style={{ width: 140, height: 20, borderRadius: 6 }} />
            <div className="vp-sk-light" style={{ width: 32, height: 32, borderRadius: '50%' }} />
          </header>
        </div>

        <div className="pet-loading-content">
          {/* Ficha Card Skeleton (Left Column) */}
          <div className="pet-loading-left-col">
            <div className="vp-card" style={{ padding: 24 }}>
              {/* Avatar Section */}
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
                <div style={{ position: 'relative', width: 130, height: 130 }}>
                  <div className="vp-sk-light vp-sk-circle" style={{ width: '100%', height: '100%' }} />
                  {/* Camera icon placeholder */}
                  <div className="vp-sk-light vp-sk-circle" style={{ position: 'absolute', bottom: 4, right: 4, width: 32, height: 32 }} />
                </div>
              </div>

              {/* Name Header */}
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
                <div className="vp-sk-light" style={{ width: 120, height: 24, borderRadius: 6 }} />
              </div>
              
              {/* Info Grid */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
                {[...Array(6)].map((_, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: i < 5 ? 'var(--vp-border-width) solid var(--vp-border)' : 'none' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div className="vp-sk-light vp-sk-circle" style={{ width: 16, height: 16 }} />
                      <div className="vp-sk-light" style={{ width: 80, height: 14, borderRadius: 4 }} />
                    </div>
                    <div className="vp-sk-light" style={{ width: 110, height: 14, borderRadius: 4 }} />
                  </div>
                ))}
              </div>

              {/* Edit Trigger Button */}
              <div className="vp-sk-light" style={{ width: '100%', height: 36, borderRadius: 'var(--vp-r-sm)' }} />
            </div>
          </div>

          {/* Right Column Skeletons */}
          <div className="pet-loading-right-col">
            {/* Vet Card Skeleton */}
            <div className="vp-card" style={{ padding: 20 }}>
              <div className="vp-sk-light" style={{ width: 180, height: 16, marginBottom: 16, borderRadius: 4 }} />
              
              <div className="pet-vet-content-sk">
                <div className="pet-vet-left-sk">
                  <div className="vp-sk-light vp-sk-circle" style={{ width: 64, height: 64, flexShrink: 0 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    <div className="vp-sk-light" style={{ width: '60%', height: 15, borderRadius: 4 }} />
                    <div className="vp-sk-light" style={{ width: '40%', height: 13, borderRadius: 4 }} />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <div className="vp-sk-light vp-sk-circle" style={{ width: 13, height: 13 }} />
                        <div className="vp-sk-light" style={{ width: 90, height: 12, borderRadius: 3 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
                        <div className="vp-sk-light vp-sk-circle" style={{ width: 13, height: 13, marginTop: 2 }} />
                        <div className="vp-sk-light" style={{ width: '80%', height: 12, borderRadius: 3 }} />
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="pet-vet-right-sk">
                  <div className="vp-sk-light" style={{ width: 100, height: 38, borderRadius: 100 }} />
                </div>
              </div>
            </div>

            {/* Vaccines Card Skeleton */}
            <div className="vp-card" style={{ padding: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div className="vp-sk-light" style={{ width: 90, height: 16, borderRadius: 4 }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                  <div className="vp-sk-light" style={{ width: 110, height: 12, borderRadius: 3 }} />
                  <div className="vp-sk-light vp-sk-circle" style={{ width: 14, height: 14 }} />
                </div>
              </div>
              
              {/* Tabs Segmented Control */}
              <div style={{ display: 'flex', background: 'var(--vp-surface)', borderRadius: 'var(--vp-r-sm)', padding: 3, marginBottom: 16 }}>
                <div className="vp-sk-light" style={{ flex: 1, height: 32, borderRadius: 'var(--vp-r-xs)', background: 'var(--vp-white)' }} />
                <div style={{ flex: 1, height: 32 }} />
              </div>

              {/* Table Skeleton */}
              <div style={{ width: '100%', marginBottom: 16 }}>
                <div style={{ display: 'flex', borderBottom: 'var(--vp-border-width) solid var(--vp-border)', paddingBottom: 8, marginBottom: 8 }}>
                  <div className="vp-sk-light" style={{ width: 60, height: 11, borderRadius: 3, marginRight: 'auto' }} />
                  <div className="vp-sk-light" style={{ width: 50, height: 11, borderRadius: 3, marginRight: 40 }} />
                  <div className="vp-sk-light" style={{ width: 80, height: 11, borderRadius: 3 }} />
                </div>

                {[...Array(3)].map((_, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', padding: '12px 0', borderBottom: i < 2 ? 'var(--vp-border-width) solid var(--vp-border)' : 'none' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginRight: 'auto', flex: 1 }}>
                      <div className="vp-sk-light" style={{ width: '50%', minWidth: 60, height: 14, borderRadius: 4 }} />
                      <div className="vp-sk-light" style={{ width: '30%', minWidth: 40, height: 11, borderRadius: 3 }} />
                    </div>
                    <div style={{ width: 90 }}>
                      <div className="vp-sk-light" style={{ width: 70, height: 22, borderRadius: 100 }} />
                    </div>
                    <div style={{ width: 120, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div className="vp-sk-light" style={{ width: 80, height: 14, borderRadius: 4 }} />
                      <div className="vp-sk-light" style={{ width: 60, height: 11, borderRadius: 3 }} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Tracker Footer */}
              <div style={{ display: 'flex', gap: 6, paddingTop: 8, borderTop: 'var(--vp-border-width) solid var(--vp-border)' }}>
                <div className="vp-sk-light vp-sk-circle" style={{ width: 13, height: 13, flexShrink: 0, marginTop: 1 }} />
                <div className="vp-sk-light" style={{ width: '85%', height: 12, borderRadius: 3 }} />
              </div>
            </div>

            {/* Laika Banner Skeleton */}
            <div className="vp-card laika-promo-card-sk" style={{ padding: 20 }}>
              <div className="laika-top-content-sk">
                <div className="laika-info-sk">
                  <div className="laika-badge-container-sk">
                    <div className="vp-sk-light" style={{ width: 110, height: 18, borderRadius: 100 }} />
                  </div>
                  <div className="vp-sk-light" style={{ width: '90%', height: 20, marginBottom: 8, borderRadius: 4 }} />
                  <div className="vp-sk-light" style={{ width: '70%', height: 20, marginBottom: 12, borderRadius: 4 }} />
                  <div className="vp-sk-light" style={{ width: '95%', height: 14, marginBottom: 6, borderRadius: 3 }} />
                  <div className="vp-sk-light" style={{ width: '85%', height: 14, marginBottom: 20, borderRadius: 3 }} />
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {[...Array(4)].map((_, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div className="vp-sk-light vp-sk-circle" style={{ width: 30, height: 30, flexShrink: 0 }} />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1 }}>
                          <div className="vp-sk-light" style={{ width: '40%', height: 13, borderRadius: 3 }} />
                          <div className="vp-sk-light" style={{ width: '60%', height: 11, borderRadius: 3 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="laika-image-container-sk">
                  <div className="vp-sk-light" style={{ width: 150, height: 150, borderRadius: 18, marginBottom: 8 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <div style={{ display: 'flex', gap: 2 }}>
                      {[...Array(5)].map((_, i) => (
                        <div key={i} className="vp-sk-light vp-sk-circle" style={{ width: 14, height: 14 }} />
                      ))}
                    </div>
                    <div className="vp-sk-light" style={{ width: 120, height: 11, borderRadius: 3 }} />
                  </div>
                </div>
              </div>

              <div className="laika-actions-sk">
                <div className="vp-sk-light" style={{ flex: 1, height: 40, borderRadius: 'var(--vp-r-sm)' }} />
                <div className="vp-sk-light" style={{ flex: 1, height: 40, borderRadius: 'var(--vp-r-sm)' }} />
              </div>

              <div className="laika-footer-claims-sk">
                {[...Array(4)].map((_, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <div className="vp-sk-light vp-sk-circle" style={{ width: 13, height: 13, flexShrink: 0 }} />
                    <div className="vp-sk-light" style={{ width: '70%', height: 12, borderRadius: 3 }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
