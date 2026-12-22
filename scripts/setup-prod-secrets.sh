#!/usr/bin/env bash
# =============================================================================
# setup-prod-secrets.sh — carga secrets de producción en GitHub Actions
# =============================================================================
#
# REGLA DE ORO: los valores NUNCA se imprimen, NUNCA pasan por argv y NUNCA
# se escriben en el historial del shell. Cada valor se entrega a `gh` por
# stdin, que es el único canal seguro que ofrece la CLI.
#
# Uso:
#   scripts/setup-prod-secrets.sh --dry-run              # solo nombres
#   scripts/setup-prod-secrets.sh --only STRIPE_SECRET_KEY
#   scripts/setup-prod-secrets.sh                        # todos los del fichero
#
# Formato del fichero fuente (scripts/.env.prod-secrets, gitignored):
#
#   STRIPE_SECRET_KEY=sk_live_...
#   VPS_SSH_KEY_FILE=/ruta/a/llave_ssh        # valor multilínea desde fichero
#   # el resto de líneas son comentarios
#
# Un valor puede contener `=` (padding base64, URLs con query): solo se
# parte por el primer `=`. Las comillas dobles envolventes se eliminan.
# =============================================================================

set -euo pipefail

ENV_NAME="production"
SOURCE_FILE=""
DRY_RUN=0
ONLY=""
DO_LIST=0

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DEFAULT_SOURCE="${REPO_ROOT}/scripts/.env.prod-secrets"

# Secretos que el pipeline consume, agrupados por lo que desbloquean.
# Formato: "nombre1,nombre2,...:descripcion". Los nombres se separan por coma
# porque algunos contienen el caracter que delimita los grupos.
declare -a REQUIRED_BY_FLOW=(
  "VPS_HOST,VPS_USER,VPS_PORT,VPS_SSH_KEY,DOCKERHUB_USERNAME,DOCKERHUB_TOKEN,GHCR_TOKEN,REGISTRY:conexion SSH al VPS y push de la imagen"
  "NEXT_PUBLIC_SUPABASE_URL,NEXT_PUBLIC_SUPABASE_ANON_KEY,SUPABASE_URL,SUPABASE_ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:base de datos y autenticacion"
  "STRIPE_SECRET_KEY,NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,STRIPE_WEBHOOK_SECRET,STRIPE_CURRENCY,NEXT_PUBLIC_PLATFORM_CURRENCY:pagos"
  "RESEND_API_KEY,EMAIL_FROM,SUPPORT_EMAIL:correo"
  "OTP_SECRET,URL_ENCRYPTION_SECRET,TURN_SECRET:criptografia y videollamadas"
  "OPENAI_API_KEY,GEMINI_API_KEY,MINIMAX_API_KEY,API_KEY_OPENAI,DEEPGRAM_API_KEY:IA y voz"
  "LIVEKIT_API_KEY,LIVEKIT_API_SECRET,INWORLD_API_KEY,INWORLD_VOICE_ID:voz y realtime"
  "JITSI_APP_ID,JITSI_KEY_ID,JITSI_LOCAL_APP_ID,JITSI_LOCAL_APP_SECRET,JITSI_SELF_HOSTED_APP_ID,JITSI_SELF_HOSTED_SECRET,JITSI_PRIVATE_KEY_BASE64,JITSI_LOCAL_SERVER_URL,JITSI_SELF_HOSTED_URL:videollamadas"
  "VOICE_INTERNAL_SECRET,VOICE_PUBLIC_URL,VOICE_TTS_PROVIDER,VOICE_SCHEDULING_MODE,VOICE_STACK_ENABLED:configuracion del worker de voz"
  "NEXT_PUBLIC_APP_URL,NEXT_PUBLIC_BASE_DOMAIN,CRON_SECRET,DATABASE_URL,SUPABASE_DB_URL:dominios, backups y tareas programadas"
)

usage() {
  cat <<'USAGE'
Uso: scripts/setup-prod-secrets.sh [opciones]

  --dry-run              Lista los nombres que se configurarian. No escribe nada.
  --only NOMBRE          Configura una unica variable (repetible).
  --list                 Muestra que secrets existen ya en el entorno de GitHub.
  --source RUTA          Fichero de origen (por defecto scripts/.env.prod-secrets).
  -h, --help             Esta ayuda.

Los valores se envian por stdin. Este script nunca los imprime.
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) DRY_RUN=1; shift ;;
    --only) ONLY="${2:-}"; shift 2 ;;
    --list) DO_LIST=1; shift ;;
    --source) SOURCE_FILE="${2:-}"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Opcion desconocida: $1" >&2; usage >&2; exit 2 ;;
  esac
