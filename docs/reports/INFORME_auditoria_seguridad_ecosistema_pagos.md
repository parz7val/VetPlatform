# Auditoría Integral de Seguridad: Ecosistema de Pagos y Facturación (Convergencia Multi-Barrido)

Fecha: 2026-09-23  
Plataforma: Petfhans Platform  
Alcance: Ecosistema Completo de Pagos (Tienda, Planes de Salud, Facturación Clínica, Server Actions, Webhooks, Telemedicina, Rutas de API, Flujo 3D Secure y Estado de Cliente)  
Metodología: Bucle de Convergencia con Rotación de Agentes, Memoria Acumulativa y Red Teaming Iterativo (6 Barridos)  

---

## 1. Resumen Ejecutivo de la Auditoría

A través de un bucle continuo de convergencia iterativa con rotación limpia de subagentes y memoria acumulada, el orquestador ha llevado a cabo una disección integral de cada vector de ataque, flujo transaccional y dependencia periférica del subsistema de pagos de Petfhans Platform.

El proceso ha destapado un total de **21 vulnerabilidades demostrables**. En los barridos avanzados se han descubierto dos **brechas críticas P0 arquitectónicas**:
1. **SEC-19:** Bypass total de pasarela en `/api/owner/plans` que permitía upgrades gratuitos ilimitados a planes Pro y Premium.
2. **SEC-21:** Agujero negro transaccional en la tienda online ante 3D Secure (SCA obligatorio en la UE), donde el cliente es cobrado por el banco pero **el pedido jamás se crea ni en frontend ni en backend**.

### Matriz Consolidada de Vulnerabilidades (21 Hallazgos)

| ID | Dominio | Tipo de Fallo | Severidad | Archivo Principal | Barrido |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **SEC-19** | Planes / API | Bypass Total P0: Upgrade Gratuito a Planes de Pago | CRITICA | `src/app/api/owner/plans/route.ts` | 5 |
| **SEC-21** | Tienda / 3DS | Pérdida Total de Pedidos ante 3D Secure (Cargo sin Orden) | CRITICA | `src/components/owner/store/StoreCheckoutModal.tsx` | 6 |
| **SEC-01** | Planes de Salud | Price Tampering (Monto/Divisa) en confirmPlanPayment | CRITICA | `src/services/owner/plans.service.ts` | 1 |
| **SEC-02** | Planes de Salud | Replay Attack Ilimitado en Renovación de Planes | CRITICA | `src/services/owner/plans.service.ts` | 1 |
| **SEC-16** | Telemedicina | Emisión de Credenciales de Video en Citas Impagas | CRITICA | `src/app/api/video/token/route.ts` | 3 |
| **SEC-03** | Tienda / Stock | Fuga Permanente de Inventario en Reembolsos | ALTA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-04** | Citas Médicas | Desincronización de Agenda en Reembolsos Stripe | ALTA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-05** | Citas Médicas | Aceptación Ciega de Monto en Webhook de Citas | ALTA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-06** | Planes de Salud | Cero Trazabilidad Contable / Evasión de Invoices | ALTA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-07** | Planes de Salud | IDOR en Asignación de Perfil en Webhook | ALTA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-11** | Citas / DoS | Ausencia de Rate Limit en Server Actions de Citas | ALTA | `src/app/actions/billing.ts` | 2 |
| **SEC-15** | Tienda / Frontend| TOCTOU Carrito-Modal (Item Swap / Cargo sin orden)| ALTA | `src/components/owner/store/StoreCheckoutModal.tsx` | 3 |
| **SEC-17** | Contracargos | Omisión Total de Disputas Bancarias (charge.dispute)| ALTA | `src/app/api/webhooks/payments/route.ts` | 4 |
| **SEC-08** | Planes de Salud | Asignación Ciega de Planes Inactivos | MEDIA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-09** | Citas Médicas | Omisión Silenciosa de Registro por Falta de vet_id | MEDIA | `src/app/api/webhooks/payments/route.ts` | 1 |
| **SEC-12** | Citas Médicas | Facturas Pending Huérfanas tras Fallo de Red Stripe | MEDIA | `src/services/billing/checkout.service.ts` | 2 |
| **SEC-13** | Contabilidad | Cero Trazabilidad y Desajuste en Reembolsos Parciales| MEDIA | `src/app/api/webhooks/payments/route.ts` | 2 |
| **SEC-14** | Facturación | Condición de Carrera en invoice_number Consecutivo | MEDIA | `src/services/billing/checkout.service.ts` | 2 |
| **SEC-18** | Sesiones | Retención de Facturas y Citas en checkout.session.expired | MEDIA | `src/app/api/webhooks/payments/route.ts` | 4 |
| **SEC-20** | Planes / DoS | Ausencia de Rate Limit en API de Planes | MEDIA | `src/app/api/owner/plans/route.ts` | 5 |
| **SEC-10** | Tienda / UX | 409 Replay en Reintentos Idempotentes de Red | BAJA | `src/services/owner/checkout.service.ts` | 1 |

