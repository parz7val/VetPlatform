export default function VetDashboardLoading() {
  return (
    <div style={{ maxWidth: 800, margin: '0 auto', animation: 'vp-fade-in 0.3s ease-out' }}>
      <style>{`
        @keyframes vp-pulse { 0%,100%{opacity:1} 50%{opacity:.45} }
        @keyframes vp-fade-in { from{opacity:0; transform:translateY(4px)} to{opacity:1; transform:none} }
        .vp-sk-light { background:var(--vp-surface); border-radius:10px; animation:vp-pulse 1.6s ease-in-out infinite; }
      `}</style>

      {/* Hero Header Skeleton */}
      <header style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div className="vp-sk-light" style={{ height: 32, width: 220, marginBottom: 8 }} />
          <div className="vp-sk-light" style={{ height: 16, width: 140 }} />
        </div>
        <div className="vp-sk-light" style={{ height: 36, width: 110, borderRadius: 100 }} />
      </header>

      {/* Stats Grid Skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 12, marginBottom: 32 }}>
        {[0, 1, 2, 3].map(i => (
          <div key={i} style={{ background: 'var(--vp-white)', borderRadius: 16, padding: '16px', border: '0.5px solid var(--vp-border)' }}>
            <div className="vp-sk-light" style={{ height: 24, width: 24, borderRadius: 6, marginBottom: 12 }} />
            <div className="vp-sk-light" style={{ height: 28, width: 40, marginBottom: 6 }} />
            <div className="vp-sk-light" style={{ height: 14, width: '80%' }} />
          </div>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
        {/* Appointments Skeleton */}
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 16 }}>
            <div className="vp-sk-light" style={{ height: 20, width: 140 }} />
            <div className="vp-sk-light" style={{ height: 20, width: 60 }} />
          </div>
          
          <div style={{ background: 'var(--vp-white)', borderRadius: 16, border: '0.5px solid var(--vp-border)', padding: 16 }}>
            <div className="vp-sk-light" style={{ height: 40, width: '100%', marginBottom: 16, borderRadius: 8 }} />
            {[0, 1, 2].map(i => (
              <div key={i} style={{ display: 'flex', gap: 12, marginBottom: i === 2 ? 0 : 16 }}>
                <div className="vp-sk-light" style={{ height: 46, width: 46, borderRadius: 12, flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div className="vp-sk-light" style={{ height: 16, width: '60%', marginBottom: 8 }} />
                  <div className="vp-sk-light" style={{ height: 12, width: '40%' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Action Items Skeleton */}
        <div>
          <div style={{ marginBottom: 16 }}>
            <div className="vp-sk-light" style={{ height: 20, width: 160 }} />
          </div>

          {[0, 1].map(i => (
            <div key={i} style={{ background: 'var(--vp-white)', borderRadius: 16, border: '0.5px solid var(--vp-border)', padding: 16, marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="vp-sk-light" style={{ height: 40, width: 40, borderRadius: '50%' }} />
                <div style={{ flex: 1 }}>
                  <div className="vp-sk-light" style={{ height: 16, width: '70%', marginBottom: 6 }} />
                  <div className="vp-sk-light" style={{ height: 12, width: '40%' }} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
