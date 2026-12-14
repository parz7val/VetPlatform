# Arquitectura del Servidor — Petfhans Platform

---

> **Nota sobre entornos:** El mapa de contenedores describe la topología de producción y staging multi-contenedor. En desarrollo local, el servidor Next.js corre directamente en el host (`localhost:3000`) contra las instancias locales de Supabase (`127.0.0.1:54321`) y Redis (`127.0.0.1:6379`).

## 1. Mapa General de Contenedores

```mermaid
graph TB
    subgraph INTERNET["🌐  INTERNET / CLIENTES"]
        B[("📱 App Móvil\nCapacitor / iOS / Android")]
        C[("🖥️ Navegador\nNext.js SSR")]
    end

    subgraph HOST["🖥️  Host Linux (VPS AMD EPYC 12 vCPUs · 24 GB RAM)"]
        subgraph STACK_MAIN["docker-compose.yml  —  Red: bridge (default)"]
            direction TB
            NG["🔀 nginx-gateway\npetfhans-nginx-gateway\nport :8080 → 80\nNginx Alpine (worker_processes auto)\nLoad Balancer + Reverse Proxy\nGzip · server_tokens off"]

            subgraph NEXT_CLUSTER["Next.js Cluster"]
                FE["🖼️ frontend\npetfhans-frontend\n:3000 (127.0.0.1)\nSSR · Server Components · UI\nHealthcheck cada 15s"]
                BE1["⚙️ backend-1\npetfhans-backend-1\n:3000 (expose interno)\nAPI Routes · Server Logic\nHealthcheck cada 15s"]
                BE2["⚙️ backend-2\npetfhans-backend-2\n:3000 (expose interno)\nAPI Routes · Server Logic\nHealthcheck cada 15s"]
            end

            RD["🗄️ redis\npetfhans-redis\nRedis 7 Alpine\n:6379 (expose interno)\nVolumen: redis_data\nPersistencia: RDB"]
        end

        subgraph STACK_VOICE["docker-compose.voice.yml  —  Red: voice (bridge)"]
            direction TB
            CADDY["🔒 caddy\nCaddy 2 Alpine\n:80 · :443 TCP/UDP\nTLS automático + WebSocket\nLiveKit domain proxy"]
            LK["📡 livekit\nLiveKit Server v1.13.4\n:7880 TCP (WS/HTTP)\n:7881 TCP (RTC)\n:7882 UDP (RTC)\nauto_create rooms\nempty_timeout: 5 min"]
            VW["🤖 voice-worker\nNode.js 24 Agent (TypeScript)\n@livekit/agents\nSTT: Deepgram nova-3\nLLM: GPT-5.4-mini\nTTS: Cartesia\nRAG → Next.js interno"]
            VRD["🗄️ voice-redis\nRedis 7 Alpine\nSólo sesiones LiveKit\nSin persistencia"]
        end
    end

    subgraph EXTERNAL["☁️  Servicios Externos"]
        SB["🟩 Supabase\nPostgreSQL + Auth\n+ Storage + RLS\n+ Realtime"]
        JE["🎥 Jitsi Local\n(self-hosted)\nmeet.jit.si compatible\nJWT RS256"]
        JAAS["☁️ JaaS 8x8.vc\nJitsi as a Service\nFallback automático\nRS256 RSA JWT"]
        RESEND["📧 Resend\nEmail transaccional"]
        STRIPE["💳 Stripe\nPagos + Webhooks"]
        DG["🎙️ Deepgram\nSTT API"]
        OAI["🧠 OpenAI\nGPT-5.4-mini"]
        CART["🔊 Cartesia\nTTS API"]
    end

    B & C -->|HTTPS :443| NG
    NG -->|"GET / · SSR / Páginas"| FE
    NG -->|"ALL /api/*\nRound-Robin"| BE1
    NG -->|"ALL /api/*\nRound-Robin"| BE2
    FE & BE1 & BE2 <-->|"ioredis TCP\n:6379"| RD
    FE & BE1 & BE2 <-->|"Supabase SDK\nPostgREST + Auth"| SB
    FE & BE1 & BE2 -->|"SMTP / REST"| RESEND
    FE & BE1 & BE2 -->|"REST"| STRIPE
    LK <-->|"6379 interno"| VRD
    CADDY --> LK
    VW -->|"WebSocket ws://livekit:7880"| LK
    VW -->|"STT stream"| DG
    VW -->|"LLM"| OAI
    VW -->|"TTS"| CART
    VW -->|"RAG HTTP"| BE1
    BE1 & BE2 -->|"JWT RS256 / HS256"| JE
    BE1 & BE2 -->|"JWT RS256 (fallback)"| JAAS
    B -->|"WebRTC UDP/TCP"| CADDY
```

