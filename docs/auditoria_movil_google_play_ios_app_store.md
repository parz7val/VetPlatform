# Auditoria Tecnica y Plan de Adecuacion para Google Play Store y Apple App Store

Documento tecnico de evaluacion, brechas de codigo, directrices de aprobacion y plan de adecuacion integral para la publicacion de Petfhans Platform en Google Play Store (Android) y Apple App Store (iOS).

Fecha de auditoria: 20 de septiembre de 2026  
Estado del sistema: Conforme en pruebas unitarias (153 archivos de test, 1.053 pruebas aprobadas)  
Base de empaquetado: Capacitor 8.4.1 / Next.js 16.2.6  
Referencia de configuracion: capacitor.config.ts, next.config.ts, AndroidManifest.xml, Info.plist  

---

## 1. Resumen Ejecutivo y Arquitectura Actual

Petfhans Platform opera como una aplicacion Next.js con renderizado en servidor (SSR), Server Actions, autenticacion mediante cookies HttpOnly a traves de Supabase SSR (`@supabase/ssr`) y pasarela de pago Stripe. 

El despliegue movil esta estructurado como un contenedor hibrido mediante **Capacitor 8**, configurado en `capacitor.config.ts` apuntando mediante WebView a la URL de produccion:

```typescript
const config: CapacitorConfig = {
  appId: 'com.petfhans.app',
  appName: 'Petfhans',
  webDir: 'out',
  server: {
    url: 'https://petfhans.com',
    cleartext: true,
    allowNavigation: ['petfhans.com', '*.petfhans.com']
  }
};
```

Esta arquitectura de "Remote WebView Shell" presenta ventajas de despliegue continuo (las actualizaciones web se reflejan instantaneamente en el movil), pero introduce vulnerabilidades criticas de rechazo en las tiendas oficiales de aplicaciones:

1. **Apple App Store Review Guideline 4.2 (Minimum Functionality):** Rechazo por empaquetar una web sin caracteristicas nativas tangibles o con comportamiento defectuoso fuera de linea.
2. **Apple Guideline 5.1.1(v) y Google Play Data Safety:** Ausencia de eliminacion de cuenta de autoservicio.
3. **Crashes por strings de permisos ausentes en iOS (`Info.plist`):** Camara, microfono y galeria no declarados.
4. **Bloqueos de hardware en Android (`MainActivity.java`):** WebRTC en iframes bloqueado por falta de delegacion en `WebChromeClient`.
5. **Navegacion rota en pasarelas de pago y autenticacion 3D Secure:** Bloqueo de dominios bancarios externos en `allowNavigation`.

```mermaid
flowchart TD
    subgraph "Contenedor Nativo (Capacitor 8)"
        A["App Nativa (iOS / Android)"] --> B["WebView Bridge"]
    end
    subgraph "Petfhans Cloud (Next.js 16)"
        B --> C["https://petfhans.com"]
        C --> D["Server Actions / BFF Services"]
        C --> E["Supabase Auth / DB"]
        C --> F["Stripe Checkout"]
        C --> G["Jitsi / LiveKit (meet.petfhans.com)"]
    end
    subgraph "Puntos de Falla Detectados"
        H["Falta Info.plist Strings"] -.-> B
        I["3D Secure bloqueado por allowNavigation"] -.-> F
        J["Permissions-Policy bloquea iframe camara/mic"] -.-> G
        K["Ausencia boton Eliminar Cuenta"] -.-> D
    end
```

---

## 2. Matriz de Brechas y Hallazgos por Nivel de Severidad

