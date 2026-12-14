---
name: petfhans-capacitor-mobile
description: >-
  Governs mobile store compliance (Google Play & Apple App Store) and Capacitor hybrid
  architecture for Petfhans Platform. Enforces platform bridging via Capacitor.isNativePlatform(),
  native PDF sharing, Android hardware back button handling, LiveKit WebRTC permissions,
  anti-rejection policy checks (account deletion with 5-yr clinical retention, zero
  "Proximamente" placeholders), safe areas, and offline resilience. Use when touching android/,
  ios/, capacitor.config.ts, mobile components, or native device APIs.
license: MIT
---

# Petfhans Capacitor & Mobile Store Governance

This skill establishes the engineering standards and best practices for developing, maintaining, and reviewing features across Petfhans Platform to ensure 100% compliance with **Google Play Store** and **Apple App Store** requirements under the **Capacitor 8** hybrid architecture.

---

## 1. Core Architecture: Single Codebase & Platform Bridging

Petfhans Platform operates on a unified codebase (`Next.js 16 + Capacitor 8`). The same repository powers `https://petfhans.com` and the mobile applications for iOS and Android.

### Inviolable Invariant: Non-Breaking Platform Bridging
Code targeting mobile capabilities MUST never break desktop web browsers, and desktop web adaptations MUST never break mobile WebViews.

Always use `@capacitor/core` to branch platform-specific logic:

```typescript
import { Capacitor } from '@capacitor/core'

export function isMobileNative(): boolean {
  return Capacitor.isNativePlatform()
}

export function getMobilePlatform(): 'ios' | 'android' | 'web' {
  return Capacitor.getPlatform() as 'ios' | 'android' | 'web'
}
```

---

## 2. Hardware, Permissions & Native Manifests

### 2.1. iOS Purpose Strings (`ios/App/App/Info.plist`)
Every native capability invoked directly or indirectly through WebKit/WebRTC must have an explicit, end-user facing Spanish explanation in `Info.plist`. Missing keys cause immediate validation failure (`ITMS-90683`) or fatal device termination (`SIGABRT`):

```xml
<!-- Camera: Video consultations (LiveKit) and clinical photos -->
<key>NSCameraUsageDescription</key>
<string>Petfhans necesita acceso a la cámara para realizar videoconsultas veterinarias y fotografiar a tu mascota para su historial clínico.</string>

<!-- Microphone: Telemedicine voice, voice notes, voice AI assistant -->
<key>NSMicrophoneUsageDescription</key>
<string>Petfhans necesita acceso al micrófono para la comunicación por voz en videoconsultas y el asistente veterinario.</string>

<!-- Photo Library: Uploading prescriptions, vaccine cards, pet photos -->
<key>NSPhotoLibraryUsageDescription</key>
<string>Petfhans necesita acceder a tu galería para adjuntar recetas, certificados y fotografías de mascotas.</string>
<key>NSPhotoLibraryAddUsageDescription</key>
<string>Petfhans necesita guardar imágenes de recetas y capturas clínicas en tu galería.</string>

<!-- Location: In-use only for finding nearby clinics and tracking home visits -->
<key>NSLocationWhenInUseUsageDescription</key>
<string>Petfhans necesita acceder a tu ubicación cuando la app está abierta para mostrar veterinarios cercanos.</string>
```

### 2.2. Android Hardware Declarations (`android/app/src/main/AndroidManifest.xml`)
Every hardware API accessed by WebRTC or file upload inputs must be declared:

```xml
<uses-permission android:name="android.permission.INTERNET" />
<uses-permission android:name="android.permission.CAMERA" />
<uses-permission android:name="android.permission.RECORD_AUDIO" />
<uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
```

### 2.3. Google Play Background Location Ban
- **PROHIBITED:** Declaring `android.permission.ACCESS_BACKGROUND_LOCATION` unless the core app function is strictly impossible without background GPS while the app is closed.
- **MANDATORY PATTERN:** For route tracking when a veterinarian travels to a home visit, use an active `FOREGROUND_SERVICE_LOCATION` bound to a persistent status bar notification.

---

## 3. Telemedicine & Media Governance: LiveKit SFU (Jitsi Deprecated)

- **JITSI IS DEPRECATED:** Jitsi Meet components (`JitsiRoom.tsx`, `VideoRoom.tsx`) are legacy artifacts marked for decommissioning. All new audio/video features MUST use **LiveKit** (`@livekit/components-react`, `livekit-client`).

### 3.1. Android WebChromeClient Permission Delegation
In `android/app/src/main/java/com/petfhans/app/MainActivity.java`, `BridgeActivity` must delegate runtime WebRTC permissions for LiveKit:

```java
package com.petfhans.app;

import android.os.Bundle;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (this.bridge != null && this.bridge.getWebView() != null) {
            this.bridge.getWebView().setWebChromeClient(new WebChromeClient() {
                @Override
                public void onPermissionRequest(final PermissionRequest request) {
                    runOnUiThread(() -> request.grant(request.getResources()));
                }
            });
        }
    }
}
```

### 3.2. Next.js Perimeter Security (`next.config.ts`)
The `Permissions-Policy` HTTP header must explicitly allow camera and microphone access to LiveKit origins:

```typescript
// next.config.ts
{
  key: "Permissions-Policy",
  value: "camera=(self \"https://*.livekit.cloud\"), microphone=(self \"https://*.livekit.cloud\"), geolocation=(self)"
}
```

---

## 4. User Flows & WebView Resilience

