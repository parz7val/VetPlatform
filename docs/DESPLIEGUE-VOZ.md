# Activar la voz en producción

> **Documento temporal.** Es una guía de traspaso, no documentación del proyecto.
> Bórralo cuando el stack de voz esté funcionando en el VPS.

El stack de voz (LiveKit self-hosted) ya funciona en local con Docker. Para que funcione en el VPS
quedan cinco pasos. Están en orden, con los valores reales del proyecto y el motivo de cada uno.

Buena noticia: casi todas las credenciales ya están creadas en el repositorio desde el 31 de julio.
El cableado del workflow ya está hecho en esta rama; ver el desglose en el paso 5.

| | |
|---|---|
| IP pública del VPS | `82.223.202.98` |
| Subdominio propuesto | `voice.petfhans.com` |
| Proxy TLS | nginx del VPS (no Caddy) |
| Estado actual | apagado |

---

## Tres cosas antes de tocar nada

**No uses Caddy.** El repo trae un `docker-compose.voice.yml` con Caddy, pero eso es sólo para
desarrollo local. En producción el TLS lo termina el nginx que corre fuera de Docker en el VPS —
está dicho en `.github/workflows/deploy.yml:231`. Si levantas ese compose tal cual en el servidor,
Caddy peleará por los puertos 80 y 443 con el nginx que ya sirve la web.

**No hace falta rebuild.** La URL de LiveKit la entrega el backend al navegador en la respuesta de
`/api/owner/voice/token`; el cliente la lee de ahí (`OwnerVoiceAssistant.tsx:242`), no del bundle.
Es una variable de *runtime*: basta con que esté en el `.env` del VPS. No hay que recompilar la
imagen de Next.

**Ojo con `LIVEKIT_URL`.** Hay dos URLs distintas y confundirlas rompe la conexión sin dar un error
claro. El worker habla con LiveKit por la red interna de Docker (`ws://livekit:7880`); el navegador
necesita la pública (`wss://voice.petfhans.com`). Usa `NEXT_PUBLIC_LIVEKIT_URL` para la pública y
no definas `LIVEKIT_URL` en el `.env` compartido.

---

## 1. Registro DNS del subdominio · *panel de IONOS*

Es lo único que se toca fuera del servidor. En IONOS:
**Dominios y SSL → petfhans.com → DNS → Añadir registro**. No afecta a `petfhans.com`, ni a `www`,
ni al correo.

| Campo | Valor |
|---|---|
| Tipo | `A` |
| Nombre / Host | `voice` |
| Apunta a | `82.223.202.98` |
| TTL | 3600 (o el que traiga por defecto) |

En el campo de nombre va sólo `voice`, no el dominio entero — el panel completa el resto.

<details>
<summary><strong>Si no tienes acceso al panel, reenvía esto</strong></summary>

```
Hola, necesitamos un subdominio para el asistente de voz de Petfhans.
Es un único registro DNS, no toca la web ni el correo:

  Tipo:    A
  Nombre:  voice
  Valor:   82.223.202.98
  TTL:     el que venga por defecto

Queda como voice.petfhans.com. Avísanos cuando esté y nosotros
nos encargamos del resto en el servidor. Gracias.
```

</details>

Comprobación, unos minutos después de crearlo:

```bash
dig +short voice.petfhans.com
# debe responder exactamente: 82.223.202.98
```

---

## 2. Server block de nginx con soporte WebSocket · *VPS*

LiveKit publica su puerto de señalización sólo en el loopback del VPS (`127.0.0.1:7880`), así que
nginx es quien lo expone. Los headers `Upgrade` y `Connection` no son opcionales: LiveKit va por
WebSocket y sin ellos la conexión se abre y muere sin mensaje útil.

