'use client'

import { usePathname } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

interface DirectoryBackButtonProps {
  defaultHref: string
}

export default function DirectoryBackButton({ defaultHref }: DirectoryBackButtonProps) {
  const pathname = usePathname()
  
  // If the pathname is a sub-route of /directorio, go back to /directorio
  const href = pathname !== '/directorio' && pathname.startsWith('/directorio')
    ? '/directorio'
    : defaultHref
  
  return (
    <Link
      href={href}
      style={{
        display: 'flex', alignItems: 'center', gap: 6,
        color: 'var(--vp-muted)', textDecoration: 'none', fontSize: 13,
        flexShrink: 0,
      }}
    >
      <ArrowLeft size={15} strokeWidth={2} />
      <span className="hidden sm:inline">Volver</span>
    </Link>
  )
}
