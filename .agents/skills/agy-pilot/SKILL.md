---
name: agy-pilot
description: Comprehensive orchestrator CLI and multi-sweep convergence engine for autonomous AI-assisted development, bounded-scope adversarial audits, and dual-model verification. Use whenever the user or agent needs to run automated code reviews, deep file audits, continuous sweeps, or multi-sweep security convergence audits with cumulative memory.
---

# `agy-pilot` — Orquestador de Desarrollo Asistido por IA & Motor de Convergencia

`agy-pilot` es el orquestador principal del entorno para desarrollo autónomo, auditorías adversariales multi-barrido y control de calidad asistido por LLMs.

---

## 📍 Ubicación en el Sistema

- **Directorio de código fuente:** `/home/parz7val/scripts/agy-pilot/`
- **Paquete modular SOLID:** `/home/parz7val/scripts/agy-pilot/pilot/`
- **Binario ejecutable (en `$PATH`):** `~/bin/agy-pilot` (enlace simbólico a `/home/parz7val/scripts/agy-pilot/agy-pilot`)
- **Directorio de logs:** `/home/parz7val/scripts/agy-pilot/logs/` (con fallback dinámico a `/tmp/agy_pilot_logs`)

---

## 🏛️ Filosofía y Principios Arquitectónicos

1. **La Terminal tiene el voto final (Exit Code 0 Arbiter):**
   Ninguna tarea se considera completada sin un comando de verificación en terminal (`vitest`, `tsc --noEmit`, linters, scripts) que devuelva `exit code 0`.
2. **Trazado de Fronteras y Grafo de Impacto (Scope Discovery Engine):**
   Para no dejar cuellos de botella ni puntos ciegos entre módulos, el orquestador no se limita a un filtro de texto ingenuo: **"tira del hilo"** desde los puntos de entrada (semillas) rastreando:
   - *Dependencias hacia adelante (Callees):* imports directos, helpers, servicios de dominio.
   - *Llamadores hacia atrás (Callers):* modales UI (`StoreCheckoutModal.tsx`), server actions y endpoints Next.js que invocan la ruta.
   - *Acoplamiento por Estado Compartido:* archivos que leen/escriben las mismas tablas SQL (`.from('orders')` vinculando `checkout.service.ts` con `webhooks/payments/route.ts`).
   - *Fronteras externas:* Pasarelas de pago (Stripe SDK), limitadores de tasa (Redis), proveedores de video/email.
   El resultado es un **Contrato de Alcance (`ScopeContract`)** que garantiza que el flujo transaccional completo sea auditado junto.
3. **Delimitación de Alcance por Cuadrantes (Quadrant Chunking):**
   Una vez trazado el grafo de impacto, el objetivo se subdivide en cuadrantes acotados de **~250-400 líneas** para mantener el razonamiento crítico del auditor al 100% y evitar saturación cognitiva.
4. **Memoria Acumulativa Anti-Repetición (Cumulative Memory):**
   Los barridos sucesivos ingieren un registro persistente de bugs documentados (ej: `SEC-01` a `SEC-21`). El prompt inyecta esta memoria para forzar al auditor a buscar brechas no exploradas hasta alcanzar la convergencia de 0 nuevos bugs.
5. **Especialización Dual-Modelo:**
   - **Scanner / Fixer (`flash` -> `gemini-3.8-flash-high`):** Ventana de contexto masiva, barrido exhaustivo y aplicación de parches mínimos.
   - **Verifier / Auditor (`claude` -> `claude-sonnet-4-6`):** Fiscal de seguridad implacable, **estrictamente de solo-lectura (cero código)** para descartar falsos positivos y preservar cuota.

---

## 🚀 Catálogo de Comandos

### 1. `agy-pilot test` — Auto-Auditoría del Orquestador
Ejecuta la suite interna de contratos unitarios del propio `agy-pilot` (modelos, parsers resilientes, ejecutor seguro sin `shell=True`, memoria acumulativa, particionado de cuadrantes, ScopeDiscoveryEngine: 24 contratos verificados).
```bash
agy-pilot test
```

