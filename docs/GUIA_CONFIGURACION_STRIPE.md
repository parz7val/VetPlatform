# Guía Completa de Configuración e Integración de Stripe — PetFhans Platform

> Documento oficial de arquitectura, configuración paso a paso, políticas financieras, eventos de webhooks y gestión de pagos para la plataforma **PetFhans**.

---

## 1. Visión General de la Arquitectura de Pagos

El módulo financiero de PetFhans maneja cuatro flujos clave:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                   PETFHANS PLATFORM                                    │
│                                                                                        │
│  1. Agendado de Citas (Tutores)       ─► Retención / Cobro Directo                        │
│  2. Comisión & Transferencia (Vets)   ─► Stripe Connect (Express Accounts)             │
│  3. Suscripciones & Planes (Vets)     ─► Stripe Billing (Suscripciones Recurrentes)   │
│  4. Políticas de Cancelación          ─► Liberación de Pre-autorización / Reembolsos  │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

### Principios de Seguridad e Integridad Aplicados
- **Patrón BFF (Backend-For-Frontend):** Los componentes de UI en el cliente nunca invocan la API de Stripe ni la base de datos directamente. Todo se gestiona en Server Actions y Route Handlers que delegan la lógica a [`src/services/billing.ts`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/billing.ts).
- **Anti-Tampering:** El monto de cobro SIEMPRE se recalcula server-side a partir del snapshot de la base de datos, nunca desde el cliente.
- **Anti-BOLA / IDOR:** Verificación estricta de propiedad de citas (`owner_id`) y pertenencia a veterinarios (`vet_id`) en cada transacción.
- **Anti Double-Spending:** Identificadores de idempotencia obligatorios (`idempotency_key`) en cada pago.
- **Verificación HMAC:** Firma criptográfica de webhooks (`stripe-signature`) usando `STRIPE_WEBHOOK_SECRET`.

---

## 2. Variables de Entorno y Claves de API

Para conectar la plataforma con Stripe, se requieren 4 variables configuradas en tu archivo `.env.local` (desarrollo) o en el panel de variables de tu servidor de producción (Vercel, VPS, Docker):

