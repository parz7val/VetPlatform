# Voz LiveKit self-hosted

Este stack ejecuta únicamente LiveKit Server, un Redis dedicado, el worker de voz y Caddy. No
incluye Ingress, Egress, SIP, TURN administrado ni grabación.

## Requisitos

- Docker Engine con Compose v2.
- Un dominio con DNS apuntando al host para producción.
- Puertos TCP 80, 443 y 7881 abiertos.
- Puertos UDP 443 y 7882 abiertos.
- Credenciales de Deepgram, OpenAI y Cartesia.
- Un endpoint RAG interno de Next.js accesible desde el contenedor.

Para producción se recomienda Linux. `LIVEKIT_NODE_IP` debe ser la IP pública que LiveKit anunciará
a los clientes; no debe ser una IP privada del contenedor.

## Configuración

1. Copia `.env.example` a un archivo local no versionado, por ejemplo `.env.voice`.
2. Sustituye todos los placeholders.
3. Usa secretos aleatorios de al menos 32 caracteres para `LIVEKIT_API_SECRET` y
   `VOICE_INTERNAL_SECRET`.
4. Configura `LIVEKIT_DOMAIN` y `LIVEKIT_NODE_IP`.

Ejemplo para generar secretos:

```bash
openssl rand -hex 32
```

Los proveedores predeterminados son:

- STT: Deepgram `nova-3`, idioma `es`.
- LLM: OpenAI `gpt-5.4-mini`.
- TTS: Cartesia `sonic-3`, idioma `es`.

Los modelos, idiomas, voz y URLs base se cambian mediante las variables `VOICE_*`. El worker valida
la configuración al arrancar y no continúa si falta una credencial.

## Contrato del endpoint RAG de Next.js

`VOICE_RAG_URL` debe aceptar `POST` y comprobar, con comparación de tiempo constante, el encabezado:

```text
Authorization: Bearer <VOICE_INTERNAL_SECRET>
```

Solicitud:

```json
{
  "query": "texto de la consulta",
  "sessionId": "identificador efímero",
  "limit": 5
}
```

Respuesta:

```json
{
  "sources": [
    {
      "title": "Título verificable",
      "url": "https://fuente.example/documento",
      "excerpt": "Fragmento recuperado"
    }
  ]
}
```

El endpoint debe devolver solo documentos que el usuario de la sesión pueda consultar, no debe
registrar la consulta ni el contenido recuperado y debe responder `401` ante un secreto inválido.
El worker limita tamaño y tiempo, descarta fuentes con patrones de prompt injection y se abstiene
si el endpoint falla, devuelve un esquema inválido o no aporta fuentes seguras.

La ruta Next.js no forma parte de este stack. Debe existir en la aplicación antes de habilitar el
worker.

## Arranque

Valida primero la configuración:

```bash
docker compose --env-file .env.voice -f docker-compose.voice.yml config
```

Construye y arranca:

```bash
docker compose --env-file .env.voice -f docker-compose.voice.yml up -d --build
```

Comprueba el estado:

```bash
docker compose --env-file .env.voice -f docker-compose.voice.yml ps
curl --fail https://voice.example.com/healthz
curl --fail http://127.0.0.1:8081/
```

Apaga el stack de forma ordenada:

```bash
docker compose --env-file .env.voice -f docker-compose.voice.yml down
```

## Puertos

- `80/tcp`: redirección HTTP y desafío ACME de Caddy.
- `443/tcp`: API y WebSocket seguros de LiveKit a través de Caddy.
- `443/udp`: HTTP/3 de Caddy.
- `7881/tcp`: ICE/TCP de LiveKit.
- `7882/udp`: ICE/UDP multiplexado de LiveKit.
- `127.0.0.1:8081/tcp`: healthcheck del worker; configurable con `VOICE_HEALTH_HOST_PORT`.
- `7880/tcp`: API/WebSocket interna entre Caddy, LiveKit y el worker; no se publica.
- `6379/tcp`: Redis interno dedicado; no se publica.

## Privacidad y seguridad

- `record: false` desactiva audio, transcripciones, trazas y logs de sesión de LiveKit Agents.
- El nivel del worker se restringe a `error` o `fatal`; el código no registra prompts,
  transcripciones, respuestas ni fragmentos RAG.
- La memoria de conversación es efímera, acotada y se elimina al cerrar la sesión.
- Emergencias, solicitudes de diagnóstico, dosis y prompt injection se bloquean antes del LLM.
- Toda salida normal debe contener únicamente citas presentes en la recuperación actual; en caso
  contrario se sustituye por una abstención fija.
- Redis y el worker no están expuestos públicamente.