```nginx
# /etc/nginx/sites-available/voice.petfhans.com
server {
    listen 80;
    server_name voice.petfhans.com;
    location / { return 301 https://$host$request_uri; }
}

server {
    listen 443 ssl http2;
    server_name voice.petfhans.com;

    # certbot rellena estas dos rutas
    ssl_certificate     /etc/letsencrypt/live/voice.petfhans.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/voice.petfhans.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:7880;
        proxy_http_version 1.1;

        # imprescindible para WebSocket
        proxy_set_header Upgrade    $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host              $host;
        proxy_set_header X-Real-IP         $remote_addr;
        proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # una sesión de voz dura minutos: sin esto nginx la corta
        proxy_read_timeout  3600s;
        proxy_send_timeout  3600s;
    }
}
```

```bash
ln -s /etc/nginx/sites-available/voice.petfhans.com /etc/nginx/sites-enabled/
certbot --nginx -d voice.petfhans.com
nginx -t && systemctl reload nginx
```

---

## 3. Abrir los puertos de audio · *VPS*

El 443 lleva la señalización, pero el audio viaja por ICE en otros dos puertos que casi nunca están
abiertos por defecto. Si faltan aparece el fallo más desconcertante de todos: la llamada conecta,
la interfaz dice que todo va bien, y no se oye nada.

| Puerto | Para qué |
|---|---|
| `443/tcp` | Señalización WebSocket vía nginx |
| `7881/tcp` | ICE sobre TCP, fallback en redes restrictivas |
| `7882/udp` | ICE sobre UDP — el audio real |

```bash
ufw allow 7881/tcp
ufw allow 7882/udp
ufw status
```

Si el VPS además tiene cortafuegos en el panel del proveedor, hay que abrirlos ahí también — son
dos capas distintas.

---

## 4. Variables de repositorio a crear · *repo*

Los cambios de código de este bloque **ya están hechos** en esta rama: el secret de OpenAI apunta
al nombre correcto, el `.env` del VPS recibe `NEXT_PUBLIC_LIVEKIT_URL`, `VOICE_ASSISTANT_ENABLED`
y `VOICE_SCHEDULING_MODE`, y el worker recibe la identidad de la asistente. Lo que queda es crear
dos variables de repositorio.

En **Settings → Secrets and variables → Actions**, pestaña **Variables** (no *Secrets*):

| Variable | Valor | Para qué |
|---|---|---|
| `VOICE_PUBLIC_URL` | `wss://voice.petfhans.com` | URL pública de LiveKit, la que recibe el navegador. Ajusta el subdominio si el que se crea en IONOS es otro |
| `VOICE_SCHEDULING_MODE` | `simulated` | Habilita que la asistente agende. Ver aviso abajo |

Fíjate en `wss://`, no `https://`. Y sin barra final.

Si `VOICE_PUBLIC_URL` queda vacía, el deploy **falla a propósito** con un mensaje explicando el
motivo, en vez de desplegar una voz que no conecta.

> **Sobre `VOICE_SCHEDULING_MODE`.** En `simulated`, la asistente confirma citas en voz alta —con
> día, hora y número de referencia— que **no existen en ninguna base de datos**. Sirve para enseñar
> el flujo completo en una demo. Déjalo sin definir (o en `off`) en cuanto la demo termine: la
> herramienta desaparece y las instrucciones le prohíben confirmar citas.

---

## 5. Encender el kill-switch y desplegar · *repo*

Todo el stack de voz vive detrás de una variable de repositorio en GitHub
(**Settings → Secrets and variables → Actions → Variables**, pestaña *Variables*, no *Secrets*).
Si no vale exactamente `true`, esa sección del deploy ni se ejecuta — por eso hoy el servidor está
limpio y nada se ha roto.

| Variable de repo | Valor |
|---|---|
| `VOICE_STACK_ENABLED` | `true` |

Hoy no existe ninguna variable de repositorio (`gh variable list` sale vacío), así que hay que
crearla. Es el último paso: enciéndela cuando el DNS resuelva, nginx esté configurado y los pasos
4 y 5 estén hechos.

### De dónde sale cada credencial

