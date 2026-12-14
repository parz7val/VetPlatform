'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { AlertTriangle, Loader2, MapPin, Globe, Search, Calendar } from 'lucide-react'
import Link from 'next/link'
import { AppointmentFlowState } from '@/types/appointment-flow'

type AvailableVet = {
  vet_id: string
  vet_name: string
  vet_slug: string
  distance: number
}

type Props = {
  state: AppointmentFlowState
  update: (p: Partial<AppointmentFlowState>) => void
  onClose: () => void
}

export default function StepImmediateLocator({ state, update, onClose }: Props) {
  const [loading, setLoading] = useState(true)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [vpnWarning, setVpnWarning] = useState(false)
  const [fallback, setFallback] = useState(false)
  const [vets, setVets] = useState<AvailableVet[]>([])
  const searchControllerRef = useRef<AbortController | null>(null)

  const [tempData, setTempData] = useState<{
    lat: number
    lng: number
    vets: AvailableVet[]
  } | null>(null)

  const processResults = useCallback((fetchedVets: AvailableVet[], lat: number, lng: number) => {
    setVets(fetchedVets)
    setLoading(false)

    if (fetchedVets.length === 0) {
      setTempData({ lat, lng, vets: [] })
      setFallback(true)
    }
  }, [])

  const requestEmergency = useCallback((isRetry: boolean = false) => {
    setLoading(true)
    setErrorMsg(null)
    if (!isRetry) {
      setVets([])
      setVpnWarning(false)
      setFallback(false)
    }

    const tryIPLocation = async () => {
      try {
        const res = await fetch('https://ipapi.co/json/')
        if (!res.ok) throw new Error('IP geolocation failed')
        const data = await res.json()
        if (typeof data.latitude === 'number' && typeof data.longitude === 'number') {
          return { lat: data.latitude, lng: data.longitude, city: data.city }
        }
      } catch (err) {
        console.warn('[StepImmediateLocator] Network IP location failed:', err)
      }
      return null
    }

    const executeImmediateSearch = async (payload: { lat?: number; lng?: number; global?: boolean }, infoMsg?: string) => {
      searchControllerRef.current?.abort()
      const controller = new AbortController()
      searchControllerRef.current = controller

      try {
        const res = await fetch('/api/owner/immediate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: controller.signal,
        })

        if (!res.ok) {
          const errData = await res.json()
          throw new Error(errData.error || 'Error al buscar clínicas.')
        }

        const data = await res.json()
        
        if (data.isOutOfZone && !isRetry && payload.lat && payload.lng) {
          setTempData({ lat: payload.lat, lng: payload.lng, vets: data.clinics || [] })
          setVpnWarning(true)
          setLoading(false)
          return
        }

        if (infoMsg) {
          setErrorMsg(infoMsg)
        }
        processResults(data.clinics || [], payload.lat ?? 0, payload.lng ?? 0)
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          setErrorMsg(err.message || 'Error de red al procesar la solicitud.')
          setLoading(false)
        }
      }
    }

    const handleFallback = async (reasonMsg: string) => {
      const ipLoc = await tryIPLocation()
      if (ipLoc) {
        executeImmediateSearch(
          { lat: ipLoc.lat, lng: ipLoc.lng }, 
          `${reasonMsg} Estimando ubicación aproximada a través de tu red de internet (${ipLoc.city || 'IP'}).`
        )
      } else {
        setErrorMsg(`${reasonMsg} Mostrando veterinarios disponibles de todas las zonas.`)
        executeImmediateSearch({ global: true })
      }
    }

    if (!navigator.geolocation) {
      handleFallback('Tu navegador no soporta geolocalización.')
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        executeImmediateSearch({ lat: position.coords.latitude, lng: position.coords.longitude })
      },
      (error) => {
        let msg = ''
        switch (error.code) {
          case error.PERMISSION_DENIED:
            msg = 'Permiso de ubicación denegado.'
            break
          case error.POSITION_UNAVAILABLE:
            msg = 'Ubicación no disponible.'
            break
          case error.TIMEOUT:
            msg = 'Tiempo de espera agotado al obtener ubicación.'
            break
          default:
            msg = 'Error al obtener ubicación.'
        }
        handleFallback(msg)
      },
      { enableHighAccuracy: true, timeout: 5000 }
    )
  }, [processResults])

  const handleBypassVpn = () => {
    setVpnWarning(false)
    if (tempData) {
      processResults(tempData.vets, tempData.lat, tempData.lng)
    }
  }

  const handleGlobalSearch = async () => {
    if (!tempData) return
    setFallback(false)
    setLoading(true)

    try {
      const res = await fetch('/api/owner/immediate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: tempData.lat,
          lng: tempData.lng,
          global: true,
        }),
      })

      if (!res.ok) {
        const errData = await res.json()
        throw new Error(errData.error || 'Error en videollamada global.')
      }

      const data = await res.json()
      setVets(data.clinics || [])
    } catch (err: any) {
      setErrorMsg(err.message || 'Error en consulta global.')
    } finally {
      setLoading(false)
    }
  }

  const handleBookEmergency = (vetId: string, vetName: string) => {
    update({
      selectedVet: {
        id: vetId,
        full_name: vetName,
        avatar_url: null,
        role: 'veterinarian',
        has_availability: true,
      },
      step: 5
    })
  }

  useEffect(() => {
    requestEmergency(false)
  }, [requestEmergency])

  // In Single-Tenant model, each vet is their own unit — no grouping needed
  const sortedVetsList = [...vets].sort((a, b) => a.distance - b.distance)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Loading state */}
      {loading && (
        <div style={{ textAlign: 'center', padding: '36px 0', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
          <div className="emergency-pulse-glow" style={{
            width: 54, height: 54, borderRadius: '50%',
            background: 'var(--vp-coral-soft)', display: 'flex',
            alignItems: 'center', justifyContent: 'center',
          }}>
            <Loader2 size={24} color="var(--vp-coral)" className="spinner-icon" />
          </div>
          <div>
            <p style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', fontWeight: 700, margin: '0 0 4px' }}>
              Buscando ayuda...
            </p>
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: 0 }}>
              Obteniendo tu ubicación y buscando veterinarios de guardia disponibles cercanos.
            </p>
          </div>
        </div>
      )}

      {/* Warning state (Non-blocking) */}
      {errorMsg && !loading && vets.length > 0 && (
        <div style={{
          background: '#fffbf0', border: '1.5px dashed var(--vp-warning-fg, #b7791f)',
          borderRadius: 'var(--vp-r-md)', padding: 12, marginBottom: 8,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <AlertTriangle size={20} color="var(--vp-warning-fg, #b7791f)" />
            <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-ink)', margin: 0, fontWeight: 500 }}>
              {errorMsg}
            </p>
          </div>
        </div>
      )}

      {/* Error state (Blocking if no clinics) */}
      {errorMsg && !loading && vets.length === 0 && (
        <div style={{
          background: 'var(--vp-danger-soft, #fdf2f2)',
          border: '1px solid var(--vp-danger, #f5c6cb)',
          borderRadius: 'var(--vp-r-md)', padding: 16, textAlign: 'center',
        }}>
          <AlertTriangle size={32} color="var(--vp-danger-fg, #ff3b30)" style={{ margin: '0 auto 12px', display: 'block' }} />
          <p style={{ font: 'var(--vp-text-body)', fontWeight: 700, color: 'var(--vp-ink)', margin: '0 0 8px' }}>
            No se pudo obtener la ubicación
          </p>
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', margin: '0 0 16px', lineHeight: 1.4 }}>
            {errorMsg} No hay veterinarios disponibles globalmente en este momento.
          </p>
          <button
            onClick={() => requestEmergency(true)}
            className="vp-btn vp-btn-primary"
            style={{ width: '100%', justifyContent: 'center' }}
          >
            Reintentar
          </button>
        </div>
      )}

      {/* VPN Warning View */}
      {vpnWarning && !loading && (
        <div style={{
          background: '#fffbf0', border: '1.5px dashed var(--vp-warning-fg, #b7791f)',
          borderRadius: 'var(--vp-r-md)', padding: 18,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <AlertTriangle size={22} color="var(--vp-warning-fg, #b7791f)" />
            <h4 style={{ margin: 0, font: 'var(--vp-text-h3)', color: 'var(--vp-warning-fg, #b7791f)' }}>Ubicación Inusual</h4>
          </div>
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-ink)', lineHeight: 1.5, margin: '0 0 18px' }}>
            Estás fuera de tu zona de cobertura habitual (&gt;100 km). ¿Estás usando una VPN o de viaje? Para conectarte con la clínica correcta, necesitamos tu ubicación precisa.
          </p>
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              onClick={() => requestEmergency(true)}
              className="vp-btn vp-btn-secondary"
              style={{ flex: 1, justifyContent: 'center', fontSize: 13, padding: '8px 12px' }}
            >
              Reintentar GPS
            </button>
            <button
              onClick={handleBypassVpn}
              className="vp-btn vp-btn-primary"
              style={{ flex: 1, justifyContent: 'center', fontSize: 13, padding: '8px 12px' }}
            >
              Ignorar y Buscar
            </button>
          </div>
        </div>
      )}

      {/* Telemedicina Fallback View */}
      {fallback && !loading && (
        <div style={{ textAlign: 'center', padding: '16px 8px' }}>
          <Globe size={48} color="var(--vp-coral)" style={{ margin: '0 auto 16px', display: 'block', animation: 'pulse-glow 2s infinite' }} />
          <h4 style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', fontWeight: 700, margin: '0 0 8px' }}>
            Sin veterinarios locales
          </h4>
          <p style={{ font: 'var(--vp-text-sm)', color: 'var(--vp-muted)', lineHeight: 1.5, margin: '0 0 24px' }}>
            No encontramos clínicas con veterinarios de guardia disponibles en tu zona en este momento. Puedes iniciar una videollamada con un veterinario de guardia global de la plataforma, o agendar una cita estándar.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <button
              onClick={handleGlobalSearch}
              className="vp-btn vp-btn-primary"
              style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
            >
              <Globe size={16} />
              <span>Videollamada Global</span>
            </button>
            <button
              onClick={() => {
                update({ appointmentType: 'programada', modality: null, step: 2 })
              }}
              className="vp-btn vp-btn-secondary"
              style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
            >
              <span>Programar cita habitual</span>
            </button>
          </div>
        </div>
      )}

      {/* Clinics found list */}
      {sortedVetsList.length > 0 && !loading && !vpnWarning && !fallback && (
        <div>
          <h3 style={{ font: 'var(--vp-text-h3)', color: 'var(--vp-ink)', margin: '0 0 12px' }}>
            Veterinarios Disponibles
          </h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: '55vh', overflowY: 'auto', paddingRight: 4 }}>
            {sortedVetsList.map((vet) => {
              const distanceKm = (vet.distance / 1000).toFixed(1)
              return (
                <div key={vet.vet_id} style={{
                  border: '1px solid var(--vp-border)',
                  borderRadius: 'var(--vp-r-md)',
                  padding: 16,
                  background: 'var(--vp-white)',
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <h4 style={{ margin: '0 0 4px', font: 'var(--vp-text-body)', fontWeight: 700, color: 'var(--vp-ink)' }}>
                        {vet.vet_name}
                      </h4>
                      {vet.distance > 0 ? (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          background: 'var(--vp-surface)', color: 'var(--vp-muted)',
                          padding: '3px 8px', borderRadius: 'var(--vp-r-xs)',
                          fontSize: 10.5, fontWeight: 600,
                        }}>
                          <MapPin size={11} />
                          A {distanceKm} km
                        </span>
                      ) : (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)',
                          padding: '3px 8px', borderRadius: 'var(--vp-r-xs)',
                          fontSize: 10.5, fontWeight: 600,
                        }}>
                          <Globe size={11} />
                          Telemedicina Global
                        </span>
                      )}
                    </div>
                    <button
                      onClick={() => handleBookEmergency(vet.vet_id, vet.vet_name)}
                      className="vp-btn vp-btn-primary"
                      style={{
                        fontSize: 12, padding: '6px 12px', borderRadius: 'var(--vp-r-sm)',
                        gap: 6,
                      }}
                    >
                      <Calendar size={12} />
                      <span>Solicitar</span>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}

      <div style={{ borderTop: '1px dashed var(--vp-border)', paddingTop: 20, marginTop: 10 }}>
        <Link
          href="/directorio"
          onClick={() => {
            sessionStorage.setItem('vetplatform_saved_appointment_flow', JSON.stringify({
              selectedPetId: state.selectedPetId,
              appointmentType: state.appointmentType,
              modality: state.modality,
              step: state.step
            }))
            onClose()
          }}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
            padding: 16, background: 'var(--vp-surface)', border: '1px solid var(--vp-border)',
            borderRadius: 16, color: 'var(--vp-ink)', textDecoration: 'none',
            fontSize: 15, fontWeight: 600, transition: 'all 0.2s',
          }}
          onMouseEnter={e => {
            e.currentTarget.style.borderColor = 'var(--vp-brand)'
            e.currentTarget.style.background = 'var(--vp-brand-soft)'
          }}
          onMouseLeave={e => {
            e.currentTarget.style.borderColor = 'var(--vp-border)'
            e.currentTarget.style.background = 'var(--vp-surface)'
          }}
        >
          <Search size={20} color="var(--vp-brand)" />
          Encontrar veterinarios
        </Link>
      </div>

      <style>{`
        .spinner-icon {
          animation: spin 1s linear infinite;
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes pulse-glow {
          0%, 100% { transform: scale(1); filter: drop-shadow(0 0 0 rgba(238, 114, 109, 0.4)); }
          50% { transform: scale(1.05); filter: drop-shadow(0 0 10px rgba(238, 114, 109, 0.2)); }
        }
        .emergency-pulse-glow {
          animation: pulse-glow 2s infinite;
        }
      `}</style>
    </div>
  )
}
