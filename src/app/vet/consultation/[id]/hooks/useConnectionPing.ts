'use client'

import { useState, useEffect } from 'react'

export function useConnectionPing(tokenData: any) {
  const [ping, setPing] = useState<number | null>(null)

  useEffect(() => {
    let mounted = true
    const updatePing = async () => {
      // Si hay un servidor de Jitsi asignado para la llamada, hacemos el ping directamente a su edge
      // para medir la latencia real de la videollamada. De lo contrario, medimos contra nuestro backend.
      let targetUrl = '/api/monitoring/health'
      if (tokenData?.provider === 'jitsi' && tokenData?.jitsiServerUrl) {
        targetUrl = tokenData.jitsiServerUrl
      }

      const start = Date.now()
      try {
        // mode: 'no-cors' permite hacer pings a servidores externos (ej: 8x8.vc) sin que el navegador
        // bloquee la solicitud por políticas CORS. Solo medimos el tiempo de respuesta (RTT).
        await fetch(targetUrl, { method: 'HEAD', mode: 'no-cors', cache: 'no-store' })
        if (mounted) setPing(Date.now() - start)
      } catch {
        if (mounted) setPing(null)
      }
    }

    updatePing()
    const interval = setInterval(updatePing, 5000)
    return () => {
      mounted = false
      clearInterval(interval)
    }
  }, [tokenData])

  return ping
}
