'use client'

import { useEffect, useState } from 'react'
import { getVetVerificationStatusAction } from '@/app/actions/vet-onboarding'
import { AlertTriangle, Clock, XCircle } from 'lucide-react'
import Link from 'next/link'

type ReviewStatus = 'draft' | 'pending_review' | 'approved' | 'rejected'

interface BannerConfig {
  icon: React.ReactNode
  bg: string
  border: string
  iconColor: string
  title: string
  description: string
  cta?: { label: string; href: string }
}

const BANNER_CONFIG: Record<Exclude<ReviewStatus, 'approved'>, BannerConfig> = {
  draft: {
    icon: <AlertTriangle size={18} strokeWidth={2} />,
    bg: 'rgba(59, 169, 156, 0.07)',
    border: 'var(--vp-coral)',
    iconColor: 'var(--vp-coral)',
    title: 'Tu perfil aún no es visible para los tutores',
    description: 'Para recibir citas y aparecer en el directorio, debes completar la verificación de documentos.',
    cta: { label: 'Completar verificación', href: '/auth/register-vet?step=3' },
  },
  pending_review: {
    icon: <Clock size={18} strokeWidth={2} />,
    bg: 'rgba(234, 179, 8, 0.08)',
    border: '#ca8a04',
    iconColor: '#ca8a04',
    title: 'Tus documentos están siendo revisados',
    description: 'El equipo de soporte de VetPlatform está verificando tu información. Te avisaremos cuando sea aprobado.',
  },
  rejected: {
    icon: <XCircle size={18} strokeWidth={2} />,
    bg: 'rgba(239, 68, 68, 0.07)',
    border: 'var(--vp-danger-fg)',
    iconColor: 'var(--vp-danger-fg)',
    title: 'Tu verificación fue rechazada',
    description: 'El equipo de soporte encontró un problema con tus documentos.',
    cta: { label: 'Ver motivo y corregir', href: '/auth/register-vet?step=3' },
  },
}

export default function VerificationBanner() {
  const [status, setStatus] = useState<ReviewStatus | null>(null)
  const [step, setStep] = useState<number>(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    getVetVerificationStatusAction().then(res => {
      if (active) {
        setStatus((res.review_status as ReviewStatus) ?? null)
        setStep(res.onboarding_step ?? 0)
        setLoading(false)
      }
    }).catch(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  // No mostrar nada si está aprobado, no hay sesión, o está cargando
  if (loading || !status || status === 'approved') return null

  const config = { ...BANNER_CONFIG[status] }
  
  if (status === 'pending_review' && step > 0 && step < 9) {
    config.cta = { label: 'Completar perfil público', href: `/auth/register-vet?step=${Math.max(7, step)}` }
  }

  return (
    <div
      role="alert"
      style={{
        background:   config.bg,
        borderLeft:   `3px solid ${config.border}`,
        borderRadius: 'var(--vp-r-sm)',
        padding:      '14px 16px',
        marginBottom: 24,
        display:      'flex',
        alignItems:   'center',
        flexWrap:     'wrap',
        gap:          12,
      }}
    >
      {/* Icono */}
      <span style={{ color: config.iconColor, flexShrink: 0 }}>
        {config.icon}
      </span>

      {/* Texto */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{
          font:   'var(--vp-text-h3)',
          color:  'var(--vp-ink)',
          margin: 0,
        }}>
          {config.title}
        </p>
        <p style={{
          font:       'var(--vp-text-sm)',
          color:      'var(--vp-muted)',
          margin:     '3px 0 0',
          lineHeight: 1.5,
        }}>
          {config.description}
        </p>
      </div>

      {/* CTA */}
      {config.cta && (
        <Link
          href={config.cta.href}
          style={{
            display:     'inline-flex',
            alignItems:  'center',
            justifyContent: 'center',
            flexShrink:   0,
            font:         'var(--vp-text-accent)',
            fontSize:     13,
            fontWeight:   600,
            color:        '#fff',
            background:   'var(--vp-coral)',
            padding:      '8px 16px',
            borderRadius: 8,
            textDecoration: 'none',
            whiteSpace:   'nowrap',
            transition:   'background 0.2s',
          }}
        >
          {config.cta.label}
        </Link>
      )}
    </div>
  )
}