---

## 2. Enrutado Nginx — Separación Frontend / Backend

```mermaid
sequenceDiagram
    participant U as Cliente
    participant NG as nginx-gateway :8080
    participant FE as frontend :3000
    participant BE as backend-1 ó backend-2

    U->>NG: GET /dashboard (SSR page)
    NG->>FE: proxy_pass frontend_servers
    FE-->>NG: HTML renderizado (SSR)
    NG-->>U: 200 HTML

    U->>NG: POST /api/owner/appointments
    NG->>BE: Round-Robin → backend-1
    BE-->>NG: 200 JSON
    NG-->>U: 200 JSON

    U->>NG: POST /api/owner/appointments (siguiente petición)
    NG->>BE: Round-Robin → backend-2
    BE-->>NG: 200 JSON
    NG-->>U: 200 JSON
```

> **Regla de enrutado** (`nginx.conf`):
> - `location /api/` → `upstream backend_servers` (backend-1 + backend-2, keepalive 32)
> - `location /` → `upstream frontend_servers` (frontend con keepalive 32)
>
> > [!NOTE]
> > En Next.js SSR, los componentes del servidor (`page.tsx`) se ejecutan en el contenedor `frontend`. Por ello, tanto el contenedor `frontend` como las réplicas `backend-1` y `backend-2` cuentan con acceso a variables de servidor y conexión a Redis. Toda mutación o consulta directa de BFF se canaliza vía `/api/*`.

---

## 3. Consumo de Recursos — Línea Base y Hardware Real

### Hardware del Servidor de Producción
- **Procesador**: AMD EPYC-Milan (Zen 3) — 12 vCPUs (6 Cores / 12 Hilos)
- **Memoria RAM**: 24 GB Total (21.3 GB libres)
- **Almacenamiento**: 720 GB SSD (/dev/vda1, 98% libre)
- **Red**: Puerto Gigabit (933 Mbps Download / 206 Mbps Upload, Latencia ~12ms)
- **Sistema Operativo**: Ubuntu 24.04.4 LTS

### Consumo Base del Stack Docker

| Contenedor | RAM estimada | CPU idle | Notas |
|---|---|---|---|
| `petfhans-frontend` | ~180 MB | < 0.5% | Next.js standalone SSR + Server Components |
| `petfhans-backend-1` | ~220 MB | 1–3% | API Routes, Redis client, Stripe, Resend |
| `petfhans-backend-2` | ~220 MB | 1–3% | Réplica idéntica (Round-Robin) |
| `petfhans-redis` | ~20–30 MB | < 0.1% | Redis 7 Alpine + RDB snapshot |
| `petfhans-nginx-gateway` | ~10 MB | < 0.1% | Nginx Alpine, worker_processes auto, 2048 conn |
| `livekit` | ~80–120 MB | 1–5% | Signaling + media relay WebRTC SFU |
| `caddy` | ~25 MB | < 0.5% | TLS + WebSocket reverse proxy |
| `voice-worker` | ~150–200 MB | 2–5% | Node.js 24 / TypeScript + @livekit/agents |
| `voice-redis` | ~15 MB | < 0.1% | Sin persistencia (solo estado LiveKit) |
| **TOTAL (idle)** | **~920 MB – 1.1 GB** | **~6–13%** | **Uso: ~4.5% de los 24 GB de RAM disponibles** |

---

## 4. Consumo con Videollamadas Simultáneas

> [!IMPORTANT]
> El stack de video de Petfhans tiene **dos modos** que se activan automáticamente:
> - **Modo local**: Jitsi self-hosted (instancia propia) — hasta `MAX_LOCAL_JITSI_ROOMS` salas (default: 150)
> - **Modo JaaS**: Jitsi 8x8.vc — se activa automáticamente cuando se supera el umbral

### Con Jitsi Self-Hosted Local (< 150 salas activas)

Las videollamadas **no pasan por los contenedores Next.js** — son WebRTC P2P / SFU entre clientes a través del servidor Jitsi. El backend solo genera y firma el JWT inicial.