Casi todas se crearon el 31 de julio de 2026 y siguen en el repositorio. Comprobable con
`gh secret list`.

| Secret | Estado | De dónde sale |
|---|---|---|
| `LIVEKIT_API_KEY` | ya existe | Lo inventas tú: es el par de credenciales del LiveKit self-hosted, no viene de ningún proveedor |
| `LIVEKIT_API_SECRET` | ya existe | Generado con `openssl rand -hex 32`. Mínimo 32 caracteres |
| `VOICE_INTERNAL_SECRET` | ya existe | Generado igual. Es el bearer que autentica al worker contra el endpoint RAG de Next |
| `DEEPGRAM_API_KEY` | ya existe | Consola de Deepgram (STT) |
| `API_KEY_OPENAI` | ya existe | Plataforma de OpenAI (LLM y embeddings) |
| `VOICE_TTS_PROVIDER` | ya existe | Valor de texto: `cartesia` o `inworld` |
| `INWORLD_API_KEY` | ya existe | Consola de Inworld (TTS) |
| `INWORLD_VOICE_ID` | ya existe | Identificador de la voz elegida en Inworld |
| `VOICE_ASSISTANT_ENABLED` | ya existe (el workflow ahora lo escribe fijo a `true`) | No hace falta tocarlo |
| `VOICE_STACK_ENABLED` | **no existe** | Variable de repo, no secret. La creas tú con valor `true` |
| `VOICE_PUBLIC_URL` | **no existe** | Variable de repo. `wss://` + el subdominio creado en IONOS |
| `VOICE_SCHEDULING_MODE` | **no existe** | Variable de repo. `simulated` sólo para la demo |

Los dos que se generan a mano:

```bash
openssl rand -hex 32   # LIVEKIT_API_SECRET
openssl rand -hex 32   # VOICE_INTERNAL_SECRET
```

El worker valida toda su configuración al arrancar y no continúa si falta una credencial, así que
un olvido se nota en el primer log en vez de a mitad de una llamada.

---

## Cómo saber que funciona

En este orden. Cada comprobación aísla una capa, así que el primero que falle señala dónde está el
problema.

| Comprobación | Respuesta esperada |
|---|---|
| `dig +short voice.petfhans.com` | `82.223.202.98` |
| `curl -I https://voice.petfhans.com` | Certificado válido, sin aviso de nombre incorrecto |
| `docker ps \| grep petfhans-livekit` | Contenedor arriba y en estado *healthy* |
| `curl --fail http://127.0.0.1:8081/` | Healthcheck del worker de voz, desde el propio VPS |
| Abrir el asistente como tutor en la web | Se oye el saludo de la asistente |

**Si conecta pero no se oye:** es el síntoma clásico de `7882/udp` cerrado, o de que `NODE_IP` no
coincide con la IP pública real del VPS. Ese valor está fijo en `deploy.yml:262`: si el servidor
cambia de IP, hay que editarlo ahí además del registro en IONOS.

---

## Resumen

- **IONOS:** un registro A, `voice` → `82.223.202.98`. Nada más.
- **VPS:** server block de nginx con `Upgrade`/`Connection` hacia `127.0.0.1:7880`, certbot, y
  abrir `7881/tcp` + `7882/udp`.
- **Repo:** los cambios de `deploy.yml` ya están hechos en esta rama. Quedan tres variables de
  repositorio por crear: `VOICE_PUBLIC_URL`, `VOICE_SCHEDULING_MODE` y `VOICE_STACK_ENABLED`.
- **Credenciales:** ya existen todas. No hay que pedir nada a ningún proveedor.
- **No** uses el Caddy del compose en el servidor. **No** definas `LIVEKIT_URL` en el `.env`
  compartido.

---

Valores verificados contra el repositorio el 19 de agosto de 2026, rama `main` (`ea38391`).

Referencias: `.github/workflows/deploy.yml` · `infra/livekit/README.md` ·
`services/voice-agent/README.md` · `src/lib/voice/config.ts`