done

if ! command -v gh >/dev/null 2>&1; then
  echo "ERROR: se necesita la CLI 'gh' (autenticada con 'gh auth login')." >&2
  exit 1
fi

if [[ "$DO_LIST" -eq 1 ]]; then
  echo "Secrets ya configurados en el entorno '$ENV_NAME':"
  gh secret list --env "$ENV_NAME" 2>/dev/null || echo "  (ninguno)"
  exit 0
fi

[[ -z "$SOURCE_FILE" ]] && SOURCE_FILE="$DEFAULT_SOURCE"

if [[ ! -f "$SOURCE_FILE" ]]; then
  echo "ERROR: no existe el fichero de origen: $SOURCE_FILE" >&2
  echo "      Crea un fichero gitignored con 'KEY=valor' por linea." >&2
  exit 1
fi

# Permisos defensivos: el fichero contiene secretos en claro.
chmod 600 "$SOURCE_FILE" 2>/dev/null || true

# ---------------------------------------------------------------------------
# Lectura del fichero. Devuelve "nombre<TAB>valor" con NUL como separador para
# que los valores con saltos de linea o tabuladores no se rompan.
# ---------------------------------------------------------------------------
read_entries() {
  local key value
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%%$'\r'}"
    [[ -z "$line" ]] && continue
    [[ "${line:0:1}" == "#" ]] && continue
    [[ "$line" != *"="* ]] && continue
    key="${line%%=*}"
    value="${line#*=}"
    key="${key//[[:space:]]/}"
    [[ -z "$key" ]] && continue
    # Convencion: si el NOMBRE termina en _FILE, su valor es una ruta y el
    # contenido del fichero se guarda bajo el nombre sin el sufijo.
    # Ejemplo: VPS_SSH_KEY_FILE=/ruta/llave  ->  secret VPS_SSH_KEY.
    if [[ "$key" == *_FILE ]]; then
      local path="$value"
      path="${path#file:}"
      local real_key="${key%_FILE}"
      if [[ -f "$path" ]]; then
        value="$(cat "$path")"
        key="$real_key"
      else
        echo "AVISO: $key apunta a un fichero inexistente ($path); se omite." >&2
        continue
      fi
    else
      # Eliminar comillas dobles envolventes.
      if [[ "$value" == \"*\" && ${#value} -ge 2 ]]; then
        value="${value:1:${#value}-2}"
      fi
    fi
    printf '%s\0%s\0' "$key" "$value"
  done < "$SOURCE_FILE"
}

set_names=()
while IFS= read -r -d '' key && IFS= read -r -d '' value; do
  if [[ -n "$ONLY" && "$key" != "$ONLY" ]]; then
    continue
  fi
  if [[ -z "$value" ]]; then
    echo "  --  $key (vacio: se omite)" >&2
    continue
  fi
  set_names+=("$key")
  if [[ "$DRY_RUN" -eq 1 ]]; then
    # En dry-run solo se anuncia el nombre y el tamano, jamas el valor.
    printf '  %-34s %s\n' "$key" "($(printf '%s' "$value" | wc -c) bytes)"
    continue
  fi
  # El valor viaja por stdin: no aparece en argv, ni en el historial, ni en /proc.
  printf '%s' "$value" | gh secret set "$key" --env "$ENV_NAME" --repo parz7val/VetPlatform
  unset value
  echo "  OK  $key"
done < <(read_entries)

if [[ "$DRY_RUN" -eq 1 ]]; then
  echo
  echo "Dry-run: ${#set_names[@]} variable(s) lista(s). No se ha escrito nada."
  echo
  echo "Secretos que el pipeline espera y que NO estan en el fichero:"
  for group in "${REQUIRED_BY_FLOW[@]}"; do
    names="${group%%:*}"
    desc="${group#*:}"
    missing=()
    IFS=',' read -ra parts <<< "$names"
    for n in "${parts[@]}"; do
      found=0
      for s in "${set_names[@]}"; do
        [[ "$s" == "$n" ]] && found=1 && break
      done
      [[ "$found" -eq 0 ]] && missing+=("$n")
    done
    if [[ ${#missing[@]} -gt 0 ]]; then
      echo "  [$desc]"
      printf '      %s\n' "${missing[*]}"
    fi
  done
  exit 0
fi

echo
echo "${#set_names[@]} secret(s) configurados en el entorno '$ENV_NAME'."
