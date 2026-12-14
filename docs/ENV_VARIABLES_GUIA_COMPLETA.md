# Guía Completa de Variables de Entorno (.env) — Petfhans Platform

Este documento consolida y categoriza **todas las variables de entorno** requeridas para el funcionamiento al 100% de la plataforma Petfhans. Incluye tanto las variables actualmente activas en el código como aquellas documentadas en especificaciones arquitectónicas para futuras integraciones.

---

## Índice de Módulos

1. [Supabase & Autenticación](#1-supabase--autenticación)
2. [Configuración de Aplicación & Servidor](#2-configuración-de-aplicación--servidor)
3. [Correo Electrónico & Notificaciones Transaccionales (Resend)](#3-correo-electrónico--notificaciones-transaccionales-resend)
4. [Pasarela de Pagos & Facturación (Stripe)](#4-pasarela-de-pagos--facturación-stripe)
5. [Telemedicina & Videoconsultas (Jitsi / 8x8 JaaS / TURN WebRTC)](#5-telemedicina--videoconsultas-jitsi--8x8-jaas--turn-webrtc)
6. [Caché, Rate Limiting & PubSub (Redis / Upstash)](#6-caché-rate-limiting--pubsub-redis--upstash)
7. [Seguridad, Cifrado & Tareas Programadas](#7-seguridad-cifrado--tareas-programadas)
8. [Motor de IA, Embeddings & RAG (OpenAI / pgvector)](#8-motor-de-ia-embeddings--rag-openai--pgvector)
9. [Transcripción de Audio en Tiempo Real (Deepgram STT)](#9-transcripción-de-audio-en-tiempo-real-deepgram-stt)
10. [Asistente de Voz IA (LiveKit Server & Worker Agent)](#10-asistente-de-voz-ia-livekit-server--worker-agent)
11. [Scripts CLI & Herramientas de Administración](#11-scripts-cli--herramientas-de-administración)
12. [Integraciones Futuras & Telemetría (Documentadas)](#12-integraciones-futuras--telemetría-documentadas)
13. [Plantilla `.env` Completa para Copiar y Pegar](#-plantilla-env-completa-para-copiar-y-pegar)

---

## Leyenda de Estados

- 🟢 **[OBLIGATORIO]**: Indispensable para que el servidor e inicie sesión la aplicación.
- 🔵 **[RECOMENDADO]**: Requerido para módulos funcionales específicos (ej. videollamadas, pagos, emails, voz).
- 🟡 **[OPCIONAL / DEFAULT]**: Cuenta con valor de reserva (fallback) o es de tuning/desarrollo.
- 🟣 **[FUTURO / DOCUMENTADO]**: Definido en especificaciones arquitectónicas u OpenSpec para desarrollo o despliegues avanzados.

---

## 1. Supabase & Autenticación

Variables para conectar Next.js y el backend con la base de datos PostgreSQL, Auth y Storage de Supabase.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | 🟢 [OBLIGATORIO] | String (URL) | URL del proyecto Supabase (Cloud o self-hosted). Ej: `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | 🟢 [OBLIGATORIO] | String (JWT) | Clave pública (`anon`) protegida por políticas RLS en el navegador. |
| `SUPABASE_SERVICE_ROLE_KEY` | 🟢 [OBLIGATORIO] | String (JWT) | Clave de administración (`service_role`) para bypass de RLS en Server Actions y APIs. **NUNCA expuesta al cliente**. |

---

## 2. Configuración de Aplicación & Servidor

Parámetros globales de enrutamiento, dominios, puertos y entornos de desarrollo/producción.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | 🟢 [OBLIGATORIO] | String (URL) | URL pública base de la app. Usada para links en correos y redirects de pago. Ej: `https://petfhans.com` o `http://localhost:3000` |
| `NEXT_PUBLIC_BASE_DOMAIN` | 🟡 [OPCIONAL] | String | Dominio base para resolución multi-tenant / subdominios en el middleware. Defecto: `petfhans.com` |
| `AUTHORIZED_DEV_TUNNELS` | 🟡 [OPCIONAL] | String (CSL) | Dominios/orígenes de túneles de desarrollo autorizados (ngrok, cloudflare) separados por comas. |
| `PORT` | 🟡 [OPCIONAL] | Integer | Puerto de escucha interno para Next.js en contenedor Docker. Defecto: `3000` |
| `HOSTNAME` | 🟡 [OPCIONAL] | String | Interface IP de escucha de Next.js. Defecto: `0.0.0.0` |
| `GATEWAY_PORT` | 🟡 [OPCIONAL] | Integer | Puerto expuesto por Nginx Gateway en `docker-compose.yml`. Defecto: `8080` |
| `NODE_ENV` | 🟢 [OBLIGATORIO] | String | Entorno de ejecución: `development`, `production` o `test`. |

---

## 3. Correo Electrónico & Notificaciones Transaccionales (Resend)

Configuración del proveedor de envío de emails transaccionales (confirmaciones de cita, reseteo de clave, invitaciones).

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `RESEND_API_KEY` | 🔵 [RECOMENDADO] | String | Clave de API de Resend. Ej: `re_123456789...` |
| `EMAIL_FROM` | 🔵 [RECOMENDADO] | String | Dirección y nombre del remitente de los correos. Ej: `Petfhans <no-reply@petfhans.com>` |
| `SUPPORT_EMAIL` | 🟡 [OPCIONAL] | String | Correo al que se dirigen las consultas de soporte. Defecto: `soporte@petfhans.com` |

---

## 4. Pasarela de Pagos & Facturación (Stripe)

Integración con Stripe para cobros de citas médicas, planes de suscripción y webhooks de pago.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `STRIPE_SECRET_KEY` | 🔵 [RECOMENDADO] | String | Clave secreta de Stripe para cobros en servidor. Ej: `sk_live_...` o `sk_test_...` |
| `STRIPE_WEBHOOK_SECRET` | 🔵 [RECOMENDADO] | String | Secreto para verificar la firma de webhooks en `/api/webhooks/payments`. Ej: `whsec_...` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | 🔵 [RECOMENDADO] | String | Clave pública para renderizar Stripe Elements en el frontend. Ej: `pk_test_...` |
| `STRIPE_CURRENCY` | 🟡 [OPCIONAL] | String | Código de moneda en ISO 4217 para cobros de Stripe en backend. Defecto: `EUR` |
| `NEXT_PUBLIC_PLATFORM_CURRENCY` | 🟡 [OPCIONAL] | String | Código de moneda mostrado en la UI del frontend. Defecto: `EUR` |
| `NEXT_PUBLIC_ENABLE_TEST_PAYMENT_BYPASS` | 🟡 [OPCIONAL] | Boolean | Habilita botón de simulación rápida de pago en checkout (solo desarrollo/demo). Defecto: `false` |

---

### 4.3. Servidor de Videollamada Jitsi (Self-Hosted / Local)

| Variable | Tipo | Por Defecto | Descripción |
| :--- | :--- | :--- | :--- |
| `VIDEO_PROVIDER` | String | `jaas` | Selector activo de proveedor de video (`jaas` o `self_hosted`). |
| `JITSI_LOCAL_SERVER_URL` | URL | `https://meet.petfhans.com` | URL del servidor Jitsi self-hosted local (puerto :8443 / :8085). |
| `JITSI_LOCAL_APP_ID` | String | `petfhans_local` | ID de aplicación para generación de tokens JWT locales. |
| `JITSI_LOCAL_APP_SECRET` | Secret | — | Clave secreta HMAC compartida para tokens de salas locales. |
| `JITSI_WEBHOOK_SECRET` | Secret | — | Token secreto para validar webhooks entrantes de presencia Jitsi. |

## 5. Telemedicina & Videoconsultas (Jitsi / 8x8 JaaS / TURN WebRTC)

Infraestructura de videollamadas para consultas entre veterinarios y dueños de mascotas.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `JITSI_APP_ID` | 🔵 [RECOMENDADO] | String | Tenant / App ID de Jitsi o 8x8 JaaS. Ej: `vpaas-magic-cookie-xxxx` |
| `JITSI_KEY_ID` | 🔵 [RECOMENDADO] | String | Key ID de la API Key en JaaS 8x8.vc. Formato: `vpaas-magic-cookie-xxxx/keyId` |
| `JITSI_APP_SECRET` | 🔵 [RECOMENDADO] | String | Secreto HS256 o texto de clave PEM RSA para firmar tokens JWT de telemedicina. |
| `JITSI_PRIVATE_KEY_BASE64` | 🔵 [RECOMENDADO] | String (Base64) | Clave privada RSA codificada en Base64 para firma de JWTs RS256 en JaaS. |
| `JITSI_JAAS_APP_ID` | 🟡 [OPCIONAL] | String | App ID secundario de JaaS para failover automático durante picos de tráfico. |
| `JITSI_JAAS_KEY_ID` | 🟡 [OPCIONAL] | String | Key ID secundario de JaaS para el canal de failover. |
| `JITSI_JAAS_PRIVATE_KEY_BASE64` | 🟡 [OPCIONAL] | String (Base64) | Clave RSA Base64 para el canal secundario de JaaS. |
| `MAX_LOCAL_JITSI_ROOMS` | 🟡 [OPCIONAL] | Integer | Número máximo de salas simultáneas en servidor Jitsi local antes de hacer failover a JaaS. Defecto: `150` |
| `FORCE_JAAS_FALLBACK` | 🟡 [OPCIONAL] | Boolean | Forzar todo el tráfico de video hacia 8x8 JaaS omitiendo el servidor local. Defecto: `false` |
| `TURN_SECRET` | 🟡 [OPCIONAL] | String | Secreto compartido HMAC-SHA1 para generación de credenciales efímeras en servidor TURN WebRTC. |
| `TURN_SERVER_URL` | 🟡 [OPCIONAL] | String (URL) | URL del servidor TURN en backend (ej. `turn:turn.petfhans.com:3478`). |
| `NEXT_PUBLIC_STUN_SERVER_URL` | 🟡 [OPCIONAL] | String (URL) | URL pública del servidor STUN para clientes WebRTC. Defecto: `stun:stun.l.google.com:19302` |
| `NEXT_PUBLIC_TURN_SERVER_URL` | 🟡 [OPCIONAL] | String (URL) | URL pública de TURN expuesta al navegador. |
| `NEXT_PUBLIC_TURN_USERNAME` | 🟡 [OPCIONAL] | String | Usuario estático TURN (si no se usan credenciales dinámicas efímeras). |
| `NEXT_PUBLIC_TURN_PASSWORD` | 🟡 [OPCIONAL] | String | Contraseña estática TURN. |

---

## 6. Caché, Rate Limiting & PubSub (Redis / Upstash)

Servicio de Redis para limitación de tasa de peticiones, almacenamiento en caché de vacunas y comunicación PubSub.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `REDIS_URL` | 🟢 [OBLIGATORIO] | String (URL) | URL de conexión a Redis (local o Docker). Ej: `redis://127.0.0.1:6379` o `redis://petfhans-redis:6379` |
| `UPSTASH_REDIS_REST_URL` | 🟡 [OPCIONAL] | String (URL) | Endpoint REST de Upstash Redis (para entornos serverless/Vercel sin conector TCP directo). |
| `UPSTASH_REDIS_REST_TOKEN` | 🟡 [OPCIONAL] | String | Token de autenticación de Upstash Redis. |

---

## 7. Seguridad, Cifrado & Tareas Programadas

Claves para cifrado de URLs con datos sensibles, generación de OTP y protección de endpoints administrativos Cron.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `URL_ENCRYPTION_SECRET` | 🟢 [OBLIGATORIO] | String (32+ char) | Clave secreta para cifrado AES-256-GCM de parámetros sensibles en URLs (`?data=...`). Debe cambiarse en producción. |
| `OTP_SECRET` | 🟢 [OBLIGATORIO] | String (32+ char) | Secreto HMAC para generar y verificar códigos de un solo uso (OTP). |
| `CRON_SECRET` | 🔵 [RECOMENDADO] | String | Token Bearer para autenticar invocaciones de tareas programadas (p.ej. `/api/admin/cleanup-drafts`). |

---

## 8. Motor de IA, Embeddings & RAG (OpenAI / pgvector)

Configuración del pipeline de embeddings para búsqueda semántica en la base de conocimientos veterinarios.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `EMBEDDING_API_KEY` | 🔵 [RECOMENDADO] | String | Clave de API para el servicio de embeddings de OpenAI/Azure. Ej: `sk-proj-...` |
| `EMBEDDING_MODEL` | 🔵 [RECOMENDADO] | String | Nombre del modelo de embeddings. Defecto: `text-embedding-3-small` |
| `EMBEDDING_API_BASE_URL` | 🟡 [OPCIONAL] | String (URL) | URL base de la API de embeddings. Defecto: `https://api.openai.com/v1` |
| `EMBEDDING_DIMENSIONS` | 🟡 [OPCIONAL] | Integer | Dimensiones del vector. **Debe ser `1536`** para ser compatible con el tipo `vector(1536)` en PostgreSQL pgvector. |
| `API_KEY_OPENAI` | 🟡 [OPCIONAL] | String | Fallback/alias para la clave de OpenAI en módulos de voz. |

---

## 9. Transcripción de Audio en Tiempo Real (Deepgram STT)

Servicio de transcripción Speech-To-Text para consultas clínicas y el asistente de voz.

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `DEEPGRAM_API_KEY` | 🔵 [RECOMENDADO] | String | Clave de API de Deepgram para el WebSocket de transcripción en tiempo real. |
| `DEEPGRAM_BASE_URL` | 🟡 [OPCIONAL] | String (URL) | URL base del API de Deepgram. Defecto: `https://api.deepgram.com` |
| `STT_OWNER_ENABLED` | 🟣 [DOCUMENTADO] | Boolean | Flag de la especificación `2026-07-29` para habilitar transcripción en vivo en la interfaz del cliente/dueño. Defecto: `false` |

---

## 10. Asistente de Voz IA (LiveKit Server & Worker Agent)

Infraestructura completa del asistente de voz (`services/voice-agent`) desplegado mediante LiveKit, Deepgram, OpenAI, Cartesia e Inworld.

### Infraestructura LiveKit Server & Caddy

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `LIVEKIT_DOMAIN` | 🔵 [RECOMENDADO] | String | Dominio público asignado al proxy Caddy de LiveKit. Ej: `voice.example.com` |
| `LIVEKIT_NODE_IP` | 🟡 [OPCIONAL] | String (IP) | IP pública/privada del nodo de LiveKit Server. Defecto: `127.0.0.1` |
| `LIVEKIT_API_KEY` | 🔵 [RECOMENDADO] | String | Clave API de LiveKit Server para autenticación backend y worker. |
| `LIVEKIT_API_SECRET` | 🔵 [RECOMENDADO] | String (32+ char) | Secreto de LiveKit Server (mínimo 32 caracteres aleatorios). |
| `LIVEKIT_AGENT_NAME` | 🟡 [OPCIONAL] | String | Nombre registrado para el worker de voz en LiveKit. Defecto: `owner-voice-agent` |
| `LIVEKIT_URL` | 🔵 [RECOMENDADO] | String (WS) | URL WebSocket de conexión interna servidor-servidor. Ej: `ws://livekit:7880` o `wss://voice.example.com` |
| `NEXT_PUBLIC_LIVEKIT_URL` | 🔵 [RECOMENDADO] | String (WS) | URL WebSocket pública para conexión desde el navegador. Ej: `wss://voice.example.com` |
| `LIVEKIT_HTTP_PORT` | 🟡 [OPCIONAL] | Integer | Puerto HTTP de Caddy/LiveKit. Defecto: `80` |
| `LIVEKIT_HTTPS_PORT` | 🟡 [OPCIONAL] | Integer | Puerto HTTPS de Caddy/LiveKit. Defecto: `443` |
| `LIVEKIT_RTC_TCP_PORT` | 🟡 [OPCIONAL] | Integer | Puerto TCP para transporte RTC. Defecto: `7881` |
| `LIVEKIT_RTC_UDP_PORT` | 🟡 [OPCIONAL] | Integer | Puerto UDP para transporte RTC. Defecto: `7882` |

### Parámetros del Worker & Proveedores Voice Agent

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `VOICE_INTERNAL_SECRET` | 🔵 [RECOMENDADO] | String (32+ char) | Secreto compartido entre Next.js y el worker de voz para autenticar consultas RAG en `/api/internal/voice/rag`. |
| `VOICE_ASSISTANT_ENABLED` | 🔵 [RECOMENDADO] | Boolean | Switch global para mostrar o ocultar el asistente de voz en el dashboard del cliente (`pet_owner`). Defecto: `false` |
| `VOICE_RAG_URL` | 🟡 [OPCIONAL] | String (URL) | URL del endpoint de búsqueda RAG llamado por el worker. Defecto: `http://host.docker.internal:3000/api/internal/voice/rag` |
| `VOICE_RAG_TIMEOUT_MS` | 🟡 [OPCIONAL] | Integer | Timeout máximo en ms para la búsqueda RAG (entre 500 y 15000ms). Defecto: `4000` |
| `VOICE_RAG_MAX_SOURCES` | 🟡 [OPCIONAL] | Integer | Número máximo de fragmentos de información retornados por RAG (1-8). Defecto: `5` |
| `VOICE_TOKEN_TTL_SECONDS` | 🟡 [OPCIONAL] | Integer | Tiempo de vida en segundos de los tokens JWT de LiveKit emitidos (120-300s). Defecto: `300` |
| `VOICE_SESSION_MAX_SECONDS` | 🟡 [OPCIONAL] | Integer | Duración máxima total en segundos de una conversación de voz (300-1800s). Defecto: `600` |
| `VOICE_EMBEDDING_API_KEY` | 🔵 [RECOMENDADO] | String | Clave OpenAI asignada explícitamente para embeddings en la búsqueda RAG de voz. |
| `VOICE_HEALTH_HOST_PORT` | 🟡 [OPCIONAL] | Integer | Puerto mapeado en el host para el health check del worker. Defecto: `8081` |
| `VOICE_HEALTH_PORT` | 🟡 [OPCIONAL] | Integer | Puerto interno del contenedor para health check. Defecto: `8081` |
| `VOICE_LOG_LEVEL` | 🟡 [OPCIONAL] | String | Nivel de logs del worker de voz: `fatal` o `error`. Defecto: `error` |
| `VOICE_STT_PROVIDER` | 🟡 [OPCIONAL] | String | Proveedor de reconocimiento de voz: `deepgram`. Defecto: `deepgram` |
| `VOICE_STT_MODEL` | 🟡 [OPCIONAL] | String | Modelo de STT. Defecto: `nova-3` |
| `VOICE_STT_LANGUAGE` | 🟡 [OPCIONAL] | String | Código de idioma para STT. Defecto: `es` |
| `VOICE_LLM_PROVIDER` | 🟡 [OPCIONAL] | String | Proveedor del modelo conversacional: `openai` o `openai-compatible`. Defecto: `openai` |
| `VOICE_LLM_MODEL` | 🟡 [OPCIONAL] | String | Modelo LLM para la conversación de voz. Defecto: `gpt-5.4-mini` |
| `VOICE_LLM_BASE_URL` | 🟡 [OPCIONAL] | String (URL) | URL base de la API LLM. Defecto: `https://api.openai.com/v1` |
| `OPENAI_API_KEY` | 🔵 [RECOMENDADO] | String | Clave OpenAI para el motor conversacional LLM. Ej: `sk-proj-...` |
| `VOICE_TTS_PROVIDER` | 🟡 [OPCIONAL] | String | Proveedor de síntesis de voz Text-To-Speech: `cartesia` o `inworld`. Defecto: `cartesia` |
| `VOICE_TTS_MODEL` | 🟡 [OPCIONAL] | String | Modelo TTS de Cartesia. Ej: `sonic-3` |
| `VOICE_TTS_LANGUAGE` | 🟡 [OPCIONAL] | String | Código de idioma TTS. Defecto: `es` |
| `VOICE_TTS_VOICE` | 🟡 [OPCIONAL] | String | ID o GUID de la voz sintética seleccionada. |
| `CARTESIA_API_KEY` | 🔵 [RECOMENDADO] | String | Clave API de Cartesia. **Obligatoria si `VOICE_TTS_PROVIDER=cartesia`**. |
| `CARTESIA_BASE_URL` | 🟡 [OPCIONAL] | String (URL) | URL base de Cartesia API. Defecto: `https://api.cartesia.ai` |

### Proveedor Alternativo de Voz: Inworld AI

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `INWORLD_API_KEY` | 🟣 [DOCUMENTADO] | String | Clave API de Inworld AI para avatar conversacional / TTS. Obligatoria si `VOICE_TTS_PROVIDER=inworld`. |
| `INWORLD_BASE_URL` | 🟣 [DOCUMENTADO] | String (URL) | URL base REST de Inworld AI. |
| `INWORLD_WS_URL` | 🟣 [DOCUMENTADO] | String (WS) | URL WebSocket de Inworld AI (debe empezar con `ws://` o `wss://`). |
| `INWORLD_VOICE_ID` | 🟣 [DOCUMENTADO] | String | ID de voz asignado en Inworld AI. |

---

## 11. Scripts CLI & Herramientas de Administración

Variables empleadas por los scripts de inicialización (`scripts/create-superadmin.ts`).

| Variable | Estado | Tipo | Descripción / Valor por Defecto |
| :--- | :---: | :---: | :--- |
| `ADMIN_EMAIL` | 🟡 [OPCIONAL] | String (Email) | Email inicial para el usuario SuperAdmin del sistema. Defecto: `admin@petfhans.com` |
| `ADMIN_PASSWORD` | 🟡 [OPCIONAL] | String | Contraseña inicial para el usuario SuperAdmin. Defecto: `Petfhans2024!` |
| `ADMIN_NAME` | 🟡 [OPCIONAL] | String | Nombre completo del perfil SuperAdmin. Defecto: `Super Admin` |

---

## 12. Integraciones Futuras & Telemetría (Documentadas)

Variables contempladas en los documentos de arquitectura y especificaciones del proyecto para próximas fases de expansión.

| Variable | Estado | Tipo | Módulo / Propósito Arquitectónico |
| :--- | :---: | :---: | :--- |
| `WHATSAPP_API_KEY` | 🟣 [FUTURO] | String | Clave de API de WhatsApp Business Cloud API para envío de recordatorios de citas automáticos por WhatsApp. |
| `TWILIO_ACCOUNT_SID` | 🟣 [FUTURO] | String | Account SID de Twilio para notificaciones por SMS y canal alternativo de WhatsApp. |
| `TWILIO_AUTH_TOKEN` | 🟣 [FUTURO] | String | Auth Token de Twilio. |
| `SENTRY_DSN` | 🟣 [FUTURO] | String (URL) | DSN de Sentry para captura unificada de excepciones en cliente y servidor. |
| `AWS_S3_BUCKET_NAME` | 🟣 [FUTURO] | String | Nombre del bucket Amazon S3 para respaldo externo y archivado de expedientes e informes médicos en PDF. |
| `AWS_ACCESS_KEY_ID` | 🟣 [FUTURO] | String | ID de credencial IAM en AWS. |
| `AWS_SECRET_ACCESS_KEY` | 🟣 [FUTURO] | String | Secret Key IAM en AWS. |
| `AWS_REGION` | 🟣 [FUTURO] | String | Región AWS configurada (ej. `us-east-1`). |

---

## Plantilla `.env` Completa para Copiar y Pegar

Puedes copiar y pegar este bloque directamente en tu archivo `.env` o `.env.local` para configurar el entorno al 100%:

```bash
# ==============================================================================
# PETFHANS PLATFORM — ARCHIVO DE CONFIGURACIÓN DE VARIABLES DE ENTORNO (.env)
# ==============================================================================

# ------------------------------------------------------------------------------
# 1. SUPABASE & AUTENTICACIÓN (REQUERIDO)
# ------------------------------------------------------------------------------
NEXT_PUBLIC_SUPABASE_URL=https://tu-proyecto.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# ------------------------------------------------------------------------------
# 2. CONFIGURACIÓN DE LA APLICACIÓN & SERVIDOR (REQUERIDO)
# ------------------------------------------------------------------------------
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_BASE_DOMAIN=petfhans.com
AUTHORIZED_DEV_TUNNELS=
PORT=3000
HOSTNAME=0.0.0.0
GATEWAY_PORT=8080
NODE_ENV=development

# ------------------------------------------------------------------------------
# 3. CORREO ELECTRÓNICO & NOTIFICACIONES (RESEND)
# ------------------------------------------------------------------------------
RESEND_API_KEY=re_123456789_abcdefg
EMAIL_FROM="Petfhans <no-reply@petfhans.com>"
SUPPORT_EMAIL=soporte@petfhans.com

# ------------------------------------------------------------------------------
# 4. PASARELA DE PAGOS & FACTURACIÓN (STRIPE)
# ------------------------------------------------------------------------------
STRIPE_SECRET_KEY=sk_test_51...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_51...
STRIPE_CURRENCY=EUR
NEXT_PUBLIC_PLATFORM_CURRENCY=EUR
NEXT_PUBLIC_ENABLE_TEST_PAYMENT_BYPASS=false

# ------------------------------------------------------------------------------
# 5. TELEMEDICINA & VIDEOCONSULTAS (JITSI MEET / 8x8 JAAS / WEBRTC)
# ------------------------------------------------------------------------------
JITSI_APP_ID=vpaas-magic-cookie-08762946fb6b4ad68357724b4603687c
JITSI_KEY_ID=vpaas-magic-cookie-08762946fb6b4ad68357724b4603687c/ee9977
JITSI_APP_SECRET=remplaza_con_secreto_o_pem_rsa
JITSI_PRIVATE_KEY_BASE64=
JITSI_JAAS_APP_ID=
JITSI_JAAS_KEY_ID=
JITSI_JAAS_PRIVATE_KEY_BASE64=
MAX_LOCAL_JITSI_ROOMS=150
FORCE_JAAS_FALLBACK=false

# Servidores STUN/TURN (WebRTC Directo / Fallback)
TURN_SECRET=
TURN_SERVER_URL=
NEXT_PUBLIC_STUN_SERVER_URL=stun:stun.l.google.com:19302
NEXT_PUBLIC_TURN_SERVER_URL=
NEXT_PUBLIC_TURN_USERNAME=
NEXT_PUBLIC_TURN_PASSWORD=

# ------------------------------------------------------------------------------
# 6. CACHÉ, RATE LIMITING & PUBSUB (REDIS)
# ------------------------------------------------------------------------------
REDIS_URL=redis://127.0.0.1:6379
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# ------------------------------------------------------------------------------
# 7. SEGURIDAD, CIFRADO DE URLS Y CRON
# ------------------------------------------------------------------------------
URL_ENCRYPTION_SECRET=cambia-esta-clave-secreta-de-32-caracteres-minimo
OTP_SECRET=cambia-este-secreto-hmac-para-los-codigos-otp-32-caracteres
CRON_SECRET=secreto_para_proteger_endpoints_de_cron_jobs

# ------------------------------------------------------------------------------
# 8. EMBEDDINGS & BASE DE CONOCIMIENTO (OPENAI / PGVECTOR)
# ------------------------------------------------------------------------------
EMBEDDING_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
EMBEDDING_MODEL=text-embedding-3-small
EMBEDDING_API_BASE_URL=https://api.openai.com/v1
EMBEDDING_DIMENSIONS=1536
API_KEY_OPENAI=

# ------------------------------------------------------------------------------
# 9. TRANSCRIPCIÓN EN TIEMPO REAL (DEEPGRAM STT)
# ------------------------------------------------------------------------------
DEEPGRAM_API_KEY=tu-clave-de-api-de-deepgram
DEEPGRAM_BASE_URL=https://api.deepgram.com
STT_OWNER_ENABLED=false

# ------------------------------------------------------------------------------
# 10. ASISTENTE DE VOZ IA (LIVEKIT SERVIDOR & AGENTE WORKER)
# ------------------------------------------------------------------------------
LIVEKIT_DOMAIN=voice.example.com
LIVEKIT_NODE_IP=127.0.0.1
LIVEKIT_API_KEY=remplaza_con_livekit_api_key
LIVEKIT_API_SECRET=remplaza_con_secreto_aleatorio_32_caracteres
LIVEKIT_AGENT_NAME=owner-voice-agent
LIVEKIT_URL=wss://voice.example.com
NEXT_PUBLIC_LIVEKIT_URL=wss://voice.example.com
LIVEKIT_HTTP_PORT=80
LIVEKIT_HTTPS_PORT=443
LIVEKIT_RTC_TCP_PORT=7881
LIVEKIT_RTC_UDP_PORT=7882

VOICE_INTERNAL_SECRET=remplaza_con_secreto_interno_32_caracteres
VOICE_ASSISTANT_ENABLED=false
VOICE_RAG_URL=http://host.docker.internal:3000/api/internal/voice/rag
VOICE_RAG_TIMEOUT_MS=4000
VOICE_RAG_MAX_SOURCES=5
VOICE_TOKEN_TTL_SECONDS=300
VOICE_SESSION_MAX_SECONDS=600
VOICE_EMBEDDING_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
VOICE_HEALTH_HOST_PORT=8081
VOICE_HEALTH_PORT=8081
VOICE_LOG_LEVEL=error

VOICE_STT_PROVIDER=deepgram
VOICE_STT_MODEL=nova-3
VOICE_STT_LANGUAGE=es

VOICE_LLM_PROVIDER=openai
VOICE_LLM_MODEL=gpt-5.4-mini
VOICE_LLM_BASE_URL=https://api.openai.com/v1
OPENAI_API_KEY=sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx

VOICE_TTS_PROVIDER=cartesia
VOICE_TTS_MODEL=sonic-3
VOICE_TTS_LANGUAGE=es
VOICE_TTS_VOICE=
CARTESIA_API_KEY=tu-clave-de-api-de-cartesia
CARTESIA_BASE_URL=https://api.cartesia.ai

# Proveedor Alternativo TTS (Inworld AI)
INWORLD_API_KEY=
INWORLD_BASE_URL=
INWORLD_WS_URL=
INWORLD_VOICE_ID=

# ------------------------------------------------------------------------------
# 11. SCRIPTS DE ADMINISTRACIÓN & INITIAL SEEDS
# ------------------------------------------------------------------------------
ADMIN_EMAIL=admin@petfhans.com
ADMIN_PASSWORD=Petfhans2024!
ADMIN_NAME="Super Admin"

# ------------------------------------------------------------------------------
# 12. INTEGRACIONES FUTURAS (DOCUMENTADAS EN ARQUITECTURA)
# ------------------------------------------------------------------------------
# WHATSAPP_API_KEY=
# TWILIO_ACCOUNT_SID=
# TWILIO_AUTH_TOKEN=
# SENTRY_DSN=
# AWS_S3_BUCKET_NAME=
# AWS_ACCESS_KEY_ID=
# AWS_SECRET_ACCESS_KEY=
# AWS_REGION=us-east-1
```