| Recurso | Base | +100 videollamadas | Capacidad VPS Real |
|---|---|---|---|
| Backend (JWT gen) | 220 MB | +5–10 MB (burst de tokens) | Sobrado |
| Redis | 25 MB | +2 MB (Sorted Set `telemed:local_rooms`) | Sobrado |
| Next.js API calls extra | — | ~200 req (1 JWT por usuario × 2) | Absorbe instantáneamente |
| **Jitsi Server** | ext. o local | **~2–4 GB RAM, 20–35% CPU** | Soporta >100 salas en los 12 vCPUs / 24 GB |
| Ancho de banda de subida | — | ~100 salas × 2 Mbps avg = **~200 Mbps** | Dentro de los 206 Mbps de upload |

---

## 5. Enrutado Automático: Local → JaaS (Auto-Routing)

El sistema detecta la carga de salas locales en tiempo real mediante un **Sorted Set en Redis** (`telemed:local_rooms`) y redirige transparentemente al usuario a JaaS (8x8.vc) si se supera el umbral o si se fuerza por variable de entorno.

```mermaid
flowchart TD
    A[Cliente solicita\n/api/video/token] --> B{¿Provider = 'jitsi'?}
    B -->|No — WebRTC| Z[Devolver TURN credentials\nICE servers]
    B -->|Sí| C{¿JITSI_JAAS_APP_ID\ny JITSI_JAAS_KEY_ID\nconfigurados?}
    C -->|No| LOCAL[Usar Jitsi local\nsiempre]
    C -->|Sí| D["Purgar salas caducadas en Redis:\nawait redis.zremrangebyscore('telemed:local_rooms', 0, nowMs)\nContar: await redis.zcard('telemed:local_rooms')"]
    D --> E{activeLocalCalls\n≥ MAX_LOCAL_JITSI_ROOMS\n(default 150)?}
    E -->|No — carga normal| F[Generar JWT RS256\ncon JITSI_APP_ID local\nRegistrar sala en Redis:\nzadd('telemed:local_rooms')]
    F --> G["Responder:\njitsiServerUrl = 'https://mi-servidor-jitsi.com'\nroomName = slug\njwt = RS256 firmado"]
    E -->|Sí — pico de tráfico\nó FORCE_JAAS_FALLBACK=true| H["⚡ Auto-routing activado\nSustituir credenciales:\njitsiAppId = JITSI_JAAS_APP_ID\njitsiKeyId = JITSI_JAAS_KEY_ID\nprivateKey = JITSI_JAAS_PRIVATE_KEY_BASE64"]
    H --> I[Generar JWT RS256\ncon claims JaaS\nroom = 'vpaas-magic-cookie-xxx/slug']
    I --> J["Responder:\njitsiServerUrl = 'https://8x8.vc'\nroomName = appId/slug\njwt = RS256 JaaS firmado"]
    G & J --> K[Cliente usa el SDK\nJitsi IFrame API con los datos recibidos]

    style H fill:#f59e0b,color:#1a1a1a
    style E fill:#3b82f6,color:#fff
    style D fill:#10b981,color:#fff
```

### Gestión del Ciclo de Vida de Salas en Redis (`telemed:local_rooms`)

1. **Auto-registro al emitir token**: Cuando se genera un JWT para Jitsi local, el backend ejecuta:
   ```typescript
   await redis.zadd('telemed:local_rooms', { score: Date.now() + 3 * 3600 * 1000, member: roomSlug })
   ```
2. **Auto-purga por score temporal**: Antes de contar las salas activas, se eliminan las que superaron su TTL:
   ```typescript
   await redis.zremrangebyscore('telemed:local_rooms', 0, Date.now())
   const activeLocalCalls = await redis.zcard('telemed:local_rooms')
   ```
3. **Webhook de Prosody en tiempo real**: Cuando Prosody destruye una sala, emite un evento `muc-room-destroyed` hacia `/api/internal/jitsi/webhook`, ejecutando:
   ```typescript
   await redis.zrem('telemed:local_rooms', roomSlug)
   ```

---

## 6. Jitsi en Local — Implementación Detallada

