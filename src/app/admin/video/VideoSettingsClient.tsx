'use client'

import React, { useState } from 'react'
import { Video, Settings, CheckCircle, AlertCircle, Loader2, ShieldCheck, Lock, Server } from 'lucide-react'
import { useVideoProvider } from '@/hooks/useVideoProvider'

interface VideoSettingsClientProps {
  initialSettings: {
    provider: 'webrtc' | 'jitsi'
    jitsi_server_url: string | null
    turn_server_url: string | null
  }
}

export default function VideoSettingsClient({ initialSettings }: VideoSettingsClientProps) {
  const [provider, setProvider] = useState<'webrtc' | 'jitsi'>(initialSettings.provider)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const { mutate } = useVideoProvider()

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    setSuccess(null)

    try {
      const res = await fetch('/api/admin/video-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider })
      })

      const data = await res.json()

      if (!res.ok) {
        throw new Error(data.error || 'Error al guardar la configuración')
      }

      setSuccess('Proveedor de videollamada actualizado correctamente.')
      mutate(provider)
    } catch (err) {
      console.error('[VideoSettings] Save error:', err)
      setError(err instanceof Error ? err.message : 'Error al conectar con el servidor')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Header */}
      <div className="vp-page-hdr">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2.5" style={{ color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>
            <Video size={24} className="text-vp-coral" />
            Configuración de Videollamadas
          </h1>
          <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
            Administra el proveedor de video activo para las teleconsultas virtuales.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Selector & Settings Form */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <form onSubmit={handleSave} className="bg-white rounded-2xl border p-6 flex flex-col gap-6" style={{ borderColor: 'var(--vp-border)' }}>
            <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--vp-border)' }}>
              <div className="flex items-center gap-2">
                <Settings size={18} className="text-slate-500" />
                <h2 className="font-bold text-sm text-slate-800">Proveedor de Videollamada Activo</h2>
              </div>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200/60 flex items-center gap-1.5">
                <Lock size={12} /> Servidores Seguros (.env)
              </span>
            </div>

            {error && (
              <div className="p-4 bg-rose-50 text-rose-800 rounded-xl text-xs flex items-center gap-2 border border-rose-200/50">
                <AlertCircle size={14} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {success && (
              <div className="p-4 bg-emerald-50 text-emerald-800 rounded-xl text-xs flex items-center gap-2 border border-emerald-200/50">
                <CheckCircle size={14} className="shrink-0" />
                <span>{success}</span>
              </div>
            )}

            {/* Provider Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* WebRTC Card */}
              <div
                onClick={() => setProvider('webrtc')}
                className={`rounded-2xl border p-5 flex flex-col gap-3 cursor-pointer transition-all ${
                  provider === 'webrtc'
                    ? 'border-indigo-600 bg-indigo-50/20 shadow-md shadow-indigo-600/5'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    provider === 'webrtc' ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    WebRTC Nativo
                  </span>
                  {provider === 'webrtc' && (
                    <span className="w-3.5 h-3.5 rounded-full bg-indigo-600 border border-white flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 mb-1">Punto a Punto (P2P)</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Conexión directa entre cliente y veterinario. Gestionado mediante Coturn TURN/STUN en servidor.
                  </p>
                </div>
              </div>

              {/* Jitsi Card */}
              <div
                onClick={() => setProvider('jitsi')}
                className={`rounded-2xl border p-5 flex flex-col gap-3 cursor-pointer transition-all ${
                  provider === 'jitsi'
                    ? 'border-emerald-600 bg-emerald-50/20 shadow-md shadow-emerald-600/5'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                <div className="flex justify-between items-center">
                  <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    provider === 'jitsi' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}>
                    Jitsi Meet
                  </span>
                  {provider === 'jitsi' && (
                    <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 border border-white flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-slate-800 mb-1">Videollamada en Iframe</h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Integración mediante servidor Jitsi. Permite JWT para salas seguras y no requiere WebRTC manual.
                  </p>
                </div>
              </div>
            </div>

            {/* Read-Only Server Infrastructure Indicator */}
            <div className="p-4 bg-slate-50 border border-slate-200/80 rounded-2xl space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Server size={15} className="text-vp-coral" />
                <span>Infraestructura Gestionada en Servidor</span>
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Los dominios y credenciales de videollamada (<code>NEXT_PUBLIC_JITSI_DOMAIN</code>, <code>JITSI_APP_SECRET</code>, <code>TURN_SERVER_URL</code>) se administran de forma segura en las variables de entorno del servidor.
              </p>
            </div>

            {/* Save Button */}
            <button
              type="submit"
              disabled={loading}
              className="btn-vp py-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer shadow-sm disabled:opacity-50 border-none"
            >
              {loading ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  <span>Guardando Cambios...</span>
                </>
              ) : (
                <span>Aplicar Proveedor de Video</span>
              )}
            </button>
          </form>
        </div>

        {/* Sidebar Info Card */}
        <div className="bg-white rounded-2xl border p-6 flex flex-col gap-4" style={{ borderColor: 'var(--vp-border)' }}>
          <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--vp-border)' }}>
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400">Estado de Servidores</h3>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
              <span className="text-slate-500">HTTPS Seguro</span>
              <span className="font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md text-[10px]">Activo</span>
            </div>
            
            <div className="flex items-center justify-between text-xs pb-2 border-b border-slate-100">
              <span className="text-slate-500">Signaling Channel</span>
              <span className="font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md text-[10px]">Supabase RT</span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500">Proveedor Actual</span>
              <span className={`font-semibold px-2 py-0.5 rounded-md text-[10px] ${
                provider === 'webrtc' ? 'text-indigo-600 bg-indigo-50' : 'text-emerald-600 bg-emerald-50'
              }`}>
                {provider === 'webrtc' ? 'WebRTC' : 'Jitsi'}
              </span>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 text-[11px] text-slate-500 leading-relaxed mt-2 flex items-start gap-2">
            <ShieldCheck size={16} className="text-emerald-600 shrink-0 mt-0.5" />
            <span>
              <strong>Zero-Trust:</strong> Las URLs y llaves secretas de firmado se leen exclusivamente desde el backend para evitar riesgos de inyección y exposición de credenciales.
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
