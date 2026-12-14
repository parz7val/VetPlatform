'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'

interface SmartBackButtonProps {
  fallbackHref?: string
  label?: string
  className?: string
}

export default function SmartBackButton({
  fallbackHref = '/vet/appointments',
  label = 'Volver',
  className = ''
}: SmartBackButtonProps) {
  const router = useRouter()

  const handleBack = () => {
    if (
      typeof window !== 'undefined' &&
      window.history.length > 1 &&
      document.referrer &&
      document.referrer.includes(window.location.host)
    ) {
      router.back()
    } else {
      router.push(fallbackHref)
    }
  }

  return (
    <button
      type="button"
      onClick={handleBack}
      className={`inline-flex items-center gap-1 text-xs font-semibold text-[var(--vp-muted)] hover:text-[var(--vp-ink)] transition-colors cursor-pointer ${className}`}
    >
      <ChevronLeft size={14} />
      <span>{label}</span>
    </button>
  )
}