| Variable de Entorno | Ámbito | Tipo | Descripción | Ejemplo |
| :--- | :--- | :--- | :--- | :--- |
| `STRIPE_SECRET_KEY` | Backend (Servidor) | String | Clave secreta privada para ejecutar transacciones, capturas y reembolsos. | `sk_test_51...` / `sk_live_...` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Frontend (Cliente) | String | Clave pública para inicializar Stripe Elements y formularios seguros. | `pk_test_51...` / `pk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | Backend (Servidor) | String | Secreto para verificar la firma HMAC de webhooks en `/api/webhooks/payments`. | `whsec_...` |
| `STRIPE_CURRENCY` | Backend (Servidor) | String | Código de moneda en formato ISO 4217 (defecto en sistema: `EUR`). | `EUR`, `USD`, `CLP`, `MXN` |

> [!IMPORTANT]
> **Modo Sandbox vs Modo Live:**
> En desarrollo, las claves empiezan con `pk_test_` y `sk_test_`. Al pasar a producción, activa el interruptor de cuenta activa ("Live account") en el Dashboard de Stripe para obtener claves `pk_live_` y `sk_live_`.

---

> **Estado de Implementación en Código:** Actualmente el sistema procesa los pagos de agendamiento mediante cobro directo centralizado con **Stripe Checkout Sessions** (`mode: 'payment'`) implementado en `src/services/billing.ts`. Las secciones siguientes sobre **Stripe Connect Express** (división automatizada de transferencias con `application_fee_amount`) y **Pre-autorizaciones con retención manual** (`capture_method: 'manual'`) corresponden a la especificación de la fase Marketplace (Brecha 5 de arquitectura), no activas en el flujo actual.

## 3. Configuración Paso a Paso en el Dashboard de Stripe

### Paso 3.1: Creación de Cuenta y Entorno Sandbox
1. Ingresa a [dashboard.stripe.com](https://dashboard.stripe.com).
2. Asegúrate de estar en el modo de pruebas (**Sandbox / Test mode**).
3. Dirígete a **`Developers > API keys`** (Desarrolladores > Claves de API).
4. Copia tu `Publishable key` (`pk_test_...`) y haz clic en **Reveal secret key** para copiar tu `Secret key` (`sk_test_...`).

---

### Paso 3.2: Configuración de Planes y Suscripciones (Stripe Billing)
Para cobrar suscripciones mensuales/anuales a Veterinarios o Clínicas por uso de la plataforma:
1. En el menú lateral, ve a **`Product catalog`** (Catálogo de productos).
2. Haz clic en **`+ Add product`** (Agregar producto).
3. Configura los detalles:
   - **Nombre:** Ej. `Plan Veterinario Pro`
   - **Descripción:** `Acceso completo a la plataforma PetFhans, ficha médica e IA`
   - **Pricing model:** `Recurring` (Recurrente)
   - **Billing period:** `Monthly` (Mensual) o `Yearly` (Anual)
   - **Price:** Ej. `29.99` EUR
4. Guarda el producto.
5. Copia el **Price ID** (`price_1N...`). Este identificador se guarda en la tabla de planes en Supabase para vincular el formulario de pago del frontend.

---

### Paso 3.3: Configuración de Stripe Connect (Comisiones a Veterinarios)
PetFhans actúa como un Marketplace donde los tutores pagan a la plataforma y la plataforma liquida los honorarios netos a los veterinarios:
1. En la barra lateral, haz clic en **`... More > Connect`** (o busca **Connect**).
2. Selecciona **Activar Connect** en la plataforma.
3. Selecciona el tipo de integración **Express Accounts**:
   - Los veterinarios completan su onboarding bancario y KYC (verificación de identidad) directamente en las pantallas seguras de Stripe.
   - En cada pago de cita, la plataforma incluye el parámetro `application_fee_amount` (ejemplo: 10% del total de la cita).
   - El 90% restante se transfiere automáticamente a la cuenta bancaria del veterinario tras la cita.

---

### Paso 3.4: Configuración de Webhooks
Los webhooks permiten a PetFhans reaccionar en tiempo real cuando un pago es aprobado, retenido o devuelto.

#### A. Entorno de Desarrollo Local (vía Stripe CLI)
1. Instala Stripe CLI e inicia sesión:
   ```bash
   stripe login
   ```
2. Inicia el túnel de reenvío de webhooks hacia tu backend de Next.js:
   ```bash
   stripe listen --forward-to localhost:3000/api/webhooks/payments
   ```
3. Copia el secreto de firma generado en la consola (`whsec_...`) y colócalo en `STRIPE_WEBHOOK_SECRET`.

#### B. Entorno de Producción / Staging (Servidor público)
1. En el Dashboard de Stripe, ve a **`Developers > Webhooks`**.
2. Haz clic en **`+ Add destination`** y selecciona **Webhook endpoint**.
3. En **Alcance del destino**, deja seleccionado **`Tu cuenta`**.
4. En **URL del destino**, ingresa la URL de tu API:
   `https://tu-servidor.com/api/webhooks/payments`
5. Selecciona la lista de eventos obligatorios y recomendados (ver Sección 5).
6. Guarda el endpoint y copia el valor de **Signing secret** (`whsec_...`).

---

## 4. Retención de Fondos (Pre-autorización / Manual Capture)

Para proteger al tutor y al veterinario antes de la cita, se utiliza la **Pre-autorización (Hold de fondos)**:

```
[Tutor Agenda Cita] ──► PaymentIntent(capture_method='manual') ──► Fondos Congelados en Tarjeta
                                                                               │
       ┌───────────────────────────────────────────────────────────────────────┴───────────────────────────────────────┐
       ▼                                                                                                               ▼
[Cita Realizada Exitosamente]                                                                        [Cita Cancelada a Tiempo]
       │                                                                                                               │
       ▼                                                                                                               ▼
stripe.paymentIntents.capture(id)                                                                    stripe.paymentIntents.cancel(id)
       │                                                                                                               │
       ▼                                                                                                               ▼
Cobro Definitivo Ejecutado                                                                           Fondos Liberados (Sin Comisiones)
```

1. **Al reservar la cita:** Se genera un `PaymentIntent` con el parámetro:
   ```typescript
   capture_method: 'manual'
   ```
   Esto congela el saldo en la tarjeta del tutor por hasta 7 días sin cobrarlo aún.
2. **Al finalizar la cita médica:** El sistema o el veterinario ejecutan la captura:
   ```typescript
   await stripe.paymentIntents.capture(paymentIntentId);
   ```
3. **Si el tutor cancela la cita respetando la política:** Se libera la pre-autorización:
   ```typescript
   await stripe.paymentIntents.cancel(paymentIntentId);
   ```
   *Ventaja:* Al cancelar una pre-autorización, ni el tutor ni PetFhans pagan comisiones bancarias por procesamiento de devolución.

