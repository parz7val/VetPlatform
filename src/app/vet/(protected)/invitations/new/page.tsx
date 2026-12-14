'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import BackLink from '@/components/shared/BackLink'
import PetSearch from '@/components/shared/PetSearch'
import PageHeader from '@/components/shared/PageHeader'

import { useVetPets } from '@/components/vet/providers/VetDataContext'

export default function NewInvitationPage() {
  const { pets } = useVetPets()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [successLink, setSuccessLink] = useState('')
  const [successPin, setSuccessPin] = useState('')
  const [form, setForm] = useState({ email: '', role: 'pet_owner', pet_id: '' })

  const set = (k: string, v: string) => setForm(p => ({ ...p, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/invitations/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email, role: form.role, pet_id: form.pet_id }),
      })
      const result = await res.json()
      if (!res.ok) { 
        setError(result.error ?? 'Error creando invitación')
        return 
      }
      setSuccessLink(result.url)
      setSuccessPin(result.pin ?? '')
    } catch (err) {
      console.error('[NewInvitationPage] Error:', err)
      setError('Error de conexión al crear invitación')
    } finally {
      setLoading(false)
    }
  }

  const roles = [
    { value: 'pet_owner', label: 'Tutor', desc: 'Accede al perfil de su mascota e historial' },
    { value: 'veterinarian', label: 'Colega veterinario', desc: 'Puede atender a los mismos pacientes' },
  ]

  return (
    <div className="max-w-lg">
      <div className="vp-card">
        <BackLink 
          fallbackHref="/vet/invitations" 
          fallbackLabel="Invitaciones"
          className="text-xs mb-6 inline-block vp-muted-text"
        />
        <PageHeader
          title="Nueva invitación"
          subtitle="El invitado recibirá un link de acceso directo"
        />

        {successLink ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl border border-[var(--vp-border)] bg-[var(--vp-bg)] text-center">
              <p className="text-sm font-medium mb-3 vp-ink">¡Invitación creada con éxito!</p>
              <p className="text-xs vp-muted-text mb-4">
                Se ha enviado un correo electrónico a <strong>{form.email}</strong>.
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
            <BackLink 
              fallbackHref="/vet/invitations" 
              fallbackLabel="Volver a invitaciones"
              hideIcon={true}
              className="block w-full py-3 text-sm font-semibold rounded-lg border text-center border-[var(--vp-border)] vp-ink"
            />
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-1.5 vp-ink">Email *</label>
              <input
                type="email" value={form.email}
                onChange={e => set('email', e.target.value)}
                required className="vp-input" placeholder="tutor@email.com"
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2 vp-ink">Rol *</label>
              <div className="space-y-2">
                {roles.map(r => {
                  const isSelected = form.role === r.value
                  return (
                    <button key={r.value} type="button" onClick={() => set('role', r.value)}
                      className={`w-full text-left px-4 py-3 rounded-xl border transition ${
                        isSelected ? 'border-[var(--vp-coral)] bg-[var(--vp-coral-soft)]' : 'border-[var(--vp-border)] bg-white'
                      }`}>
                      <p className={`text-sm font-medium ${isSelected ? 'text-[var(--vp-coral)]' : 'vp-ink'}`}>{r.label}</p>
                      <p className="text-xs mt-0.5 vp-muted-text">{r.desc}</p>
                    </button>
                  )
                })}
              </div>
            </div>

            {form.role === 'pet_owner' && pets.length > 0 && (
              <div>
                <label className="block text-sm font-medium mb-1.5 vp-ink">
                  Mascota (opcional)
                </label>
                <PetSearch
                  pets={pets}
                  value={form.pet_id}
                  onChange={v => set('pet_id', v)}
                />
              </div>
            )}

            {error && (
              <div className="text-sm p-3 rounded-lg bg-[var(--vp-coral-soft)] text-[var(--vp-coral-dark)]">
                {error}
              </div>
            )}

            <div className="flex gap-3 pt-2">
              <Link href="/vet/invitations"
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