### 2. `agy-pilot doctor` — Diagnóstico del Entorno
Verifica las dependencias del sistema operativo (`agy`, `git`, `gh`, Python >= 3.10, permisos de logs).
```bash
agy-pilot doctor [--repo .]
```

### 3. `agy-pilot converge` — Motor de Convergencia Multi-Barrido con Trazado de Fronteras
Ejecuta el bucle de convergencia continua sobre un dominio o conjunto de archivos, trazando el grafo de impacto, dividiéndolos en cuadrantes acotados e ingiriendo memoria previa para no repetir bugs ya documentados.
```bash
# Auditar pagos tirando del hilo desde el endpoint de checkout o filtrando por dominio:
agy-pilot converge \
  --repo /ruta/al/proyecto \
  --seed src/app/api/checkout/route.ts \
  --filter "checkout,payment,stripe,plan" \
  --memory-file docs/reports/INFORME_auditoria_seguridad_ecosistema_pagos.md \
  --scanner flash \
  --verifier claude \
  --quadrant-lines 350 \
  --cycles 5 \
  --clean-streak 1
```

### 4. `agy-pilot review` — Code Review Adversarial de Rama
Compara la rama actual contra una base (`main` por defecto) y somete el diff a las 4 lentes de auditoría (Casos borde, Concurrencia, Seguridad, Errores silenciosos).
```bash
agy-pilot review [--base main] [--model claude] [--ticket "Descripción del contexto"]
```

### 5. `agy-pilot audit` — Auditoría Profunda de un Archivo (Bucle de Agotamiento)
Ejecuta 4 lentes temáticas en bucle sobre un único archivo crítico hasta agotar los hallazgos.
```bash
agy-pilot audit --file src/services/checkout.service.ts [--rounds 5]
```

### 6. `agy-pilot sweep` — Barrido Continuo con Corrección Automática
Flash escanea y genera candidatos, Claude verifica falsos positivos, y Flash aplica fixes atómicos con commit git hasta alcanzar una racha limpia.
```bash
agy-pilot sweep --repo . --filter "billing" --scanner flash --verifier claude
```

### 7. `agy-pilot run` — Pipeline Integral Ticket → PR
Ejecuta el ciclo de vida completo: Auditoría de impacto → Plan de micro-tareas → Implementación atómica + auto-fix → Code review → Documentación → Draft PR.
```bash
agy-pilot run --ticket "Refactorizar pasarela de pagos para soportar 3D Secure" [--base main]
```

---

## 💻 Uso Programático desde Python para Agentes

Cualquier agente puede importar y utilizar directamente los motores de `agy-pilot` dentro de scripts o herramientas:

```python
import sys
sys.path.insert(0, "/home/parz7val/scripts/agy-pilot")

from pilot.core.scope import ScopeDiscoveryEngine
from pilot.engines.convergence import run_convergence_loop, CumulativeMemory

# Trazar el hilo desde una semilla
scope_engine = ScopeDiscoveryEngine("/home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform")
contract = scope_engine.discover_scope(["src/app/api/checkout/route.ts"])
print(f"Archivos interconectados: {len(contract.target_files)}")
print(f"Tablas compartidas: {contract.shared_tables}")

# Ejecutar bucle de convergencia sobre el grafo trazado
resultado = run_convergence_loop(
    repo="/home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform",
    seed_files=["src/app/api/checkout/route.ts"],
    memory_file="docs/reports/INFORME_auditoria_seguridad_ecosistema_pagos.md",
    scanner_model="flash",
    verifier_model="claude",
    max_lines_per_quadrant=350,
    max_cycles=3,
)

if resultado["convergencia_alcanzada"]:
    print("Convergencia total certificada con 0 nuevos bugs.")
```

---

## 🔒 Reglas para Subagentes
- Cuando delegues tareas de auditoría a subagentes, **acota siempre el alcance a un único archivo o cuadrante (< 400 líneas)**.
- Nunca envíes a Claude a escribir código; su rol es **únicamente de verificación adversarial de solo-lectura**.
- Al terminar un barrido, **mata los subagentes ociosos con `manage_subagents(Action='kill_all')`** para evitar fugas de memoria y bloqueos de locks.