| Identificador | Categoria | Descripcion del Hallazgo | Nivel de Severidad | Normativa Afectada |
| :--- | :--- | :--- | :--- | :--- |
| **SEC-01** | Politicas | Ausencia de eliminacion de cuenta por autoservicio en perfiles de usuario | Bloqueante | Apple Guideline 5.1.1(v) / Google Play Data Policy |
| **PRM-01** | Permisos iOS | Faltan cadenas de justificacion de camara, microfono y fotos en Info.plist | Bloqueante | Apple ITMS-90683 / Crash en runtime |
| **PRM-02** | Permisos Android | Faltan permisos CAMERA y RECORD_AUDIO en AndroidManifest.xml | Bloqueante | Google Play Core Policy |
| **PRM-03** | Politicas Android | Declaracion de ACCESS_BACKGROUND_LOCATION sin flujo de divulgacion | Alto | Google Play Background Location Policy |
| **NAV-01** | Pagos / Red | allowNavigation restringido a petfhans.com bloquea redirecciones 3DS bancarias | Bloqueante | Funcionalidad de Pago Stripe |
| **SEC-02** | Seguridad Web | Permissions-Policy: camera=(self) en next.config.ts bloquea iframes de telemedicina | Bloqueante | Telemedicina Jitsi (meet.petfhans.com) |
| **MED-01** | Hardware Android | MainActivity.java no sobrecarga onPermissionRequest de WebChromeClient | Alto | WebRTC / Telemedicina en Android |
| **UX-01** | Experiencia Movil | window.print() y `<a download>` no operativos en WebViews moviles | Alto | Descarga de Facturas, Recetas e Informes |
| **UX-02** | Navegacion Android | Ausencia de listener de boton fisico atras; cierra la app inmediatamente | Alto | Google Play Quality Guidelines |
| **APP-01** | Integridad UI | Opciones de menu con etiqueta "Proximamente" en OwnerTopHeader.tsx | Alto | Apple Guideline 2.1 (App Completeness) |
| **RES-01** | Resiliencia Red | Ausencia de pantalla de desconexion offline (error ERR_INTERNET_DISCONNECTED) | Alto | Apple Guideline 4.2 / Google Minimum Quality |
| **LEG-01** | Legal | Rutas /politica-privacidad y /terminos inexistentes en el servidor | Bloqueante | Apple Guideline 5.1.1 / Google Play Requirements |
| **LEG-02** | Cumplimiento Medico | Ausencia de disclaimer clinico explico en UI de Asistente IA | Medio | Apple Guideline 1.4.1 (Medical/AI Advice) |
| **BLD-01** | DevOps / CI | Workflow solo compila APK Debug; falta firma Release AAB e IPA | Bloqueante | Requisitos de entrega de tiendas |

---

## 3. Analisis Tecnico Detallado de Hallazgos

### 3.1. Eliminacion de Cuenta de Autoservicio (SEC-01)
* **Estado en codigo:** La eliminacion de usuarios solo esta implementada para administradores en `src/app/admin/users/actions.ts` (`deleteUserAccount`).
* **Brecha:** No existe interfaz ni Server Action para que un tutor (`/owner/settings`) o un veterinario (`/vet/(protected)/settings`) ejecute el borrado de su cuenta de manera autonoma.
* **Requisito normativo:** Apple exige que el boton sea accesible directamente en la configuracion de la cuenta y elimine los datos asociados o inicie el proceso formal de baja.
* **Matiz clinico veterinario:** Segun la legislacion sanitaria aplicable (ej. Ley 41/2002 sobre autonomia del paciente e historias clinicas), los historiales medicos veterinarios deben conservarse bloqueados durante al menos 5 anos. La solucion tecnica debe anonimizar o disociar los datos de identidad del tutor/veterinario en `profiles` y `auth.users`, manteniendo los registros de `medical_records` anonimizados para cumplir con ambas leyes sin incurrir en negligencia documental.

### 3.2. Cadenas de Permisos en iOS Info.plist (PRM-01)
* **Estado en codigo:** `ios/App/App/Info.plist` cuenta unicamente con `NSLocationAlwaysAndWhenInUseUsageDescription` y `NSLocationWhenInUseUsageDescription`.
* **Brecha:** Los modulos `src/components/video/JitsiRoom.tsx`, `src/hooks/useWebRTCCall.ts`, `src/components/owner/voice/OwnerVoiceAssistant.tsx` y los selectores de fotos (`<input type="file" accept="image/*">`) invocan APIs de medios.
* **Accion correctiva:** Insertar en `ios/App/App/Info.plist`:
  ```xml
  <key>NSCameraUsageDescription</key>
  <string>Petfhans necesita acceso a la camara para realizar videoconsultas veterinarias y fotografiar a tu mascota para su historial clinico.</string>
  <key>NSMicrophoneUsageDescription</key>
  <string>Petfhans necesita acceso al microfono para la comunicacion por voz en telemedicina y consultas con el asistente veterinario.</string>
  <key>NSPhotoLibraryUsageDescription</key>
  <string>Petfhans necesita acceder a tu galeria para adjuntar recetas, certificados y fotografias de mascotas.</string>
  <key>NSPhotoLibraryAddUsageDescription</key>
  <string>Petfhans necesita guardar imagenes de recetas y capturas clinicas en tu galeria.</string>
  ```

