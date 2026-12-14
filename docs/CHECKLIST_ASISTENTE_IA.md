# Checklist: asistente IA de chat a la altura del feedback

Origen: feedback de la supervisora (2026-09-10) comparando el chat IA del tutor con ChatGPT.
Peticiones: que el asistente **haga preguntas** y que las respuestas sean **más fluidas**.

Diagnóstico: no es un problema de proveedor (ya se usa OpenAI). El gap está en el prompt de sistema,
en la ausencia de streaming y en respuestas largas que se cortan.

Precedencia del prompt: el valor guardado en `ai_agent.system_prompt` (panel `/admin/agent`) gana.
El código (`src/lib/ai-chat/system-prompt.ts`) solo actúa como fallback cuando el campo está vacío
y es la fuente canónica del texto que se pega en el panel.

---

## A. Prompt de sistema

- [x] Prompt por defecto en código: `src/lib/ai-chat/system-prompt.ts` (`DEFAULT_SYSTEM_PROMPT`).
- [x] Nota de interlocutor por ruta (`interlocutorNote`): tutor sin tecnicismos, veterinario en modo
      profesional (sin las restricciones de diagnóstico y dosis), admin como tutor.
- [x] Las tres rutas usan el fallback nuevo: `/api/owner/ai-chat`, `/api/vet/ai-chat`, `/api/agent/chat`.
- [x] Pegar `DEFAULT_SYSTEM_PROMPT` en `/admin/agent` > Prompt del Sistema y guardar (local y producción).
- [x] Probar en el chat del tutor las dos preguntas de la supervisora y comparar con las capturas:
      "cuál es la mejor alimentación para un cachorro" y "hola mi perro está vomitando".
      Esperado: respuesta breve, personalizada con la edad del paciente, sin listas largas,
      cierra con una o dos preguntas concretas.
- [ ] Probar en el chat del veterinario que el modo profesional no queda capado
      (puede hablar de diferenciales y dosis de referencia).
- [ ] Si el tono no convence: ajustar en `system-prompt.ts` y volver a pegar en el panel.

## B. Streaming de respuestas

- [x] Backend: `src/lib/ai-chat/stream-response.ts` y `supportsStreaming` en `src/lib/ai-provider.ts`.
- [x] Rutas `/api/owner/ai-chat` y `/api/vet/ai-chat` aceptan `stream: true` y devuelven texto
      progresivo. Sin `stream` siguen devolviendo JSON (compatibilidad con `AiAssistantWidget`
      del dashboard y `PetOverviewTab`).
- [x] `AiFloatingWidget` envía `stream: true`, pinta los fragmentos según llegan y oculta el
      indicador de "escribiendo" con el primer fragmento.
- [x] nginx gateway (`nginx.conf`): `owner/ai-chat` y `vet/ai-chat` añadidas a la location sin
      buffering. La respuesta también envía `X-Accel-Buffering: no` como red de seguridad.
- [x] Probar en local con modelo real: el texto aparece de forma progresiva, no de golpe.
      Nota: en local hace falta un Redis en `localhost:6379` (por ejemplo
      `docker run -d --name petfhans-redis-local -p 6379:6379 redis:alpine`); sin él, el limitador
      de IA es fail-closed y responde "Servicio de protección no disponible temporalmente".
- [ ] Probar en producción tras el deploy: si aparece de golpe, el proxy está bufferizando.
- [ ] Probar errores: límite 429, API key inválida, y corte de red a mitad de respuesta
      (debe mostrar lo recibido más "(La respuesta se interrumpió.)").
- [ ] Gemini no soporta streaming en `streamAIProvider`: cae a respuesta completa en un solo
      fragmento. Documentado, no bloquea.

## C. Modelo y ajustes del panel

- [ ] Revisar el modelo configurado en `/admin/agent`. Por defecto `gpt-4o`; valorar uno más
      reciente. Se cambia desde el panel, sin código.
- [ ] Temperatura 0.7 y `max_tokens` 1500 se mantienen; con el prompt nuevo las respuestas
      ya no deberían cortarse.
- [ ] Confirmar que la API key de OpenAI está activa y con saldo.

## D. Guardrails

- [ ] Revisar los mensajes enlatados de `src/lib/ai-chat/diagnosis-guardrail.ts`
      (diagnóstico y dosis) para que suenen conversacionales.
- [x] Decidir si "qué enfermedad tiene" debe seguir bloqueando antes del modelo o dejarse pasar:
      se deja pasar, el prompt nuevo prohíbe diagnósticos definitivos para tutores.

## E. Entrega

- [x] Commits en español (conventional commits): prompt, streaming y este checklist.
- [x] Push a `main` (sin PR) y deploy automático.
- [x] Pegar el prompt en el panel de **producción** (la tabla gana al código).
- [ ] Demo a la supervisora con las mismas dos preguntas de las capturas.
- [ ] Recoger feedback y cerrar o iterar.

## Seguimiento (no bloqueante, señalado por la revisión automática)

- [x] `stream-response.ts`: si el proveedor falla después de haber emitido texto, la respuesta
      queda truncada sin marcador. Emitir un aviso en línea en ese caso.
- [x] Rutas de chat: el helper `reply` queda sombreado por `const { reply }` en el bloque
      no-streaming. Renombrar para que se lea mejor.
- [x] Guardrail de diagnóstico: la ruta del tutor deja pasar la categoría `diagnosis` al modelo
      (el prompt ya prohíbe diagnósticos definitivos). Emergencia, dosis e inyección siguen bloqueando.

## Fuera de alcance

- El asistente de **voz** (recepcionista Vera, `voice-agent`) tiene su propio prompt y no está
  cubierto por este feedback. La captura de la supervisora es del chat de texto.
