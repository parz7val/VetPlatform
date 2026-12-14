'use client'

import React, { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Send, MessageSquarePlus, Search, Check, AlertCircle, Loader2, Calendar, Stethoscope, Syringe } from 'lucide-react'
import Link from 'next/link'
import BackLink from '@/components/shared/BackLink'
import { parseEncryptedOrRawParams } from '@/lib/security/url-crypto'

type VetOption = {
  id: string
  full_name: string
  avatar_url?: string | null
  specialty?: string | null
  gender?: string | null
  role?: string
}

function getVetPrefix(gender?: string | null): string {
  if (gender === 'male') return 'Dr.'
  if (gender === 'female') return 'Dra.'
  return 'Dr/a.'
}

function NewMessageContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const [vets, setVets] = useState<VetOption[]>([])
  const [loadingVets, setLoadingVets] = useState(true)
  const [vetId, setVetId] = useState<string>('')
  const [body, setBody] = useState<string>('')
  const [searchTerm, setSearchTerm] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [mounted, setMounted] = useState(false)

  // Initialize from searchParams (encrypted or raw) safely on client
  useEffect(() => {
    setMounted(true)
    const parsed = parseEncryptedOrRawParams<{ vetId?: string; body?: string }>(searchParams)
    if (parsed.vetId) setVetId(parsed.vetId)
    if (parsed.body) setBody(parsed.body)
  }, [searchParams])

  useEffect(() => {
    fetch('/api/owner/vet-network')
      .then(r => r.json())
      .then((data: { network?: VetOption[] }) => {
        const seen = new Set<string>()
        const rows = (data.network ?? []).filter(v => {
          if (!v.id || seen.has(v.id)) return false
          seen.add(v.id)
          return true
        })
        setVets(rows)
        const currentVetIdFromUrl = searchParams.get('vetId')
        if (rows.length === 1 && !currentVetIdFromUrl) {
          setVetId(rows[0].id)
        }
      })
      .catch(() => {
        /* non-blocking */
      })
      .finally(() => {
        setLoadingVets(false)
      })
  }, [searchParams])

  const selectedVet = vets.find(v => v.id === vetId)

  const filteredVets = vets.filter(v => {
    if (!searchTerm.trim()) return true
    const term = searchTerm.toLowerCase()
    return (
      v.full_name.toLowerCase().includes(term) ||
      (v.specialty && v.specialty.toLowerCase().includes(term))
    )
  })

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!vetId || !body.trim()) {
      setError('Por favor selecciona un veterinario y escribe tu mensaje.')
      return
    }
    setSending(true)
    setError('')

    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vet_id: vetId,
          subject: 'Chat directo',
          body: body.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(data.error ?? 'Error al enviar el mensaje')
        setSending(false)
        return
      }
      router.push(`/owner/messages/${data.conversation.id}`)
    } catch {
      setError('Error de conexión al enviar el mensaje')
      setSending(false)
    }
  }

  const handleQuickChip = (text: string) => {
    setBody(prev => (prev.trim() ? `${prev}\n\n${text}` : text))
  }

  if (!mounted) {
    return (
      <div className="py-16 text-center text-xs text-slate-400">
        <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
        <span>Cargando formulario...</span>
      </div>
    )
  }

  return (
    <div className="max-w-xl mx-auto px-4 py-6 sm:py-10 animate-in fade-in">
      {/* Header Bar */}
      <div className="flex items-center gap-3.5 mb-6">
        <BackLink
          fallbackHref="/owner/messages"
          hideLabel
          className="w-10 h-10 rounded-2xl bg-white border border-slate-200/80 shadow-xs flex items-center justify-center text-slate-600 hover:text-slate-900 transition-colors"
        />
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 m-0 tracking-tight flex items-center gap-2">
            Nuevo Mensaje
            <MessageSquarePlus className="w-5 h-5 text-[var(--vp-coral)] shrink-0" />
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 m-0 font-medium">
            Comunícate de forma segura con tu red de veterinarios
          </p>
        </div>
      </div>

      {/* Main Card Container */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs p-5 sm:p-7 space-y-6">
        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Select Veterinarian */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                1. Selecciona Veterinario
              </label>
              {vets.length > 1 && (
                <span className="text-[11px] font-semibold text-slate-400">
                  {vets.length} veterinarios vinculados
                </span>
              )}
            </div>

            {loadingVets ? (
              <div className="py-6 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl border border-slate-100">
                <Loader2 className="w-4 h-4 animate-spin mx-auto mb-1.5 text-slate-400" />
                <span>Cargando red de veterinarios...</span>
              </div>
            ) : vets.length === 0 ? (
              <div className="p-6 text-center bg-amber-50/60 border border-amber-200/70 rounded-2xl space-y-2">
                <AlertCircle className="w-6 h-6 text-amber-500 mx-auto" />
                <p className="text-xs font-medium text-amber-900 m-0">
                  Aún no tienes veterinarios vinculados en tu red de atención.
                </p>
                <Link
                  href="/directorio"
                  className="inline-flex items-center gap-1 text-xs font-bold text-[var(--vp-coral)] hover:underline pt-1"
                >
                  <Search size={13} />
                  <span>Explorar directorio de veterinarios</span>
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {/* Optional Search Filter if > 3 Vets */}
                {vets.length > 3 && (
                  <div className="relative mb-2">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Buscar por nombre o especialidad..."
                      value={searchTerm}
                      onChange={e => setSearchTerm(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs text-slate-800 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--vp-coral)]/20 focus:border-[var(--vp-coral)] transition-all placeholder:text-slate-400"
                    />
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 max-h-[220px] overflow-y-auto pr-1">
                  {filteredVets.map(v => {
                    const isSelected = v.id === vetId
                    const initials = v.full_name?.[0]?.toUpperCase() ?? '?'
                    const prefix = getVetPrefix(v.gender)

                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => setVetId(v.id)}
                        className={`w-full flex items-center justify-between p-3 rounded-2xl text-left border-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'border-[var(--vp-coral)] bg-rose-50/40 shadow-xs'
                            : 'border-slate-100 hover:border-slate-200 bg-white hover:bg-slate-50/60'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {v.avatar_url ? (
                            <img
                              src={v.avatar_url}
                              alt={v.full_name}
                              className="w-10 h-10 rounded-xl object-cover shrink-0 shadow-xs"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-400 to-rose-600 text-white font-bold text-sm flex items-center justify-center shrink-0 shadow-xs">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-slate-900 truncate m-0">
                              {prefix} {v.full_name}
                            </h4>
                            <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5 m-0">
                              {v.specialty || 'Veterinario General'}
                            </p>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="w-6 h-6 rounded-full bg-[var(--vp-coral)] text-white flex items-center justify-center shrink-0 shadow-xs animate-in zoom-in-75">
                            <Check size={14} strokeWidth={2.5} />
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. Compose Message Body */}
          {vetId && (
            <div className="space-y-3 pt-2 border-t border-slate-100 animate-in fade-in">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  2. Mensaje para {selectedVet ? `${getVetPrefix(selectedVet.gender)} ${selectedVet.full_name}` : 'Veterinario'}
                </label>
                <span className="text-[11px] font-medium text-slate-400">
                  {body.length} / 5000
                </span>
              </div>

              {/* Quick Chip Prompts */}
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChip(
                      'Hola, quisiera consultar si tienen disponibilidad para una cita médica presencial en los próximos días.'
                    )
                  }
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors border-none cursor-pointer flex items-center gap-1.5"
                >
                  <Calendar size={13} className="text-slate-500" />
                  <span>Disponibilidad de cita</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChip(
                      'Hola, quisiera hacer una consulta sobre el estado o avance de mi mascota tras su última revisión.'
                    )
                  }
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors border-none cursor-pointer flex items-center gap-1.5"
                >
                  <Stethoscope size={13} className="text-slate-500" />
                  <span>Seguimiento médico</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleQuickChip(
                      'Hola, quisiera consultar si disponen de stock para la vacuna de mi mascota.'
                    )
                  }
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors border-none cursor-pointer flex items-center gap-1.5"
                >
                  <Syringe size={13} className="text-slate-500" />
                  <span>Consulta sobre vacunas</span>
                </button>
              </div>

              <textarea
                value={body}
                onChange={e => setBody(e.target.value)}
                placeholder="Escribe tu mensaje o consulta detallada aquí..."
                maxLength={5000}
                required
                rows={6}
                autoFocus
                className="w-full p-4 text-xs sm:text-sm text-slate-800 bg-slate-50 border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[var(--vp-coral)]/20 focus:border-[var(--vp-coral)] transition-all placeholder:text-slate-400 resize-y min-h-[130px]"
              />
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2.5 text-red-700 text-xs font-semibold animate-in fade-in">
              <AlertCircle size={16} className="text-red-500 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 3. Send Action Button */}
          {vetId && (
            <button
              type="submit"
              disabled={sending || !body.trim()}
              className="w-full py-3.5 px-6 rounded-2xl bg-[var(--vp-coral)] hover:bg-[var(--vp-coral-dark)] text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-xs hover:scale-[1.005] active:scale-[0.995] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border-none"
            >
              {sending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Enviando mensaje...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Enviar mensaje</span>
                </>
              )}
            </button>
          )}
        </form>
      </div>
    </div>
  )
}

export default function NewMessagePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-xl mx-auto px-4 py-16 text-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-slate-400" />
          <span>Cargando interfaz de mensaje...</span>
        </div>
      }
    >
      <NewMessageContent />
    </Suspense>
  )
}
