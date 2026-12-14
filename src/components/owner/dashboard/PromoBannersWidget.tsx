'use client'

import React, { useState, useEffect, useRef, useCallback } from 'react'
import { Shield, ArrowRight, ChevronLeft, ChevronRight, Sparkles, Heart } from 'lucide-react'
import type { PromoBanner } from '@/types'
import { DEFAULT_PROMO_BANNERS } from '@/services/marketingBanners.service'

const ICON_MAP: Record<string, any> = {
  Shield,
  Sparkles,
  Heart,
}

interface PromoBannersWidgetProps {
  placementLocation?: string
}

function getSafeCta(rawUrl: string | undefined): { url: string; isExternal: boolean } {
  if (!rawUrl || typeof rawUrl !== 'string') return { url: '/owner/dashboard', isExternal: false }
  const trimmed = rawUrl.trim()
  const lower = trimmed.toLowerCase()
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) {
    return { url: '/owner/dashboard', isExternal: false }
  }
  const isExternal = trimmed.startsWith('http://') || trimmed.startsWith('https://')
  return { url: trimmed, isExternal }
}

export default function PromoBannersWidget({
  placementLocation = 'dashboard_owner',
}: PromoBannersWidgetProps) {
  const [banners, setBanners] = useState<PromoBanner[]>(() =>
    DEFAULT_PROMO_BANNERS.filter(b => b.placementLocation === placementLocation || !b.placementLocation)
  )
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPaused, setIsPaused] = useState(false)
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false)

  const containerRef = useRef<HTMLDivElement | null>(null)
  const trackedViews = useRef<Set<string>>(new Set())
  const isVisibleInViewport = useRef(false)
  const touchStartX = useRef<number | null>(null)
  const touchEndX = useRef<number | null>(null)

  // Detect user motion preferences
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    setPrefersReducedMotion(mediaQuery.matches)

    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches)
    mediaQuery.addEventListener('change', handler)
    return () => mediaQuery.removeEventListener('change', handler)
  }, [])

  // Fetch active banners for the specific placement location
  useEffect(() => {
    const controller = new AbortController()

    async function loadBanners() {
      try {
        const query = placementLocation ? `?location=${encodeURIComponent(placementLocation)}` : ''
        const res = await fetch(`/api/owner/promo-banners${query}`, { signal: controller.signal })
        const data = await res.json()
        if (res.ok && Array.isArray(data.banners) && data.banners.length > 0) {
          setBanners(data.banners)
          setCurrentIndex(0)
        }
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.error('[PromoBannersWidget] Error fetching promo banners:', err?.message || err)
        }
      }
    }

    loadBanners()

    return () => controller.abort()
  }, [placementLocation])

  // Monitor visibility in viewport (MRC standard: >= 50% visible)
  useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      ([entry]) => {
        isVisibleInViewport.current = entry.isIntersecting && entry.intersectionRatio >= 0.5
      },
      { threshold: [0, 0.5, 1.0] }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // MRC / IAB Viewability Tracking: 50% in viewport for >= 1 continuous second
  useEffect(() => {
    if (!banners || banners.length === 0) return
    const current = banners[currentIndex]
    if (!current?.id || trackedViews.current.has(current.id)) return

    let viewTimer: ReturnType<typeof setTimeout> | null = null

    const checkAndSchedule = () => {
      const isTabVisible = typeof document !== 'undefined' ? document.visibilityState === 'visible' : true
      if (isVisibleInViewport.current && isTabVisible) {
        if (!viewTimer) {
          viewTimer = setTimeout(() => {
            if (!trackedViews.current.has(current.id)) {
              trackedViews.current.add(current.id)
              fetch('/api/owner/promo-banners/track', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ bannerId: current.id, action: 'view' }),
                keepalive: true,
              }).catch(() => {})
            }
          }, 1000)
        }
      } else {
        if (viewTimer) {
          clearTimeout(viewTimer)
          viewTimer = null
        }
      }
    }

    checkAndSchedule()

    const intervalId = setInterval(checkAndSchedule, 250)
    const handleVisibility = () => checkAndSchedule()
    document.addEventListener('visibilitychange', handleVisibility)

    return () => {
      clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibility)
      if (viewTimer) clearTimeout(viewTimer)
    }
  }, [currentIndex, banners])

  const handlePrev = useCallback(() => {
    setCurrentIndex((prev) => (prev === 0 ? banners.length - 1 : prev - 1))
  }, [banners.length])

  const handleNext = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % banners.length)
  }, [banners.length])

  // Accessible Autoplay: pauses on hover, focus, touch, reduced motion or background tab
  useEffect(() => {
    if (banners.length <= 1 || isPaused || prefersReducedMotion) return

    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
      handleNext()
    }, 5000)

    return () => clearInterval(timer)
  }, [banners.length, isPaused, prefersReducedMotion, handleNext])

  // Mobile Touch Swipe Handling
  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true)
    touchStartX.current = e.touches[0].clientX
    touchEndX.current = null
  }

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.touches[0].clientX
  }

  const handleTouchEnd = () => {
    setIsPaused(false)
    if (touchStartX.current !== null && touchEndX.current !== null) {
      const diff = touchStartX.current - touchEndX.current
      if (diff > 45) {
        handleNext()
      } else if (diff < -45) {
        handlePrev()
      }
    }
    touchStartX.current = null
    touchEndX.current = null
  }

  const handleCtaClick = () => {
    const current = banners[currentIndex]
    if (!current?.id) return

    const payload = JSON.stringify({ bannerId: current.id, action: 'click' })
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      navigator.sendBeacon('/api/owner/promo-banners/track', payload)
    } else {
      fetch('/api/owner/promo-banners/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {})
    }
  }

  if (!banners || banners.length === 0) return null

  const currentBanner = banners[currentIndex] || banners[0]
  const IconComponent = ICON_MAP[currentBanner.iconName || 'Shield'] || Shield
  const resolvedCtaUrl =
    (currentBanner.id === 'banner-plan-salud' && (currentBanner.ctaUrl === '/owner/appointments' || currentBanner.ctaText === 'Contratar Plan'))
      ? '/owner/plans'
      : currentBanner.ctaUrl
  const safeCta = getSafeCta(resolvedCtaUrl)

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Carrusel de promociones y anuncios"
      aria-live={isPaused ? 'polite' : 'off'}
      className="w-full relative group select-none min-h-[160px]"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {/* Banner Slide Container */}
      <div
        className={`w-full bg-gradient-to-r ${
          currentBanner.bgGradient || 'from-red-50/70 via-red-50/40 to-amber-50/30'
        } border border-red-100/80 rounded-3xl p-5 sm:p-6 shadow-xs relative overflow-hidden flex items-center justify-between gap-4 transition-all duration-500`}
      >
        {/* Left Content Area */}
        <div className="flex-1 min-w-0 z-10">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-full bg-amber-100/70 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/60">
              <IconComponent size={16} />
            </div>
            <span className="bg-red-100/80 text-red-600 text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full tracking-wider">
              {currentBanner.tag}
            </span>
          </div>

          <h3 className="m-0 text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
            {currentBanner.title}
          </h3>

          <p className="m-0 text-xs sm:text-sm text-slate-600 leading-relaxed font-medium mt-1 max-w-[220px] sm:max-w-xs line-clamp-2">
            {currentBanner.subtitle}
          </p>

          <a
            href={safeCta.url}
            target={safeCta.isExternal ? '_blank' : undefined}
            rel={safeCta.isExternal ? 'noopener noreferrer' : undefined}
            onClick={handleCtaClick}
            className="inline-flex items-center gap-2 bg-[var(--vp-coral)] hover:bg-red-600 text-white font-bold text-xs sm:text-sm px-5 py-2.5 rounded-full shadow-md shadow-red-500/20 transition-all duration-200 mt-4 no-underline active:scale-95 cursor-pointer"
          >
            <span>{currentBanner.ctaText}</span>
            <ArrowRight size={14} />
          </a>
        </div>

        {/* Right Graphic Area */}
        <div className="relative shrink-0 hidden sm:flex items-center justify-center w-36 h-32 lg:w-44 lg:h-36">
          <div className="absolute w-28 h-28 lg:w-32 lg:h-32 rounded-full bg-red-100/60 right-0 top-1/2 -translate-y-1/2 -z-0" />
          <img
            src={
              currentBanner.imageUrl ||
              'https://images.unsplash.com/photo-1548199973-03cce0bbc87b?auto=format&fit=crop&w=400&q=80'
            }
            alt={currentBanner.title}
            width={112}
            height={112}
            loading="lazy"
            className="w-24 h-24 lg:w-28 lg:h-28 rounded-full object-cover relative z-10 border-2 border-white shadow-sm"
          />
        </div>
      </div>

      {/* Carousel Navigation Arrows */}
      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Anuncio anterior"
            className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-slate-700 shadow-md border border-slate-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white cursor-pointer z-20"
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            onClick={handleNext}
            aria-label="Siguiente anuncio"
            className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/90 text-slate-700 shadow-md border border-slate-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-white cursor-pointer z-20"
          >
            <ChevronRight size={18} />
          </button>

          {/* Carousel Indicator Dots */}
          <div className="absolute bottom-2.5 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-20">
            {banners.map((b, idx) => (
              <button
                key={b.id || idx}
                type="button"
                aria-label={`Ir al anuncio ${idx + 1}`}
                aria-current={idx === currentIndex ? 'true' : 'false'}
                onClick={() => setCurrentIndex(idx)}
                className={`transition-all duration-300 rounded-full cursor-pointer border-none p-0 ${
                  idx === currentIndex
                    ? 'w-5 h-1.5 bg-[var(--vp-coral)]'
                    : 'w-1.5 h-1.5 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
