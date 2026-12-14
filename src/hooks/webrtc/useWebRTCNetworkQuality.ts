import { useState, useEffect } from 'react'
import type { WebRTCNetworkQuality } from './types'

export function useWebRTCNetworkQuality(
  peerConnectionRef: React.RefObject<RTCPeerConnection | null>,
  appointmentId: string
): WebRTCNetworkQuality {
  const [networkQuality, setNetworkQuality] = useState<WebRTCNetworkQuality>('good')

  useEffect(() => {
    if (!appointmentId || appointmentId === '__disabled__') return

    const interval = setInterval(async () => {
      const pc = peerConnectionRef.current
      if (!pc || pc.iceConnectionState !== 'connected') {
        return
      }

      try {
        const stats = await pc.getStats()
        let rtt = 0
        let foundStats = false

        stats.forEach((report) => {
          if (report.type === 'candidate-pair' && report.state === 'succeeded') {
            const rawRtt =
              (report as { currentRoundTripTime?: number; roundTripTime?: number }).currentRoundTripTime ??
              (report as { currentRoundTripTime?: number; roundTripTime?: number }).roundTripTime
            if (typeof rawRtt === 'number' && Number.isFinite(rawRtt)) {
              rtt = rawRtt * 1000 // Convertir a ms
              foundStats = true
            }
          }
        })

        if (foundStats) {
          if (rtt < 150) {
            setNetworkQuality('good')
          } else if (rtt < 300) {
            setNetworkQuality('poor')
          } else {
            setNetworkQuality('bad')
          }
        }
      } catch (err) {
        console.error('Error polling WebRTC stats:', err)
      }
    }, 2500)

    return () => clearInterval(interval)
  }, [appointmentId, peerConnectionRef])

  return networkQuality
}
