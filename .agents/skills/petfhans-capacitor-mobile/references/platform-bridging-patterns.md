# Platform Bridging Patterns for Capacitor & Next.js

Reference implementation patterns for bridging web and native capabilities in Petfhans Platform without breaking desktop web browsers.

---

## 1. Universal Platform Detection

Always detect native platforms before executing device-specific plugins:

```typescript
import { Capacitor } from '@capacitor/core'

export const isNative = (): boolean => Capacitor.isNativePlatform()
export const isIOS = (): boolean => Capacitor.getPlatform() === 'ios'
export const isAndroid = (): boolean => Capacitor.getPlatform() === 'android'
```

---

## 2. PDF Export & Native Share Sheet

Replaces raw `window.print()` and `<a download>` on mobile devices:

```typescript
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export interface ExportPdfOptions {
  base64Data: string
  fileName: string
  mimeType?: string
  dialogTitle?: string
}

export async function exportOrSharePdf({
  base64Data,
  fileName,
  mimeType = 'application/pdf',
  dialogTitle = 'Compartir Documento Clínico',
}: ExportPdfOptions): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    // 1. Write the base64 content to the native temporary cache directory
    const savedFile = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    })

    // 2. Open the native OS Share Sheet (AirPrint, WhatsApp, Save to Files)
    await Share.share({
      title: fileName,
      url: savedFile.uri,
      dialogTitle,
    })
  } else {
    // Desktop Web browser fallback
    const link = document.createElement('a')
    link.href = `data:${mimeType};base64,${base64Data}`
    link.download = fileName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }
}
```

---

## 3. Android Hardware Back Button Hook (3-Tier Stack)

Ensures that pressing the physical back button on Android navigates the app naturally rather than immediately terminating the process:

```typescript
'use client'

import { useEffect } from 'react'
import { Capacitor } from '@capacitor/core'
import { App } from '@capacitor/app'
import { useRouter, usePathname } from 'next/navigation'

interface UseBackButtonOptions {
  hasOpenModal?: boolean
  onCloseModal?: () => void
}

export function useAndroidBackButton(options: UseBackButtonOptions = {}): void {
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
      return
    }

    const listener = App.addListener('backButton', ({ canGoBack }) => {
      // Tier 1: Modal or Drawer open -> close modal
      if (options.hasOpenModal && options.onCloseModal) {
        options.onCloseModal()
        return
      }

      const isRoot =
        pathname === '/owner/dashboard' ||
        pathname === '/vet/dashboard' ||
        pathname === '/'

      // Tier 2: Sub-route -> navigate back in history
      if (!isRoot) {
        if (canGoBack) {
          window.history.back()
        } else {
          router.push(pathname.startsWith('/vet') ? '/vet/dashboard' : '/owner/dashboard')
        }
        return
      }

      // Tier 3: Already at root dashboard -> exit application
      App.exitApp()
    })

    return () => {
      listener.then((handler) => handler.remove()).catch(() => {})
    }
  }, [pathname, options.hasOpenModal, options.onCloseModal, router])
}
```

---

## 4. Safe External Link & Protocol Handling

Prevents `ERR_UNKNOWN_URL_SCHEME` inside WebViews when clicking telephone numbers, email addresses, or WhatsApp links:

```typescript
import { Capacitor } from '@capacitor/core'
import { Browser } from '@capacitor/browser'

export async function openSafeExternalUrl(url: string): Promise<void> {
  // Handle telephone schemes
  if (url.startsWith('tel:')) {
    window.location.href = url
    return
  }

  // Handle email schemes
  if (url.startsWith('mailto:')) {
    window.location.href = url
    return
  }

  // Handle external websites or payment gateways
  if (Capacitor.isNativePlatform()) {
    await Browser.open({ url, presentationStyle: 'popover' })
  } else {
    window.open(url, '_blank', 'noopener,noreferrer')
  }
}
```

---

## 5. Offline Connection State Detector

Detects loss of network connection in real time and renders a branded fallback instead of browser error pages:

```typescript
'use client'

import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { Network } from '@capacitor/network'

export function useNetworkStatus(): { isOnline: boolean } {
  const [isOnline, setIsOnline] = useState<boolean>(true)

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      const handleOnline = () => setIsOnline(true)
      const handleOffline = () => setIsOnline(false)
      window.addEventListener('online', handleOnline)
      window.addEventListener('offline', handleOffline)
      setIsOnline(navigator.onLine)
      return () => {
        window.removeEventListener('online', handleOnline)
        window.removeEventListener('offline', handleOffline)
      }
    }

    Network.getStatus().then((status) => setIsOnline(status.connected))

    const handler = Network.addListener('networkStatusChange', (status) => {
      setIsOnline(status.connected)
    })

    return () => {
      handler.then((h) => h.remove()).catch(() => {})
    }
  }, [])

  return { isOnline }
}
```