### 4.1. PDF Generation, Downloads & Printing
- **PROHIBITED IN NATIVE:** Using raw `<a download="file.pdf">` or `window.print()` unconditionally. On iOS WKWebView, `<a download>` fails silently; on Android WebView, `window.print()` does not invoke PrintManager.
- **MANDATORY PATTERN:** Use the platform bridging pattern with `@capacitor/filesystem` and `@capacitor/share`:

```typescript
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

export async function exportOrSharePdf(base64Data: string, fileName: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const saved = await Filesystem.writeFile({
      path: fileName,
      data: base64Data,
      directory: Directory.Cache,
    })
    await Share.share({
      title: fileName,
      url: saved.uri,
      dialogTitle: 'Compartir o Imprimir Documento',
    })
  } else {
    // Standard desktop web download
    const link = document.createElement('a')
    link.href = `data:application/pdf;base64,${base64Data}`
    link.download = fileName
    link.click()
  }
}
```

### 4.2. Android Hardware Back Button (3-Tier Stack)
Every Capacitor shell must register a hardware back button listener via `@capacitor/app`.
Without this, pressing "Back" from any inner view terminates the application.

```typescript
import { App } from '@capacitor/app'

export function initializeBackButtonNavigation(
  hasOpenModal: () => boolean,
  closeTopModal: () => void
): void {
  App.addListener('backButton', ({ canGoBack }) => {
    // Tier 1: If a modal or drawer is open, close it
    if (hasOpenModal()) {
      closeTopModal()
      return
    }

    const path = window.location.pathname
    const isRootView = path === '/owner/dashboard' || path === '/vet/dashboard' || path === '/'

    // Tier 2: If inside an inner view, navigate back in browser history
    if (!isRootView && canGoBack) {
      window.history.back()
      return
    }

    // Tier 3: Exit app only if already at root dashboard
    if (isRootView) {
      App.exitApp()
    }
  })
}
```

### 4.3. External Schemes & Deep Links
- External protocol links (`tel:`, `mailto:`, `https://wa.me/`) must never be navigated inside the main WebView. They must be opened via `@capacitor/browser` or `window.open(url, '_system')`.
- `capacitor.config.ts` must allow Stripe 3D Secure / SCA banking domains:
  ```typescript
  server: {
    url: 'https://petfhans.com',
    cleartext: process.env.NODE_ENV === 'development',
    allowNavigation: [
      'petfhans.com',
      '*.petfhans.com',
      '*.stripe.com',
      '*.redsys.es',
      '*.livekit.cloud'
    ]
  }
  ```

### 4.4. Offline State Resilience
When connection to `https://petfhans.com` is lost, the app MUST NOT display the raw browser error screen (`ERR_INTERNET_DISCONNECTED`).
- Use `@capacitor/network` to display a styled, branded offline screen with an active retry button.

---

## 5. Store Policies & Anti-Rejection Invariants

### 5.1. Self-Service Account Deletion (Apple 5.1.1(v) & Google Play Data Safety)
- Any app offering user registration MUST provide self-service account deletion directly in user settings (`/owner/settings`, `/vet/settings`).
- **Clinical & Tax Legal Retention Exception (5-Year Lock):**
  - Spanish/European health law (Ley 8/2003, RD 109/1995) and tax laws mandate 5-year retention of clinical histories, prescriptions, and invoices.
  - GDPR Art. 17(3) explicitly exempts legal retention duties from right-to-erasure claims.
  - **Technical Architecture:** Never use hard database `DELETE` or `CASCADE`. When deletion is requested:
    1. Anonymize user PII in `profiles` (name to "Usuario Anonimizado", email hashed, phone null).
    2. Terminate all auth sessions and delete credentials in `auth.users`.
    3. Mark associated clinical records with `retention_locked_until = now() + interval '5 years'` protected by RLS.

### 5.2. Apple Guideline 2.1 (App Completeness — Zero Placeholders)
- **PROHIBITED:** Visible buttons, tabs, or navigation items with disabled states accompanied by "Próximamente" or "Coming Soon" badges.
- **REQUIRED:** Omit or conditionally hide unreleased features from navigation until they are fully functional.

### 5.3. Apple Guideline 1.4.1 & EU AI Act (Medical AI Disclaimers)
Any interface presenting AI-generated health advice (voice assistant, clinical chat) MUST render a clear, persistent disclaimer:
> *"Petfhans IA es una herramienta orientativa de apoyo y no sustituye el criterio, diagnóstico ni prescripción de un veterinario colegiado. Ante signos de urgencia, acude de inmediato a un centro veterinario."*

### 5.4. Public Legal Routes
The application MUST expose unauthenticated, publicly accessible web routes for:
- `/politica-privacidad` (Privacy Policy)
- `/terminos` (Terms of Service)

---

## 6. CSS & Mobile Viewport Hygiene

1. **Safe Area Insets:** Always respect notch and home indicator:
   ```css
   padding-top: max(16px, env(safe-area-inset-top));
   padding-bottom: max(16px, env(safe-area-inset-bottom));
   ```
2. **Text Selection & Tap Highlight:**
   ```css
   * { -webkit-tap-highlight-color: transparent; }
   body { user-select: none; -webkit-user-select: none; }
   input, textarea { user-select: auto; -webkit-user-select: auto; }
   ```
3. **Double-Tap Zoom & Overscroll:**
   ```css
   html, body {
     touch-action: manipulation;
     overscroll-behavior-y: none;
   }
   ```
