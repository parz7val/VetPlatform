'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import PageHeader from '@/components/shared/PageHeader'

export default function OwnerNewInvitationPage() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successLink, setSuccessLink] = useState('')
  const [successPin, setSuccessPin] = useState('')
  const [email, setEmail] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    const res = await fetch('/api/invitations/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, role: 'pet_owner' }), // Tutores solo invitan tutores
    })
    const result = await res.json()
    if (!res.ok) { setError(result.error ?? 'Error creando invitación'); setLoading(false); return }
    setSuccessLink(result.url)
    setSuccessPin(result.pin ?? '')
    setLoading(false)
  }

  return (
    <div className="max-w-lg">
      <div className="vp-card">
        <Link href="/owner/profile" className="text-xs mb-6 inline-block vp-muted-text">← Volver al perfil</Link>
        <PageHeader
          title="Invitar a un tutor"
          subtitle="El invitado recibirá un link de acceso directo para crear su cuenta"
        />

        {successLink ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] text-center">
              <p className="text-sm font-medium mb-3 vp-ink">¡Invitación creada con éxito!</p>
              <p className="text-xs vp-muted-text mb-4">
                Se ha enviado un correo electrónico a <strong>{email}</strong>.
                También puedes copiar el enlace directo y enviarlo tú mismo:
              </p>
              {successPin && (
                <div className="rounded-xl p-4 mb-4" style={{ background: 'var(--vp-coral-soft)' }}>
                  <p className="text-xs font-medium mb-1" style={{ color: 'var(--vp-coral-dark)' }}>Código de acceso</p>
                  <p style={{ fontSize: 32, fontWeight: 800, letterSpacing: 8, fontFamily: 'monospace', color: 'var(--vp-coral)' }}>
                    {successPin}
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--vp-coral-dark)', opacity: 0.7 }}>
                    Comparte este código con el invitado
                  </p>
                </div>
              )}
              <div className="flex gap-2">
                <input type="text" readOnly value={successLink} className="vp-input text-xs flex-1 bg-white" />
                <button
                  type="button"
                  onClick={() => navigator.clipboard.writeText(successLink)}
                  className="btn-vp px-4 py-2 text-xs"
                >
                  Copiar
                </button>
              </div>
            </div>
            <Link href="/owner/profile" className="block w-full py-3 text-sm font-semibold rounded-lg border text-center border-[var(--vp-border)] vp-ink">
              Volver al perfil
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-1.5 vp-ink">Email del invitado *</label>
              <input
                type="email" value={email}
                onChange={e => setEmail(e.target.value)}
                required className="vp-input" placeholder="tutor@email.com"
              />
            </div>

            {error && (
              <div className="text-sm p-3 rounded-lg bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)]">
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Link href="/owner/profile"
                className="flex-1 py-3 text-sm font-semibold rounded-lg border text-center border-[var(--vp-border)] vp-ink">
                Cancelar
              </Link>
              <button type="submit" disabled={loading} className="btn-vp flex-1 py-3 text-sm">
                {loading ? 'Creando...' : '✓ Crear invitación'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