---

## 5. Políticas de Cancelación y Reembolsos

PetFhans soporta 4 políticas de cancelación configurables por servicio médico:

| Política | Regla de Reembolso | Comportamiento en Stripe |
| :--- | :--- | :--- |
| **`2h`** | Cancelación > 2 horas antes de la cita $\rightarrow$ Reembolso 100% | Si está retenido: `cancel()`. Si se capturó: `refunds.create()`. |
| **`8h`** | Cancelación > 8 horas antes de la cita $\rightarrow$ Reembolso 100% | Si está retenido: `cancel()`. Si se capturó: `refunds.create()`. |
| **`24h`** | Cancelación > 24 horas antes de la cita $\rightarrow$ Reembolso 100% | Si está retenido: `cancel()`. Si se capturó: `refunds.create()`. |
| **`never`** | No admite reembolsos sin importar la anticipación | No se ejecuta reembolso. El dinero se procesa al veterinario/plataforma. |

### Lógica de Ejecución en Backend
La función [`processRefundPolicy`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/billing.ts) calcula la diferencia entre la fecha actual (`now`) y la hora programada de la cita (`appointment_date + start_time`).
- Si califica para reembolso y el pago está en estado `completed`:
  ```typescript
  const refund = await stripe.refunds.create({
    payment_intent: gatewayReferenceId,
    reason: 'requested_by_customer'
  });
  ```
- El webhook `charge.refunded` recibe el evento y actualiza en Supabase el estado de `payments` e `invoices` a `'refunded'`.

---

## 6. Catálogo Completo de Eventos de Webhooks

A continuación se detallan los eventos configurados en el endpoint `/api/webhooks/payments`:

| Evento | Módulo | Acción en PetFhans |
| :--- | :--- | :--- |
| **`checkout.session.completed`** | Agendado / Checkout | Cambia el estado de la cita a `'confirmed'`, marca la factura como `'paid'` e inserta el pago. |
| **`payment_intent.succeeded`** | Cobros Directos | Confirma la reserva de la cita y concilia el pago en la BD. |
| **`payment_intent.amount_capturable_updated`** | Pre-autorización | Notifica que los fondos del tutor quedaron **retenidos/congelados** con éxito. |
| **`payment_intent.payment_failed`** | Cobros Directos | Notifica fallo en la tarjeta; la cita permanece en estado `'pending_payment'`. |
| **`payment_intent.canceled`** | Cancelaciones | Marca el intento de pago como cancelado tras liberar los fondos del tutor. |
| **`charge.refunded`** | Reembolsos | Actualiza el registro de pago e invoice a estado `'refunded'`. |
| **`customer.subscription.created`** | Suscripciones (Vets) | Activa el plan contratado por el veterinario en su perfil. |
| **`customer.subscription.updated`** | Suscripciones (Vets) | Actualiza cambios de categoría de plan o renovación. |
| **`customer.subscription.deleted`** | Suscripciones (Vets) | Suspende o degrada el plan del veterinario tras vencimiento o falta de pago. |
| **`invoice.payment_succeeded`** | Suscripciones (Vets) | Registra la factura de renovación del plan mensual/anual. |
| **`invoice.payment_failed`** | Suscripciones (Vets) | Envía notificación de cobro fallido para que el vet actualice su tarjeta. |
| **`account.updated`** | Stripe Connect | Actualiza el estado de verificación KYC e IBAN del perfil del veterinario. |

---

## 7. Pruebas y Verificación

### Tarjetas de Prueba Oficiales de Stripe
En el modo Sandbox, utiliza las siguientes tarjetas para simular escenarios reales:

- **Pago Exitoso Standard:** `4242 4242 4242 4242` (Cualquier fecha futura, CVC `123`)
- **Tarjeta Invalida / Rechazada:** `4000 0000 0000 0002`
- **Autenticación 3D Secure (3DS):** `4000 0002 0000 3155`

### Modo Tester / Bypass Interno
PetFhans incluye una bandera de pruebas interna (`is_tester = true` o citas de costo `0.00`).
- Si un usuario tiene la bandera tester activa, el servicio [`processCheckout`](file:///home/parz7val/Documents/01_Proyectos_y_Codigo/Desarrollo_Web_y_Apps/petfhans-platform/src/services/billing.ts) omite la llamada remota a Stripe y procesa la cita directamente como confirmada para acelerar las pruebas de desarrollo sin consumir la API.
