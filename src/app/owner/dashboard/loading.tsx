
export default function DashboardLoading() {
  return (
    <div className="vp-dash">
      <div className="vp-dash-inner">
        {/* Header Skeleton */}
        <div className="bg-vp-white rounded-2xl p-6 shadow-sm border border-vp-border animate-pulse">
          <div className="h-8 bg-vp-surface rounded-lg w-1/3 mb-2" />
          <div className="h-4 bg-vp-surface rounded-lg w-1/2" />
        </div>

        {/* Widgets Skeleton */}
        <div className="flex flex-col gap-5">
          {/* Pets Summary Skeleton */}
          <div className="bg-vp-white rounded-2xl p-6 shadow-sm border border-vp-border animate-pulse">
            <div className="h-6 bg-vp-surface rounded-lg w-1/4 mb-4" />
            <div className="flex gap-4">
              <div className="w-16 h-16 rounded-full bg-vp-surface" />
              <div className="flex-1 py-2">
                <div className="h-5 bg-vp-surface rounded-lg w-1/3 mb-2" />
                <div className="h-4 bg-vp-surface rounded-lg w-1/4" />
              </div>
            </div>
          </div>

          {/* CTA Skeleton */}
          <div className="bg-vp-white rounded-2xl p-6 shadow-sm border border-vp-border flex gap-6 flex-wrap animate-pulse">
            <div className="flex-[1_1_300px] flex flex-col gap-4">
              <div className="h-6 bg-vp-surface rounded-lg w-1/3" />
              <div className="h-20 bg-vp-surface rounded-xl w-full" />
              <div className="h-20 bg-vp-surface rounded-xl w-full" />
            </div>
            <div className="flex-[0_1_240px] flex flex-col justify-center items-center gap-4 pl-6 border-l border-dashed border-vp-border">
              <div className="w-12 h-12 rounded-full bg-vp-surface" />
              <div className="h-4 bg-vp-surface rounded-lg w-full" />
              <div className="h-10 bg-vp-surface rounded-xl w-full" />
            </div>
          </div>

          {/* Tips Skeleton */}
          <div className="bg-vp-white rounded-2xl p-6 shadow-sm border border-vp-border animate-pulse">
             <div className="h-6 bg-vp-surface rounded-lg w-1/4 mb-5" />
             <div className="grid grid-cols-[repeat(auto-fit,minmax(250px,1fr))] gap-4">
               <div className="h-32 bg-vp-surface rounded-xl w-full" />
               <div className="h-32 bg-vp-surface rounded-xl w-full" />
             </div>
          </div>
        </div>
      </div>

      <style>{`
        .vp-dash {
          min-height: 100svh;
          background: var(--vp-bg);
        }
        .vp-dash-inner {
          max-width: 1100px;
          margin: 0 auto;
          padding: max(20px, env(safe-area-inset-top)) 16px 32px;
          display: flex; flex-direction: column; gap: 18px;
        }
        @media (min-width: 768px) {
          .vp-dash-inner { padding: 32px 28px 48px; gap: 24px; }
        }
      `}</style>
    </div>
  )
}
