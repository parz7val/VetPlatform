/**
 * Configuración de candidatos ICE para la conexión WebRTC P2P.
 * Prioriza la infraestructura STUN/TURN propia en puerto 443 definida por variables de entorno.
 */
export const getRTCConfiguration = (): RTCConfiguration => {
  const iceServers: RTCIceServer[] = []

  // Servidor STUN (Soberano/Propio o de fallback)
  const stunUrl = process.env.NEXT_PUBLIC_STUN_SERVER_URL
  if (stunUrl) {
    iceServers.push({ urls: stunUrl })
  } else {
    // Fallback básico si no hay STUN propio configurado
    iceServers.push(
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' }
    )
  }

  // Servidor TURN (Soberano/Propio con autenticación temporal)
  const turnUrl = process.env.NEXT_PUBLIC_TURN_SERVER_URL
  const turnUser = process.env.NEXT_PUBLIC_TURN_USERNAME
  const turnPass = process.env.NEXT_PUBLIC_TURN_PASSWORD

  if (turnUrl && turnUser && turnPass) {
    iceServers.push({
      urls: turnUrl,
      username: turnUser,
      credential: turnPass,
    })
  }

  return {
    iceServers,
    iceCandidatePoolSize: 0,
  }
}