### 3.3. Permisos de Hardware y Localizacion en Android (PRM-02 y PRM-03)
* **Estado en codigo:** `android/app/src/main/AndroidManifest.xml` solo define permisos de internet y ubicacion.
* **Brecha:** Faltan permisos esenciales de hardware:
  ```xml
  <uses-permission android:name="android.permission.CAMERA" />
  <uses-permission android:name="android.permission.RECORD_AUDIO" />
  <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
  <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
  ```
* **Riesgo critico con ACCESS_BACKGROUND_LOCATION:**
  Google Play rechaza de forma sistematica apps que declaran `ACCESS_BACKGROUND_LOCATION` a menos que se demuestre que el servicio central depende de ello mientras la app esta cerrada. Dado que el seguimiento de ruta de visita a domicilio solo se activa cuando el veterinario inicia el desplazamiento, debe retirarse `ACCESS_BACKGROUND_LOCATION` y utilizar unicamente `ACCESS_FINE_LOCATION` junto con un servicio en primer plano (`FOREGROUND_SERVICE_LOCATION`) asociado a una notificacion persistente en la barra de estado.

### 3.4. Restriccion de Dominios de Navegacion en Pagos Stripe (NAV-01)
* **Estado en codigo:** `capacitor.config.ts` declara:
  `allowNavigation: ['petfhans.com', '*.petfhans.com']`
* **Fallo en ejecucion:** Al pagar con tarjeta de credito/debito que requiera autenticacion 3D Secure (SCA), Stripe redirige al usuario al servidor del banco emisor (ej. `*.stripe.com`, `*.redsys.es`, `*.bbva.com`, `*.santander.com`). Al no estar en `allowNavigation`, Capacitor bloquea la carga o intenta abrirla en navegadores externos desvinculados de la sesion del WebView, provocando pagos fallidos o transacciones colgadas.
* **Solucion:** Permitir patrones comodin para pasarelas o delegar la pasarela de pago a `@capacitor/browser` o implementar el SDK nativo de Stripe (`@capacitor-community/stripe`).

### 3.5. Cabecera Permissions-Policy en Next.js (SEC-02)
* **Estado en codigo:** En `next.config.ts`:
  ```typescript
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(self)" }
  ```
* **Fallo en ejecucion:** `(self)` autoriza unicamente el origen `https://petfhans.com`. Dado que las salas de telemedicina Jitsi operan en subdominios como `https://meet.petfhans.com` o servidores externos de 8x8 (`https://8x8.vc`), el navegador aplica la directriz de seguridad perimetral y rechaza de forma silenciosa el encendido de camara y microfono dentro del `<iframe>`.
* **Solucion:** Actualizar el encabezado a:
  ```typescript
  { key: "Permissions-Policy", value: "camera=(self \"https://meet.petfhans.com\" \"https://*.8x8.vc\"), microphone=(self \"https://meet.petfhans.com\" \"https://*.8x8.vc\"), geolocation=(self)" }
  ```

### 3.6. Delegacion de Permisos en Android MainActivity (MED-01)
* **Estado en codigo:** `android/app/src/main/java/com/petfhans/app/MainActivity.java` extiende `BridgeActivity` sin logica adicional.
* **Fallo en ejecucion:** Cuando un `<iframe>` dentro de un WebView de Android intenta acceder a `getUserMedia`, Android no muestra el dialogo nativo salvo que se sobrecargue el metodo `onPermissionRequest` de `WebChromeClient`.
* **Solucion:** Implementar en `MainActivity.java`:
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