```mermaid
graph LR
    subgraph PETFHANS_BE["Backend Petfhans (Next.js)"]
        TR["/api/video/token\nGET ?appointmentId=X"]
        JWT_GEN["JWT Generator\nsignJwtRS256()\nsignJwtHS256() ← legacy"]
        ENV_KEYS["Env vars:\nJITSI_APP_ID\nJITSI_KEY_ID\nJITSI_PRIVATE_KEY_BASE64\nJITSI_APP_SECRET (HS256)"]
    end

    subgraph JITSI_LOCAL["Jitsi Self-Hosted (VPS propio o externo)"]
        PROSODY["Prosody XMPP\nJWT validation\nRS256 / HS256"]
        JVB["Jitsi Videobridge\nMedia relay SFU\nWebRTC SFU"]
        JICOFO["Jicofo\nConference focus\nRoom management"]
    end

    subgraph CLIENT["Cliente (Browser / App)"]
        IFRAME["Jitsi IFrame API\nURL: jitsiServerUrl/roomName\n#config.jwt=TOKEN"]
    end

    TR --> JWT_GEN
    ENV_KEYS --> JWT_GEN
    JWT_GEN -->|"{ jitsiServerUrl, roomName, jwt }"| IFRAME
    IFRAME -->|HTTPS + WSS| PROSODY
    PROSODY -->|JWT válido → admite usuario| JICOFO
    JICOFO --> JVB
    JVB <-->|"WebRTC DTLS/SRTP\nICE UDP/TCP"| IFRAME
```

**Modos de firma JWT disponibles:**

| Modo | Cuándo se usa | Seguridad |
|---|---|---|
| **RS256 con clave privada** | `JITSI_PRIVATE_KEY_BASE64` definida | ✅ Recomendado en producción |
| **RS256 JaaS** | `JITSI_JAAS_APP_ID` + `JITSI_JAAS_KEY_ID` | ✅ Requerido por 8x8.vc |
| **HS256 (legacy)** | Solo `JITSI_APP_SECRET` (sin clave privada) | ⚠️ Solo para desarrollo |
| **Sin JWT** | Sin ninguna clave configurada | ❌ Salas abiertas (no prod) |

---

## 7. Redis — Cómo Funciona y Qué Protege

### Arquitectura de Redis en Petfhans

```mermaid
graph TD
    subgraph REDIS["petfhans-redis (redis:7-alpine)"]
        direction TB
        NS1[["Namespace: rate:auth:*\nCounter incremental\nVentana fija INCR+EXPIRE"]]
        NS2[["Namespace: rate:ai:*\nSorted Set ZADD\nVentana deslizante 60s"]]
        NS3[["Namespace: rate:call:ring:*\nCounter incremental\nVentana 30s"]]
        NS4[["Namespace: catalog:services:*\npet:vaccines:*\ndeepgram:grant:*\nCaché con TTL"]]
        NS5[["Namespace: pf:events:owner:*\nQueue RPUSH/LPOP\nSSE event bus"]]
        NS6[["Pub/Sub: pf:appointments:*\nPUBLISH → SSE listeners\nNotificaciones tiempo real"]]
        NS7[["telemed:local_rooms\nSorted Set de salas Jitsi\nAuto-routing threshold"]]
    end

    subgraph CONSUMERS["Consumidores"]
        AUTH["/api/auth/register\n/api/auth/resend-otp\n/api/auth/register-vet\ncheckRateLimit()"]
        AI["/api/vet/ai-chat\n/api/consultations/[id]/draft\n/api/agent/chat\ncheckAiRateLimit()"]
        CALL["/api/appointments/[id]/call\nisCallRateLimited()"]
        CACHE_C["servicesCatalogCache\npetVaccinesCache\ndeepgramGrantCache"]
        EVT["/api/owner/events\nSSE endpoint"]
        VIDEO["/api/video/token\n/api/internal/jitsi/webhook\nJitsi auto-routing"]
    end

    AUTH --> NS1
    AI --> NS2
    CALL --> NS3
    CACHE_C --> NS4
    EVT --> NS5 & NS6
    VIDEO --> NS7
```

### Algoritmos de Rate Limiting

#### Rate Limiter 1 — Auth (Ventana Fija con INCR)
```
Endpoint: /api/auth/register, /api/auth/resend-otp, /api/auth/register-vet, /api/owner/immediate
Límite: 5 intentos / 300 segundos (5 minutos) por IP ó email
Algoritmo: INCR + EXPIRE
Política: fail-OPEN (si Redis cae → permite el intento)
```

```
INCR rate:auth:<ip_or_email>          → count
if count == 1: EXPIRE key 300
if count > 5: HTTP 429
```

#### Rate Limiter 2 — AI Endpoints (Ventana Deslizante — Sliding Window)
```
Endpoints: /api/vet/ai-chat, /api/consultations/[id]/draft, /api/agent/chat
Límites:
  - vet-chat:   15 req / 60 segundos
  - draft:        5 req / 60 segundos (más costoso en LLM tokens)
  - agent-chat: 10 req / 60 segundos
Algoritmo: ZADD + ZREMRANGEBYSCORE + ZCARD (Sorted Set)
Política: fail-CLOSED (si Redis cae → BLOQUEA para proteger costes LLM)
```

