'use client'

import React, { useState } from 'react'
import { requestTutorAccessAction } from '@/app/actions/patients'
import { Mail, Search, Send, UserPlus, CheckCircle, AlertCircle, Loader2 } from 'lucide-react'

interface TutorSearchWidgetProps {
  onRegisterManually: (email: string) => void
}

interface TutorProfile {
  id: string
  full_name: string
  email: string
  avatar_url: string | null
}

export default function TutorSearchWidget({ onRegisterManually }: TutorSearchWidgetProps) {
  const [email, setEmail] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchedEmail, setSearchedEmail] = useState('')
  const [tutor, setTutor] = useState<TutorProfile | null>(null)
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState('')

  // Access request state
  const [requestStatus, setRequestStatus] = useState<null | 'sending' | 'sent' | 'error' | 'already_sent'>(null)
  const [requestError, setRequestError] = useState('')

  // Invitation state
  const [inviting, setInviting] = useState(false)
  const [inviteSent, setInviteSent] = useState(false)

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return

    setSearching(true)
    setError('')
    setTutor(null)
    setHasSearched(false)
    setRequestStatus(null)
    setInviteSent(false)
    setSearchedEmail(email.trim())

    try {
      const response = await fetch(`/api/vet/tutors/search?email=${encodeURIComponent(email.trim())}`)
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'Error al buscar el tutor')
      }

      setTutor(data.tutor || null)
      setHasSearched(true)
    } catch (err: any) {
      setError(err.message || 'Error de conexión')
    } finally {
      setSearching(false)
    }
  }

  const handleRequestAccess = async () => {
    if (!tutor) return
    setRequestStatus('sending')
    setRequestError('')

    try {
      const res = await requestTutorAccessAction(tutor.id)

      if (!res.success) {
        throw new Error(res.error || 'Error al enviar la solicitud')
      }

      if (res.alreadySent) {
        setRequestStatus('already_sent')
        return
      }

      setRequestStatus('sent')
    } catch (err: any) {
      console.error('Request access error:', err)
      setRequestStatus('error')
      setRequestError(err.message || 'Error al enviar la solicitud')
    }
  }

  const handleSendInvitation = async () => {
    setInviting(true)
    setError('')

    try {
      const response = await fetch('/api/vet/create-invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: searchedEmail, role: 'pet_owner' }),
      })

      const data = await response.json()
      if (!response.ok) {
        throw new Error(data.error || 'Error al enviar la invitación')
      }

      setInviteSent(true)
    } catch (err: any) {
      setError(err.message || 'Error al enviar la invitación')
    } finally {
      setInviting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
          <Mail className="w-5 h-5 text-vp-coral" />
          Buscador de Tutores
        </h2>
        <p className="text-xs text-gray-500 mt-1">Busca tutores registrados en VetPlatform por su correo electrónico para solicitar vincular a sus mascotas.</p>
      </div>

      <form onSubmit={handleSearch} className="flex gap-2">
        <input
          type="email"
          required
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="correo@ejemplo.com"
          className="flex-1 px-4 py-2.5 rounded-xl border text-sm outline-none transition"
          style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}
          onFocus={e => { e.currentTarget.style.borderColor = 'var(--vp-coral)' }}
          onBlur={e => { e.currentTarget.style.borderColor = 'var(--vp-border)' }}
        />
        <button
          type="submit"
          disabled={searching}
          className="btn-vp px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold transition bg-vp-coral text-white hover:bg-vp-coral-dark disabled:opacity-50"
        >
          {searching ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Search className="w-4 h-4" />
          )}
          Buscar
        </button>
      </form>

      {error && (
        <div className="text-sm p-3 rounded-lg flex items-center gap-2" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Resultados de Búsqueda */}
      {hasSearched && tutor && (
        <div className="border rounded-2xl p-5 space-y-4" style={{ borderColor: 'var(--vp-border)' }}>
          <div className="flex items-center gap-3">
            {tutor.avatar_url ? (
              <img
                src={tutor.avatar_url}
                alt={tutor.full_name}
                className="w-12 h-12 rounded-full object-cover border"
                style={{ borderColor: 'var(--vp-border)' }}
              />
            ) : (
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg"
                style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)' }}
              >
                {tutor.full_name?.[0]?.toUpperCase() || 'U'}
              </div>
            )}
            <div>
              <h3 className="font-semibold text-gray-900">{tutor.full_name}</h3>
              <p className="text-xs text-gray-500">{tutor.email}</p>
            </div>
          </div>

          <div className="pt-2">
            {requestStatus === 'sent' ? (
              <div className="text-sm p-3 rounded-xl flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200">
                <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                <div>
                  <p className="font-medium">Solicitud enviada</p>
                  <p className="text-xs text-emerald-600 mt-0.5">El tutor debe aprobar la vinculación desde la campana de notificaciones de su panel.</p>
                </div>
              </div>
            ) : requestStatus === 'already_sent' ? (
              <div className="text-sm p-3 rounded-xl flex items-center gap-2 bg-amber-50 text-amber-800 border border-amber-200">
                <AlertCircle className="w-5 h-5 text-amber-600 flex-shrink-0" />
                <div>
                  <p className="font-medium">Solicitud pendiente</p>
                  <p className="text-xs text-amber-600 mt-0.5">Ya existe una solicitud de vinculación activa enviada a este tutor.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleRequestAccess}
                  disabled={requestStatus === 'sending'}
                  className="btn-vp w-full py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 text-sm text-white bg-vp-coral hover:bg-vp-coral-dark disabled:opacity-50"
                >
                  {requestStatus === 'sending' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  Solicitar Vinculación
                </button>
                {requestStatus === 'error' && (
                  <p className="text-xs text-red-600 flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> {requestError}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Estado vacío (Tutor no registrado) */}
      {hasSearched && !tutor && (
        <div className="border border-dashed rounded-2xl p-6 text-center space-y-5" style={{ borderColor: 'var(--vp-border)' }}>
          <div className="space-y-1">
            <p className="text-sm font-semibold text-gray-900">Usuario no encontrado</p>
            <p className="text-xs text-gray-500">No encontramos ninguna cuenta activa para <span className="font-medium text-gray-700">{searchedEmail}</span>.</p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2 justify-center">
            {inviteSent ? (
              <div className="text-sm px-4 py-2.5 rounded-xl flex items-center gap-2 bg-emerald-50 text-emerald-800 border border-emerald-200 justify-center">
                <CheckCircle className="w-4 h-4 text-emerald-600" />
                <span>Invitación enviada</span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSendInvitation}
                disabled={inviting}
                className="px-4 py-2.5 rounded-xl border text-sm font-medium transition hover:bg-gray-50 flex items-center justify-center gap-2 disabled:opacity-50"
                style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}
              >
                {inviting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                Enviar invitación por correo
              </button>
            )}

            <button
              type="button"
              onClick={() => onRegisterManually(searchedEmail)}
              className="btn-vp px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-vp-coral hover:bg-vp-coral-dark transition"
            >
              Registrar paciente manualmente
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