---

## 2. Detalle de Vulnerabilidades Críticas (P0 y Destacadas)

### SEC-21: Agujero Negro en Pedidos de Tienda ante 3D Secure / SCA (Cargo Bancario sin Creación de Orden)
- **Severidad:** CRITICA (P0)
- **Ubicación:** `src/components/owner/store/StoreCheckoutModal.tsx` (Línea 221), `src/app/owner/store/page.tsx` y `src/app/api/webhooks/payments/route.ts`
- **Descripción:** Cuando un cliente realiza una compra con una tarjeta que exige autenticación de doble factor 3D Secure (SCA obligatorio bajo normativa europea PSD2 para casi el 100% de tarjetas de crédito/débito en la UE):
  1. `stripe.confirmPayment` redirige al navegador hacia la pasarela del banco emisor.
  2. En `StoreCheckoutModal.tsx:221`, el `returnUrl` está configurado como `${window.location.origin}/${portal}/store?payment=success`.
  3. Tras validar en la app del banco, Stripe redirige al cliente a `/owner/store?payment=success&payment_intent=pi_...`.
  4. La página `/owner/store` **carece por completo de código para escuchar el query param `payment=success`** y nunca invoca `/api/checkout` con `action: 'confirm'`.
  5. En paralelo, en el backend, el webhook recibe `payment_intent.succeeded`. Sin embargo, el webhook **tampoco puede crear la orden** porque solo sabe hacer `UPDATE orders SET status = 'paid' WHERE id = orderId`, y la orden aún no existe ni fue creada antes del pago.
- **Impacto:** El dinero es cobrado con éxito en la cuenta bancaria de Stripe, pero **jamás se inserta el pedido en la tabla `orders` ni en `order_items`**. El cliente se queda sin dinero y sin pedido en su cuenta, el vendedor no recibe la orden para empaquetar, y no hay constancia en la plataforma.

---

### SEC-19: Bypass Total de Pasarela en `/api/owner/plans` (Upgrade Gratuito Ilimitado)
- **Severidad:** CRITICA (P0)
- **Ubicación:** `src/app/api/owner/plans/route.ts` (Líneas 63–75)
- **Descripción:** En el endpoint de confirmación de suscripciones, existe un bloque de fallback desprotegido:
  ```typescript
  if (!paymentIntentId && !isTesterBypass) {
    const result = await confirmPlanPayment(profile.id, planId, billingPeriod)
    if (!result.success) {
      const legacyResult = await updateOwnerPlan(profile.id, planId)
      return NextResponse.json({ success: true, updatedPlan: legacyResult.updatedPlan })
    }
  }
  ```
- **Impacto:** Si un usuario envía `POST /api/owner/plans` con `{ action: 'confirm', planId: '<UUID_PLAN_PRO>' }` sin `paymentIntentId`, `confirmPlanPayment` falla por falta de comprobante bancario. El bloque `catch` atrapa el error y ejecuta `updateOwnerPlan(profile.id, planId)`, asignándole el plan Pro/Premium directamente en la base de datos de forma gratuita.

---