```
ZADD rate:ai:<type>:<profileId> <now_ms> <uuid>
ZREMRANGEBYSCORE key 0 <now_ms - 60000>    ← purga entradas antiguas
count = ZCARD key
EXPIRE key 60
if count > limit: HTTP 429
```

#### Rate Limiter 3 — Llamadas de Video Ring (Ventana Fija)
```
Endpoint: /api/appointments/[id]/call (acción ring)
Límite: 5 rings / 30 segundos por appointmentId + role
Algoritmo: INCR + EXPIRE
Política: fail-OPEN (si Redis cae → permite el ring)
```

### ¿Cuánto optimiza Redis?

| Caso de uso | Sin Redis | Con Redis | Ahorro |
|---|---|---|---|
| Cache catálogo de servicios vet | 1 query Supabase / request | 1 query / TTL (3600s) | **~90% de queries** en endpoints de alto tráfico |
| Cache vacunas de mascota | 1 query / request | 1 query / TTL (24h) | **~85% de queries** |
| Cache grant Deepgram | 1 llamada API / reconexión | Reutiliza token en TTL | **Evita llamadas redundantes** |
| SSE events (Pub/Sub) | Polling PostgreSQL cada Ns | Push instantáneo | **0 polling a DB** |
| Auto-routing Jitsi | N/A | `ZCARD telemed:local_rooms` O(1) | **< 0.5ms** vs query a tabla |

### ¿Cuánto protege Redis?

```mermaid
graph LR
    subgraph AMENAZAS["🚨 Amenazas bloqueadas"]
        A1["Brute force autenticación\n(credenciales + OTP)"]
        A2["Abuso de endpoints LLM\n(tokens $$$ en OpenAI / Deepgram)"]
        A3["Spam de ring de videollamadas\n(notificaciones push flood)"]
        A4["Pico de tráfico Jitsi\n(overload servidor propio)"]
    end

    subgraph REDIS_SHIELD["🛡️ Redis"]
        R1["rate:auth:*\nVentana fija 5/5min\nFail-open"]
        R2["rate:ai:*\nVentana deslizante 15/min\nFail-CLOSED"]
        R3["rate:call:ring:*\nVentana fija 5/30s\nFail-open"]
        R4["telemed:local_rooms\nUmbral 150 salas\nFail-open → JaaS"]
    end

    A1 --> R1
    A2 --> R2
    A3 --> R3
    A4 --> R4

    style R2 fill:#ef4444,color:#fff
    style R4 fill:#f59e0b,color:#1a1a1a
```

> [!CAUTION]
> **El rate limiter de IA (AI endpoints) es el único fail-CLOSED.** Si Redis cae, automáticamente bloquea todos los endpoints `/api/vet/ai-chat`, `/api/consultations/draft` y `/api/agent/chat` para prevenir abuso masivo de la factura de OpenAI. Los demás limiters son fail-open (no interrumpen el servicio si Redis no está disponible).

---

## 8. Tabla Resumen de Contenedores

| # | Container | Imagen | Puerto expuesto | Red | Persistencia | Rol |
|---|---|---|---|---|---|---|
| 1 | `petfhans-frontend` | `petfhans-platform:latest` | `127.0.0.1:3000` | default | — | SSR + Server Components + UI |
| 2 | `petfhans-backend-1` | `petfhans-platform:latest` | interno | default | — | API Routes + Business Logic |
| 3 | `petfhans-backend-2` | `petfhans-platform:latest` | interno | default | — | API Routes (réplica Round-Robin) |
| 4 | `petfhans-redis` | `redis:7-alpine` | interno | default | `redis_data` vol. | Cache + Rate Limit + Pub/Sub |
| 5 | `petfhans-nginx-gateway` | `nginx:alpine` | `0.0.0.0:8080` | default | — | Load Balancer + Reverse Proxy |
| 6 | `livekit` | `livekit/livekit-server:v1.13.4` | `7880/7881/7882` | voice | — | WebRTC SFU (Voz IA) |
| 7 | `caddy` | `caddy:2-alpine` | `80/443 TCP+UDP` | voice | `voice-caddy-data` | TLS + WSS Proxy |
| 8 | `voice-worker` | `node:24-bookworm-slim` (TS) | `127.0.0.1:8081` | voice | tmpfs | AI Voice Agent (@livekit/agents) |
| 9 | `voice-redis` | `redis:7-alpine` | interno | voice | — | Sesiones LiveKit (efímero) |

