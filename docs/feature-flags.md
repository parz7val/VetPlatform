# Feature Flags

Registro único de feature flags del proyecto. Toda flag debe estar aquí antes de usarse en el workflow de deploy.

## Convención

- **Las flags se crean SIEMPRE como *Variables* de repositorio** (Settings → Secrets and variables → Actions → Variables), nunca como Secrets.
  - Razón: las secrets no son legibles después de crearse, no dejan historial de cambios visibles, y en el workflow el fallback `vars.X || secrets.X` hace que un secret heredado con el mismo nombre active la flag sin que nadie lo sepa (incidente real: `VOICE_ASSISTANT_ENABLED`, sep-2026).
- **En el workflow, las flags se leen SOLO de `vars.`**, sin fallback a secrets.
- **Las secrets (claves API, tokens) nunca llevan nombre de flag.**
- **Cambiar el valor de una flag en producción requiere avisar al otro dev** en el PR o issue correspondiente.

## Flags activas

| Flag | Tipo | Valor actual | Default | Efecto |
|---|---|---|---|---|
| `VOICE_STACK_ENABLED` | variable | `true` | `false` | Despliega y arranca el stack de voz (LiveKit + voice agent) en el VPS. Sin esto, el bloque de variables de voz no se escribe en el `.env`. |
| `VOICE_ASSISTANT_ENABLED` | variable | `true` | `false` | Muestra el botón "Hablar" del chat y el botón flotante de micrófono en la interfaz del tutor, y habilita `/api/owner/voice/token`. Ojo: mientras la base de conocimiento esté vacía, toda consulta clínica responde con el mensaje de abstención — considerar `false` si eso molesta a los usuarios. |
| `VOICE_SCHEDULING_MODE` | variable | `simulated` | `off` | Modo de agendamiento por voz. `simulated` confirma citas que NO existen en la BD (solo para demos). `off` deshabilita `agendarCita`. |
| `VOICE_PUBLIC_URL` | variable | `wss://voice.petfhans.com` | — | URL pública del servidor LiveKit (wss) usada por `NEXT_PUBLIC_LIVEKIT_URL`. |

## Deuda conocida

- `VOICE_TTS_PROVIDER` e `INWORLD_VOICE_ID` siguen como secrets porque son config del voice agent, no flags booleanas. Si se quieren migrar a variables, crear la variable ANTES de quitar el fallback en el workflow.