### 3.7. Generacion y Descarga de Documentos PDF (UX-01)
* **Estado en codigo:** En `ExportUtils.ts`, `ClinicalReportView.tsx` y `PrescriptionShareClient.tsx` se utiliza `window.print()` y `<a download="nombre.pdf">`.
* **Fallo en ejecucion:** En iOS WKWebView, el atributo `download` de HTML5 es descartado por el motor WebKit; el archivo no se almacena en la app "Archivos" de iOS ni se visualiza. En Android WebView, `window.print()` no activa el Administrador de Impresion del sistema.
* **Solucion:** Disenar una utilidad puente (`src/lib/mobile/file-downloader.ts`) que compruebe si la aplicacion corre bajo Capacitor (`Capacitor.isNativePlatform()`):
  * Si es web: Ejecutar la descarga HTML5 / `window.print()` habitual.
  * Si es nativo: Guardar el buffer en almacenamiento local con `@capacitor/filesystem` y desplegar la hoja de compartir del sistema operativo con `@capacitor/share`.

### 3.8. Manejo del Boton Fisico Atras en Android (UX-02)
* **Estado en codigo:** No existe suscripcion a eventos de hardware de Capacitor.
* **Fallo en ejecucion:** Al presionar el gesto o boton atras de Android en cualquier seccion interna (ej. consulta, historial, tienda), la app se cierra instantaneamente.
* **Solucion:** Registrar listener en la inicializacion de la aplicacion movil:
  ```typescript
  import { App } from '@capacitor/app';

  App.addListener('backButton', ({ canGoBack }) => {
    const pathname = window.location.pathname;
    const isRoot = pathname === '/owner/dashboard' || pathname === '/vet/dashboard' || pathname === '/';
    if (!isRoot && canGoBack) {
      window.history.back();
    } else if (isRoot) {
      App.exitApp();
    }
  });
  ```

### 3.9. Marcadores de Posicion "Proximamente" en UI (APP-01)
* **Estado en codigo:** En `src/components/owner/OwnerTopHeader.tsx` (lineas 31, 40 y 348), los elementos *"Consentimientos informados"* y *"Compartir historia clinica"* presentan `disabled: true` y una etiqueta visual "Proximamente".
* **Riesgo:** Apple Guideline 2.1 establece que las versiones enviadas a revision deben estar completas; componentes marcados como "proximamente" constituyen causal directa de rechazo por software incompleto.
* **Solucion:** Ocultar condicionalmente los elementos del menu en compilaciones de produccion hasta que los modulos esten plenamente disponibles.

### 3.10. URLs Legales Publicas (LEG-01)
* **Estado en codigo:** Enlaces como `https://petfhans.com/politica-privacidad` se referencian en informes clinicos, pero la carpeta `src/app/politica-privacidad/` no existe en el arbol del proyecto.
* **Solucion:** Crear `src/app/politica-privacidad/page.tsx` y `src/app/terminos/page.tsx` con acceso publico universal (sin requerir sesion activa).

---

## 4. Analisis de Despliegue, Firma y Burocracia de Tiendas

### 4.1. Requisitos para Google Play Console
1. **Compilacion AAB (Android App Bundle):**
   * El archivo `.apk` generado por `./gradlew assembleDebug` no es valido para publicacion.
   * Se debe compilar `./gradlew bundleRelease` y firmar con una clave RSA/EC de 2048+ bits almacenada en `keystore.jks`.
2. **Requisito de 20 Testers durante 14 Dias:**
   * Cuentas de desarrollador personales creadas despues de noviembre de 2023 deben cumplir obligatoriamente una fase de prueba cerrada (*Closed Testing*) con un minimo de 20 evaluadores que permanezcan suscritos durante 14 dias consecutivos antes de habilitar la solicitud de produccion.
   * *Alternativa:* Publicar bajo cuenta de desarrollador corporativa/organizacion (requiere verificacion de registro mercantil).
3. **Formulario de Seguridad de los Datos (Data Safety):**
   * Declaracion obligatoria de tipos de datos: Ubicacion exacta/aproximada, Datos personales (Nombre, Email, Telefono, Direccion), Informacion financiera (Pagos Stripe), Fotos/Videos, Audio, Identificadores de dispositivo.
   * Declarar el cifrado de datos en transito (HTTPS/TLS) y la presencia del mecanismo de eliminacion de cuenta.

