'use client'

import React, { useState } from 'react'
import Link from 'next/link'
import {
  UserPlus,
  Mail,
  Stethoscope,
  User,
  CheckCircle2,
  Copy,
  Check,
  ArrowLeft,
  Key,
  Sparkles,
  AlertCircle,
  Loader2
} from 'lucide-react'

export default function AdminNewInvitationForm() {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [successLink, setSuccessLink] = useState('')
  const [successPin, setSuccessPin] = useState('')
  const [form, setForm] = useState({ email: '', role: 'veterinarian' })

  const setField = (key: string, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.email.trim()) return

    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/invitations/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: form.email, role: form.role }),
      })
      const result = await res.json()
      if (!res.ok) {
        setError(result.error ?? 'Error al generar la invitación')
        setLoading(false)
        return
      }
      setSuccessLink(result.url)
      setSuccessPin(result.pin ?? '')
    } catch (err: any) {
      setError(err?.message || 'Ocurrió un error inesperado')
    } finally {
      setLoading(false)
    }
  }

  const handleCopy = () => {
    if (!successLink) return
    navigator.clipboard.writeText(successLink)
    setCopied(true)
    setTimeout(() => setCopied(false), 2500)
  }

  const roles = [
    {
      value: 'veterinarian',
      label: 'Veterinario Profesional',
      badge: 'PRO',
      desc: 'Acceso completo al panel médico, videoconsultas, historial clínico y gestión de equipo.',
      icon: Stethoscope,
    },
    {
      value: 'pet_owner',
      label: 'Tutor de Mascota',
      badge: 'CLIENTE',
      desc: 'Acceso a la vista de dueño para agendar citas, consultar fichas de mascotas y compras.',
      icon: User,
    },
  ]

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Header Breadcrumb & Title */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-500 hover:text-[var(--vp-coral)] transition-colors no-underline"
        >
          <ArrowLeft size={14} />
          <span>Volver al Panel de Control</span>
        </Link>
        <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 bg-slate-100 px-3 py-1 rounded-full">
          Flujo B · Registro Directo
        </span>
      </div>

      {/* Main Card */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-md overflow-hidden">
        {/* Card Header Banner */}
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 p-6 text-white flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-xs flex items-center justify-center shrink-0 border border-white/10 text-[var(--vp-coral)]">
            <UserPlus size={24} />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold text-white m-0 tracking-tight">
              Generar Invitación Administrativa
            </h1>
            <p className="text-xs text-slate-300 m-0 mt-1 font-medium leading-relaxed">
              Se enviará un correo electrónico de invitación y se generará un código PIN con enlace de acceso directo.
            </p>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-6 sm:p-8">
          {successLink ? (
            /* Success View */
            <div className="space-y-6 animate-in fade-in">
              <div className="text-center space-y-2">
                <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 size={32} />
                </div>
                <h3 className="text-lg font-black text-slate-900 m-0">¡Invitación Creada con Éxito!</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto m-0">
                  Se ha enviado la notificación por email a <strong className="text-slate-800">{form.email}</strong>.
                </p>
              </div>

              {/* PIN Code Box */}
              {successPin && (
                <div className="bg-gradient-to-br from-red-50/80 via-amber-50/40 to-red-50/30 rounded-2xl p-5 border border-red-100 text-center space-y-2 relative overflow-hidden">
                  <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-red-700">
                    <Key size={14} />
                    <span>Código PIN de Registro</span>
                  </div>
                  <div className="text-3xl sm:text-4xl font-black tracking-widest font-mono text-[var(--vp-coral)] py-1">
                    {successPin}
                  </div>
                  <p className="text-[11px] text-slate-500 m-0">
                    Comparte este código con el usuario invitado para verificar su registro.
                  </p>
                </div>
              )}

              {/* Direct Link Input */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">Enlace Directo de Registro</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={successLink}
                    className="w-full px-3.5 py-2.5 text-xs bg-slate-50 border border-slate-200 rounded-xl font-mono text-slate-700 outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1.5 bg-[var(--vp-coral)] hover:bg-red-600 text-white font-bold text-xs px-4 py-2.5 rounded-xl shrink-0 transition-colors border-none cursor-pointer shadow-xs"
                  >
                    {copied ? <Check size={15} /> : <Copy size={15} />}
                    <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
                  </button>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                <Link
                  href="/admin"
                  className="flex-1 py-3 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl text-center no-underline transition-colors"
                >
                  Volver al Panel
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setSuccessLink('')
                    setSuccessPin('')
                    setForm({ email: '', role: 'veterinarian' })
                  }}
                  className="flex-1 py-3 text-xs font-bold text-white bg-slate-900 hover:bg-slate-800 rounded-xl border-none cursor-pointer transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <Sparkles size={14} />
                  <span>Generar Otra Invitación</span>
                </button>
              </div>
            </div>
          ) : (
            /* Form View */
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email Input */}
              <div className="space-y-1.5">
                <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  Correo Electrónico del Invitado <span className="text-[var(--vp-coral)]">*</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    placeholder="ej. veterinario@clinica.com"
                    value={form.email}
                    onChange={e => setField('email', e.target.value)}
                    className="w-full pl-10 pr-4 py-3 text-xs sm:text-sm border border-slate-200 rounded-2xl outline-none focus:border-[var(--vp-coral)] focus:ring-3 focus:ring-red-500/10 transition-all font-medium"
                  />
                  <Mail size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                </div>
              </div>

              {/* Role Selection */}
              <div className="space-y-2">
                <label className="block text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  Rol a Asignar en la Plataforma <span className="text-[var(--vp-coral)]">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {roles.map(r => {
                    const isSelected = form.role === r.value
                    const IconComp = r.icon
                    return (
                      <button
                        key={r.value}
                        type="button"
                        onClick={() => setField('role', r.value)}
                        className={`p-4 rounded-2xl border text-left transition-all duration-200 cursor-pointer relative flex flex-col justify-between space-y-3 ${
                          isSelected
                            ? 'border-[var(--vp-coral)] bg-red-50/60 shadow-sm ring-2 ring-red-500/20'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                              isSelected
                                ? 'bg-[var(--vp-coral)] text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            <IconComp size={18} />
                          </div>
                          <span
                            className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                              isSelected
                                ? 'bg-red-200/70 text-red-800'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {r.badge}
                          </span>
                        </div>

                        <div>
                          <p
                            className={`text-xs font-extrabold m-0 ${
                              isSelected ? 'text-[var(--vp-coral)]' : 'text-slate-900'
                            }`}
                          >
                            {r.label}
                          </p>
                          <p className="text-[11px] text-slate-500 m-0 mt-1 font-medium leading-relaxed">
                            {r.desc}
                          </p>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Error Banner */}
              {error && (
                <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
                  <AlertCircle size={16} className="shrink-0 text-red-500" />
                  <span>{error}</span>
                </div>
              )}

              {/* Buttons */}
              <div className="pt-4 border-t border-slate-100 flex items-center gap-3">
                <Link
                  href="/admin"
                  className="flex-1 py-3 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-2xl text-center no-underline transition-colors"
                >
                  Cancelar
                </Link>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-3 text-xs font-bold text-white bg-[var(--vp-coral)] hover:bg-red-600 rounded-2xl border-none cursor-pointer transition-all shadow-md shadow-red-500/20 active:scale-98 inline-flex items-center justify-center gap-2"
                >
                  {loading ? <Loader2 size={16} className="animate-spin" /> : null}
                  <span>{loading ? 'Generando Invitación...' : 'Generar Invitación →'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
