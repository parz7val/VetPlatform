'use client'

import React, { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { isSafeInternalPath } from '@/lib/security/url-safety'

export interface BackLinkProps {
  fallbackHref: string
  fallbackLabel?: string
  className?: string
  style?: React.CSSProperties
  hideIcon?: boolean
  hideLabel?: boolean
}

function BackLinkContent({ fallbackHref, fallbackLabel = 'Volver', className, style, hideIcon, hideLabel }: BackLinkProps) {
  const searchParams = useSearchParams()
  const returnTo = searchParams.get('returnTo')
  
  const isSafeReturn = isSafeInternalPath(returnTo)
  const href = isSafeReturn ? returnTo : fallbackHref
  
  // Si hay un returnTo explícito, el texto genérico 'Volver' es más seguro que un 'Volver a X' hardcoded
  // Pero si es un botón como 'Cancelar' y oculta el icono, respetamos el fallbackLabel original
  const label = isSafeReturn && !hideIcon ? 'Volver' : fallbackLabel

  return (
    <Link href={href} className={className} style={style}>
      {!hideIcon && <ArrowLeft size={14} />}
      {!hideLabel && <span>{label}</span>}
    </Link>
  )
}

export default function BackLink(props: BackLinkProps) {
  // Envolvemos en Suspense porque useSearchParams des-optimiza el render estático de Next.js
  return (
    <Suspense fallback={
      <Link href={props.fallbackHref} className={props.className} style={props.style}>
        {!props.hideIcon && <ArrowLeft size={14} />}
        {!props.hideLabel && <span>{props.fallbackLabel || 'Volver'}</span>}
      </Link>
    }>
      <BackLinkContent {...props} />
    </Suspense>
  )
}