### 4.2. Requisitos para Apple App Store Connect
1. **Apple Developer Program & D-U-N-S:**
   * Suscripcion anual de $99 USD. Si la cuenta es de empresa, requiere numero D-U-N-S tramitado ante Dun & Bradstreet.
2. **Entorno de Compilacion macOS:**
   * Generacion de `.ipa` firmado mediante Xcode con certificado de distribucion y perfil de aprovisionamiento de App Store.
   * Integracion en GitHub Actions mediante runners `macos-latest`.
3. **App Privacy Details (Nutrition Labels):**
   * Completar el cuestionario de recoleccion y vinculacion de datos a la identidad del usuario.
4. **Credenciales de Evaluacion (Review Accounts):**
   * Proveer a los evaluadores de Apple en Cupertino:
     * 1 cuenta con rol `pet_owner` con mascotas y citas activas creadas.
     * 1 cuenta con rol `veterinarian` con agenda, disponibilidad y servicios configurados.
   * Confirmar que el servidor `https://petfhans.com` acepte conexiones entrantes desde redes IPv6 sin ser bloqueadas por el firewall o `src/proxy.ts`.

---

## 5. Plan de Adecuacion Tecnico Paso a Paso

```mermaid
flowchart LR
    subgraph "Fase 1: Codigo y Seguridad"
        P1["Permisos iOS y Android"] --> P2["Eliminacion de Cuenta"]
        P2 --> P3["Fix Permissions-Policy"]
        P3 --> P4["Rutas Legales Publicas"]
    end
    subgraph "Fase 2: Adaptacion Movil"
        P4 --> P5["Descarga PDF Nativa"]
        P5 --> P6["WebChromeClient Android"]
        P6 --> P7["Hardware Back Button"]
        P7 --> P8["Limpieza de UI Proximamente"]
    end
    subgraph "Fase 3: CI/CD y Tiendas"
        P8 --> P9["Pipeline Release AAB / IPA"]
        P9 --> P10["Configuracion Data Safety"]
        P10 --> P11["Periodo de Testing y Envio"]
    end
```

### Fase 1: Correcciones de Codigo y Cumplimiento Normativo Inmediato
- [ ] Incorporar descripciones de uso en `ios/App/App/Info.plist`.
- [ ] Incorporar permisos de hardware en `android/app/src/main/AndroidManifest.xml` y remover `ACCESS_BACKGROUND_LOCATION`.
- [ ] Desarrollar endpoint/Server Action y vista de eliminacion de cuenta en `src/app/owner/settings/` y `src/app/vet/(protected)/settings/`.
- [ ] Crear las paginas `src/app/politica-privacidad/page.tsx` y `src/app/terminos/page.tsx`.
- [ ] Actualizar cabecera `Permissions-Policy` en `next.config.ts` para autorizar subdominios de videollamada.

### Fase 2: Robustez del Contenedor WebView y Experiencia Nativa
- [ ] Sobrecargar `onPermissionRequest` en `android/app/src/main/java/com/petfhans/app/MainActivity.java`.
- [ ] Reemplazar llamadas directas de descarga e impresion por la utilidad movil con `@capacitor/filesystem` y `@capacitor/share`.
- [ ] Implementar el control del boton fisico atras mediante `@capacitor/app`.
- [ ] Ocultar opciones de menu "Proximamente" en `src/components/owner/OwnerTopHeader.tsx`.
- [ ] Configurar pantalla de contingencia offline con `@capacitor/network`.

### Fase 3: Pipeline de Entrega y Publicacion
- [ ] Actualizar `.github/workflows/build-mobile.yml` para compilar paquetes Release (`.aab` firmado en Android y `.ipa` en macOS).
- [ ] Generar iconografia oficial y pantallas de inicio (*Splash screens*) en todas las densidades de pantalla.
- [ ] Configurar las fichas tecnicas, formularios de privacidad y cuentas demo en Google Play Console y App Store Connect.
