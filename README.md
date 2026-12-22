# VetPlatform

Plataforma veterinaria full-stack que conecta tutores de mascotas con veterinarios verificados. Permite agendar consultas presenciales o por videollamada, gestionar historiales médicos digitales, emitir recetas e informes clínicos, operar una tienda integrada y utilizar un asistente clínico con IA.

---

## Requisitos

- **Node.js** `>= 22.0.0`
- **pnpm** `9+`
- **Supabase** (PostgreSQL + Auth + Storage + Realtime, local via CLI o en la nube)
- **Redis** (caché, rate limiting y locks distribuidos)
- Opcionales según módulos habilitados: **Stripe** (pagos), **Resend** (emails), **OpenAI / Anthropic** (IA clínica y RAG), **Deepgram** (STT), **LiveKit** (agente de voz)

---

## Instalación local

```bash
git clone https://github.com/parz7val/VetPlatform.git
cd VetPlatform
pnpm install
cp .env.example .env.local
# Completa las variables en .env.local (o usa las claves de `supabase start`)
pnpm dev
```

La aplicación corre por defecto en `http://localhost:3000`.

### Base de datos local con Supabase

```bash
supabase start
supabase db reset
```

Las migraciones canónicas (`supabase/migrations/`) reconstruyen el esquema completo desde cero (`public`, `kb`, políticas RLS, triggers, RPCs y buckets de Storage) y cargan automáticamente los datos iniciales de [supabase/seed.sql](supabase/seed.sql) (ver guía en [supabase/SEED_GUIDE.md](supabase/SEED_GUIDE.md)).

---

## Despliegue en producción (Core vs. Módulos Opcionales)

- **Núcleo comercial listo para producción:** Next.js 16 + Supabase (PostgreSQL/PostGIS/Auth/Storage) + Redis + Stripe + Resend + Coturn (WebRTC P2P nativo para videoconsultas).
- **Módulos opcionales (desactivados por defecto mediante feature flags):** Asistente de voz LiveKit (`VOICE_ASSISTANT_ENABLED=false`), STT con Deepgram (`STT_OWNER_ENABLED=false`), fallback de video Jitsi y agente de voz Python (`services/voice-agent/`).
- **Healthcheck / Readiness:** `GET /api/monitoring/health` para pings rápidos de latencia y `GET /api/monitoring/health?deep=1` para verificación de conectividad contra Supabase y Redis.

---

## Estructura del proyecto

```text
VetPlatform/
├── deploy/                    # Configuraciones de proxy inverso y despliegue
├── docs/                      # Documentación técnica y guías de arquitectura
├── e2e-tests/                 # Suite de pruebas E2E con Playwright
├── infra/                     # Infraestructura y scripts de despliegue
├── openspec/                  # Especificaciones de diseño y cambios
├── public/                    # Assets estáticos (logos, favicons, manifest PWA)
├── scripts/                   # Scripts de utilidad, seeds y verificación
├── services/
│   └── voice-agent/           # Agente de voz LiveKit en Python (opcional)
├── src/
│   ├── app/                   # App Router (UI /owner, /vet, /admin, /directorio y /api)
│   ├── components/            # Componentes React organizados por dominio
│   ├── hooks/                 # Custom hooks
│   ├── lib/                   # Clientes y utilidades (Supabase, Redis, Stripe, OTP)
│   ├── services/              # Capa de lógica de negocio (BFF Services)
│   └── types/                 # Tipos TypeScript globales
├── supabase/
│   ├── migrations/            # Migraciones SQL canónicas y políticas RLS
│   ├── seeds/                 # Datos semilla modulares
│   ├── config.toml            # Configuración local de Supabase
│   └── seed.sql               # Seed automático para desarrollo local
├── tests/                     # Tests de integración e invariantes arquitectónicos
├── docker-compose.yml         # Stack de contenedores (app, Redis, Nginx, TURN)
├── docker-compose.voice.yml   # Stack opcional del agente de voz
├── LICENSE                    # Licencia MIT
└── package.json               # Dependencias y scripts
```

> Las carpetas nativas de Capacitor (`android/` e `ios/`) se mantienen separadas en la rama [`mobile`](../../tree/mobile).

---

## Arquitectura (BFF)

El proyecto sigue el patrón **Backend-For-Frontend (BFF)** sobre Next.js 16:

- Los componentes `"use client"` no importan el runtime de Supabase directamente.
- La lógica de negocio y el acceso a datos viven en `src/services/`.
- Los Server Actions (`src/app/actions/`) y Route Handlers (`src/app/api/`) actúan como frontera de servidor.

---

## Roles de usuario

| Rol | Descripción |
| :--- | :--- |
| `pet_owner` | Tutor de mascotas. Agenda citas, gestiona expedientes, compra en la tienda y conversa con veterinarios. |
| `veterinarian` | Veterinario verificado. Gestiona agenda, emite informes SOAP, recetas electrónicas y atiende videoconsultas. |
| `superadmin` | Administración global, auditoría, verificación de veterinarios y gestión de la plataforma. |

---

## Comandos útiles

```bash
# Servidor de desarrollo
pnpm dev

# Verificación de tipos TypeScript
npx tsc --noEmit

# Linter
pnpm lint

# Suite de tests
pnpm test:run

# Invariantes arquitectónicos
npx vitest run tests/agent-invariants.test.ts
```

---

## Ramas

| Rama | Contenido |
| :--- | :--- |
| `main` | Aplicación web Next.js, BFF, base de datos Supabase, infraestructura y módulos opcionales |
| `mobile` | Proyecto completo incluyendo los contenedores nativos de Capacitor (`android/` e `ios/`) |

---

## Licencia

Distribuido bajo la licencia **MIT**. Consulta el archivo [LICENSE](LICENSE) para más información.
