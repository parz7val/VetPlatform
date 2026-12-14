import {
  VideoIframeCommand,
  VideoIframeCommandType,
  VideoIframeEvent,
  VideoIframeEventType,
  VETPLATFORM_BRIDGE_PREFIX,
} from '@/types/video-iframe-bridge'

/**
 * Helper para enviar comandos desde la ventana padre hacia el iframe del motor de video
 */
export function sendCommandToIframe(
  iframeWindow: Window | null | undefined,
  type: VideoIframeCommandType,
  payload?: any,
  targetOrigin: string = '*'
): boolean {
  if (!iframeWindow) return false
  const command: VideoIframeCommand = {
    type,
    payload,
    timestamp: Date.now(),
  }
  try {
    iframeWindow.postMessage(command, targetOrigin)
    return true
  } catch (err) {
    console.error('[postMessageBridge] Error sending command to iframe:', err)
    return false
  }
}

/**
 * Helper para enviar eventos desde el iframe hacia la ventana padre
 */
export function sendEventToParent(
  type: VideoIframeEventType,
  payload?: any,
  targetOrigin: string = '*'
): boolean {
  if (typeof window === 'undefined' || !window.parent || window.parent === window) return false
  const event: VideoIframeEvent = {
    type,
    payload,
    timestamp: Date.now(),
  }
  try {
    window.parent.postMessage(event, targetOrigin)
    return true
  } catch (err) {
    console.error('[postMessageBridge] Error sending event to parent:', err)
    return false
  }
}

/**
 * Validador para determinar si un mensaje proviene del protocolo VetPlatform Video Bridge
 */
export function isVetPlatformBridgeMessage(data: any): boolean {
  return typeof data === 'object' && data !== null && typeof data.type === 'string' && data.type.startsWith(VETPLATFORM_BRIDGE_PREFIX)
}