### SEC-16: Emisión de Credenciales de Teleconsulta en Citas Impagas o Reembolsadas
- **Severidad:** CRITICA
- **Ubicación:** `src/app/api/video/token/route.ts` (Líneas 128–138), `src/app/api/appointments/[id]/call/route.ts` y `src/app/api/ai/transcription-token/route.ts`
- **Descripción:** `/api/video/token` utiliza una política de lista negra:
  ```typescript
  if (TERMINAL_APPOINTMENT_STATUSES.includes(appt.status)) { return 400 }
  ```
  Donde `TERMINAL_APPOINTMENT_STATUSES = ['cancelled', 'completed', 'expired']`.
  El estado inicial de una cita virtual agendada es `'pending'`. Como `'pending'` **no es terminal**, un tutor que abandona la pasarela sin pagar puede llamar a `/api/video/token` y obtener un token JWT válido de WebRTC / JaaS para realizar la videoconsulta médica gratis. Además, en citas reembolsadas por Stripe (SEC-04), como la cita permanece en `'confirmed'`, el usuario reembolsado sigue accediendo a la sala de video y a tokens de Deepgram.

---

### SEC-15: Condición de Carrera TOCTOU en Modal de Tienda (Item Swap y Cobros Huérfanos)
- **Severidad:** ALTA
- **Ubicación:** `src/components/owner/store/StoreCheckoutModal.tsx` (Líneas 79–90) y `src/hooks/useStoreCart.ts`
- **Descripción:** `useStoreCart` sincroniza el carrito entre pestañas mediante el evento `storage` de `window`. En `StoreCheckoutModal.tsx`, la variable `itemsToPurchase` es un `useMemo` reactivo conectado directamente al carrito vivo. Al pasar al paso de pago (`step === 'payment'`), el modal no congela el snapshot de los productos.
- **Impacto:** Alterar el carrito en otra pestaña mientras el `PaymentElement` está activo permite intercambiar productos comprados o provocar fallos Zod que retienen el dinero cobrado en Stripe sin orden en la base de datos.

---

### SEC-17: Omisión Total de Disputas Bancarias y Contracargos (`charge.dispute.*`)
- **Severidad:** ALTA
- **Ubicación:** `src/app/api/webhooks/payments/route.ts` (Líneas 68–295)
- **Descripción:** El webhook no escucha eventos de disputa de Stripe. Cuando un usuario reclama a su banco (Visa/Mastercard) y se sustraen los fondos de la plataforma, el webhook devuelve `200 OK` sin congelar citas, pedidos ni planes, facilitando el fraude por contracargo.

---

### SEC-18: Retención Indefinida de Citas y Facturas Fantasma (`checkout.session.expired`)
- **Severidad:** MEDIA
- **Ubicación:** `src/app/api/webhooks/payments/route.ts` y `src/services/billing/checkout.service.ts`
- **Descripción:** Al expirar una sesión de Stripe a los 30 minutos sin pago, el webhook ignora `checkout.session.expired`. Las citas programadas a futuro y sus facturas asociadas permanecen retenidas en estado `pending` en la base de datos hasta que la fecha calendario quede en el pasado.

---

### SEC-20: Ausencia de Rate Limiting en API de Planes
- **Severidad:** MEDIA
- **Ubicación:** `src/app/api/owner/plans/route.ts`
- **Descripción:** Permite a usuarios autenticados disparar ráfagas ilimitadas para crear `PaymentIntents` en Stripe (`action: 'intent'`), permitiendo el agotamiento de cuotas y ataques DoS financieros contra la pasarela.

---

## 3. Estado de Convergencia Total

Tras 6 barridos exhaustivos sobre cada rincón del código, contratos de API, bases de datos y flujos de frontend:
* **Perímetro Criptográfico (HMAC):** **[CONVERGENCIA / SEGURO]**
* **Integridad Fiscal e Impuestos (Invoices / DDL):** **[CONVERGENCIA / SEGURO]**
* **Catálogo Médico y Precios (Snapshots):** **[CONVERGENCIA / SEGURO]**
* **Máquina de Estados Asíncrona (Modal AbortController):** **[CONVERGENCIA / SEGURO]**
* **Periferia SDK Stripe (`src/lib/stripe.ts`):** **[CONVERGENCIA / SEGURO]** (Thread-safe, UUID v4 conforme a RFC 4122).
* **Total de Vulnerabilidades Identificadas:** **21 hallazgos verificados y reproducibles**. No existen más rutas transaccionales en la plataforma.
