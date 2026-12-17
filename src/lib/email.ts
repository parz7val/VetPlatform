import { Resend } from 'resend'
import { formatDate } from '@/lib/utils/date'
import { escapeHtml, sanitizeEmailHref } from '@/lib/security/url-safety'

const stripHeaderNewlines = (val: string) => val.replace(/[\r\n]+/g, ' ').trim()

const FROM = process.env.EMAIL_FROM ?? 'VetPlatform <onboarding@resend.dev>'
const SUPPORT_TO = process.env.SUPPORT_EMAIL ?? 'soporte@example.com'

let resendClient: Resend | null = null
let resendInitialized = false

export function resend() {
  if (!resendInitialized) {
    resendInitialized = true
    const apiKey = process.env.RESEND_API_KEY
    if (!apiKey) {
      console.error('[email.ts] Missing RESEND_API_KEY. Emails will not be sent.')
    } else {
      try {
        resendClient = new Resend(apiKey)
      } catch (err) {
        console.error('[email.ts] Error initializing Resend:', err)
      }
    }
  }

  return {
    emails: {
      send: async (payload: any) => {
        if (!resendClient) {
          console.error('[email.ts] Email not sent (no client):', payload.subject)
          return { data: null, error: { message: 'Missing API Key', name: 'Error' } }
        }
        try {
          const response = await resendClient.emails.send(payload)
          if (response.error) {
            console.error('[email.ts] Resend API Error:', response.error)
          }
          return response
        } catch (error) {
          console.error('[email.ts] Unexpected error sending email:', error)
          return { data: null, error }
        }
      }
    }
  } as unknown as Resend
}

// =============================================
// Email: Invitación a tutor de mascota
// =============================================
export async function sendInvitationEmail({
  to,
  clinicName,
  petName,
  role,
  inviteLink,
  expiresAt,
  pinCode,
}: {
  to: string
  clinicName: string
  petName?: string
  role: string
  inviteLink: string
  expiresAt: string
  pinCode: string
}) {
  const roleLabel: Record<string, string> = {
    pet_owner:    'tutor de mascota',
    veterinarian: 'veterinario',
    
  }

  const safeClinicName = escapeHtml(clinicName)
  const safePetName = petName ? escapeHtml(petName) : ''
  const safePinCode = escapeHtml(pinCode)
  const safeInviteHref = sanitizeEmailHref(inviteLink)
  const safeInviteText = escapeHtml(inviteLink)

  const subject = stripHeaderNewlines(
    petName
      ? `${clinicName} te invita a ver el perfil de ${petName} 🐾`
      : `${clinicName} te invita a unirte como ${roleLabel[role] ?? role}`
  )

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; padding: 0; background: #f7f6f4; font-family: 'Helvetica Neue', Arial, sans-serif; }
    .wrapper { max-width: 560px; margin: 40px auto; padding: 0 20px; }
    .card { background: #ffffff; border-radius: 16px; padding: 40px; border: 1px solid #ebebeb; }
    .logo { text-align: center; margin-bottom: 32px; }
    .logo-icon { display: inline-flex; align-items: center; justify-content: center; width: 56px; height: 56px; background: #fff0f0; border-radius: 16px; font-size: 28px; }
    .logo-name { display: block; font-size: 20px; font-weight: 700; color: #1a1a1a; margin-top: 8px; }
    h1 { font-size: 22px; font-weight: 700; color: #1a1a1a; margin: 0 0 12px; }
    p { font-size: 15px; color: #555; line-height: 1.6; margin: 0 0 20px; }
    .pet-badge { display: inline-block; background: #fff0f0; color: #3ba99c; font-size: 13px; font-weight: 600; padding: 6px 14px; border-radius: 20px; margin-bottom: 24px; }
    .pin-box { text-align: center; background: #fff0f0; border-radius: 16px; padding: 24px 20px; margin: 24px 0; }
    .pin { font-size: 44px; font-weight: 800; letter-spacing: 10px; color: #3ba99c; font-family: 'Courier New', monospace; display: block; }
    .pin-label { font-size: 12px; color: #aaa; margin-top: 8px; }
    .btn { display: block; text-align: center; background: #3ba99c; color: #ffffff !important; text-decoration: none; font-weight: 700; font-size: 15px; padding: 16px 32px; border-radius: 12px; margin: 28px 0; }
    .btn:hover { background: #21897e; }
    .link-box { background: #f7f6f4; border-radius: 10px; padding: 12px 16px; font-size: 12px; color: #888; word-break: break-all; margin-bottom: 24px; }
    .footer { text-align: center; font-size: 12px; color: #aaa; margin-top: 32px; }
    .divider { border: none; border-top: 1px solid #ebebeb; margin: 28px 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="logo">
        <span class="logo-icon">🐾</span>
        <span class="logo-name">VetPlatform</span>
      </div>

      <h1>¡Te han invitado a VetPlatform!</h1>
      <p><strong>${safeClinicName}</strong> te ha enviado una invitación para acceder a la plataforma veterinaria.</p>

      ${safePetName ? `<span class="pet-badge">🐾 ${safePetName}</span>` : ''}

      <p>Con tu acceso podrás:</p>
      <ul style="color:#555; font-size:15px; line-height:2;">
        ${role === 'pet_owner' ? `
          <li>Ver el Historial clínico de tu mascota</li>
          <li>Registrar hábitos de alimentación y ejercicio</li>
          <li>Recibir recordatorios de próximas visitas</li>
        ` : `
          <li>Gestionar fichas y consultas clínicas</li>
          <li>Acceder al Historial clínico de pacientes</li>
          <li>Usar la IA clínica para análisis de casos</li>
        `}
      </ul>

      <div class="pin-box">
        <span class="pin">${safePinCode}</span>
        <p class="pin-label">Código de acceso · necesitarás este código al abrir el enlace</p>
      </div>

      <a href="${safeInviteHref}" class="btn">Aceptar invitación →</a>

      <hr class="divider">

      <p style="font-size:13px; color:#888;">Si el botón no funciona, copia este link:</p>
      <div class="link-box">${safeInviteText}</div>

      <p style="font-size:12px; color:#aaa;">
        Este link expira el ${formatDate(expiresAt, 'long') || 'próximamente'}.
      </p>
    </div>
    <div class="footer">
      © ${new Date().getFullYear()} VetPlatform · Plataforma veterinaria
    </div>
  </div>
</body>
</html>`

  return resend().emails.send({ from: FROM, to, subject, html })
}

// =============================================
// Email: Código OTP de verificación (registro propio)
// =============================================
export async function sendOtpEmail({
  to,
  name,
  code,
}: {
  to: string
  name: string
  code: string
}) {
  const firstName = escapeHtml(name ? name.split(' ')[0] : 'Hola')
  const safeCode = escapeHtml(code)

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; padding: 0; background: #f7f6f4; font-family: 'Helvetica Neue', Arial, sans-serif; }
    .wrapper { max-width: 480px; margin: 40px auto; padding: 0 20px; }
    .card { background: #ffffff; border-radius: 16px; padding: 40px; border: 1px solid #ebebeb; }
    .logo { text-align: center; margin-bottom: 28px; }
    .logo-name { font-size: 20px; font-weight: 700; color: #1a1a1a; }
    h1 { font-size: 20px; font-weight: 700; color: #1a1a1a; margin: 0 0 8px; }
    p { font-size: 15px; color: #555; line-height: 1.6; margin: 0 0 16px; }
    .code-box { text-align: center; background: #fff0f0; border-radius: 16px; padding: 28px 20px; margin: 24px 0; }
    .code { font-size: 48px; font-weight: 800; letter-spacing: 10px; color: #3ba99c; font-family: 'Courier New', monospace; display: block; }
    .code-label { font-size: 12px; color: #aaa; margin-top: 8px; }
    .footer { text-align: center; font-size: 12px; color: #aaa; margin-top: 28px; }
    .divider { border: none; border-top: 1px solid #ebebeb; margin: 24px 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="logo">
        <span style="font-size:32px;">🐾</span>
        <span class="logo-name" style="display:block; margin-top:4px;">VetPlatform</span>
      </div>

      <h1>¡Hola, ${firstName}!</h1>
      <p>Usa este código para verificar tu cuenta. Es válido por <strong>15 minutos</strong>.</p>

      <div class="code-box">
        <span class="code">${safeCode}</span>
        <p class="code-label">Código de verificación · válido 15 min</p>
      </div>

      <hr class="divider">
      <p style="font-size:13px; color:#aaa;">Si no creaste esta cuenta en VetPlatform, ignora este email.</p>
    </div>
    <div class="footer">© ${new Date().getFullYear()} VetPlatform · Plataforma veterinaria</div>
  </div>
</body>
</html>`

  return resend().emails.send({
    from: FROM,
    to,
    subject: `${code} es tu código de VetPlatform`,
    html,
  })
}

// =============================================
// Email: Bienvenida (invitación aceptada)
// =============================================
// =============================================
// Email: Notificación a soporte de nueva solicitud
// =============================================
export async function sendSupportRequestEmail({
  type,
  subject,
  message,
  fromName,
  fromEmail,
  contactPhone,
  clinicName,
}: {
  type: 'clinic_creation' | 'general'
  subject: string
  message: string
  fromName: string
  fromEmail: string
  contactPhone?: string
  clinicName?: string
}) {
  const typeLabel = type === 'clinic_creation'
    ? 'Solicitud de creación de clínica'
    : 'Consulta general'
  const safeFromName = escapeHtml(fromName)
  const safeFromEmail = escapeHtml(fromEmail)
  const safeContactPhone = contactPhone ? escapeHtml(contactPhone) : ''
  const safeClinicName = clinicName ? escapeHtml(clinicName) : ''
  const safeSubject = escapeHtml(subject)
  const safeMessage = escapeHtml(message)

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"></head>
<body style="margin:0;background:#f7f6f4;font-family:Arial,sans-serif;padding:40px 20px;">
  <div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #ebebeb;padding:32px;">
    <h1 style="font-size:18px;color:#1a1a1a;margin:0 0 4px;">Nueva solicitud de soporte</h1>
    <p style="font-size:13px;color:#888;margin:0 0 20px;">${typeLabel}</p>

    <div style="background:#fff0f0;border-radius:12px;padding:16px 18px;margin-bottom:20px;">
      <p style="margin:0;font-size:13px;color:#666;">De</p>
      <p style="margin:2px 0 0;font-size:15px;color:#1a1a1a;font-weight:600;">${safeFromName}</p>
      <p style="margin:2px 0 0;font-size:13px;color:#666;">${safeFromEmail}${safeContactPhone ? ` · ${safeContactPhone}` : ''}</p>
      ${safeClinicName ? `<p style="margin:8px 0 0;font-size:13px;color:#666;">Clínica propuesta: <strong>${safeClinicName}</strong></p>` : ''}
    </div>

    <p style="font-size:13px;color:#888;margin:0 0 4px;">Asunto</p>
    <p style="font-size:15px;color:#1a1a1a;font-weight:600;margin:0 0 16px;">${safeSubject}</p>

    <p style="font-size:13px;color:#888;margin:0 0 4px;">Mensaje</p>
    <p style="font-size:14px;color:#333;line-height:1.6;margin:0;white-space:pre-wrap;">${safeMessage}</p>

    <hr style="border:none;border-top:1px solid #ebebeb;margin:24px 0;">
    <p style="font-size:12px;color:#aaa;margin:0;">Revisa esta solicitud en el panel de admin.</p>
  </div>
</body>
</html>`

  return resend().emails.send({
    from: FROM,
    to: SUPPORT_TO,
    replyTo: fromEmail,
    subject: stripHeaderNewlines(`[Soporte] ${typeLabel}: ${subject}`),
    html,
  })
}

// =============================================
// Email: Confirmación al usuario que envió la solicitud
// =============================================
export async function sendSupportRequestConfirmationEmail({
  to,
  name,
  type,
}: {
  to: string
  name: string
  type: 'clinic_creation' | 'general'
}) {
  const firstName = escapeHtml(name ? name.split(' ')[0] : 'Hola')
  const isClinic = type === 'clinic_creation'

  const html = `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"></head>
<body style="margin:0;background:#f7f6f4;font-family:Arial,sans-serif;padding:40px 20px;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #ebebeb;padding:36px;">
    <div style="text-align:center;margin-bottom:24px;">
      <span style="font-size:36px;">📨</span>
      <p style="font-size:16px;font-weight:700;color:#1a1a1a;margin:8px 0 0;">VetPlatform</p>
    </div>

    <h1 style="font-size:20px;color:#1a1a1a;margin:0 0 12px;">¡Hola, ${firstName}!</h1>
    <p style="font-size:15px;color:#555;line-height:1.6;margin:0 0 16px;">
      Recibimos tu solicitud de ${isClinic ? '<strong>creación de clínica y asignación como administrador veterinario</strong>' : 'soporte'}.
    </p>
    ${isClinic ? `
    <p style="font-size:15px;color:#555;line-height:1.6;margin:0 0 16px;">
      Para proteger a los tutores y mascotas, nuestro equipo verifica cada clínica y veterinario antes de activar la cuenta. Te contactaremos por email en las próximas 48 horas para validar la documentación.
    </p>` : `
    <p style="font-size:15px;color:#555;line-height:1.6;margin:0 0 16px;">
      Te responderemos lo antes posible al email asociado a tu cuenta.
    </p>`}
    <p style="font-size:13px;color:#888;margin:16px 0 0;">Gracias por confiar en VetPlatform.</p>
  </div>
</body>
</html>`

  return resend().emails.send({
    from: FROM,
    to,
    subject: isClinic
      ? 'Recibimos tu solicitud de verificación de clínica'
      : 'Recibimos tu consulta de soporte',
    html,
  })
}

// =============================================
// Email: Nuevo mensaje al owner desde la clínica
// =============================================
export async function sendNewMessageToOwnerEmail({
  to,
  ownerName,
  clinicName,
  petName,
  subject,
  preview,
  threadUrl,
}: {
  to: string
  ownerName: string
  clinicName: string
  petName?: string
  subject: string
  preview: string
  threadUrl: string
}) {
  const firstName = escapeHtml(ownerName ? ownerName.split(' ')[0] : 'Hola')
  const safeClinicName = escapeHtml(clinicName)
  const safeSubject = escapeHtml(subject)
  const safePetName = petName ? escapeHtml(petName) : ''
  const safePreview = escapeHtml(preview)
  const safeThreadHref = sanitizeEmailHref(threadUrl)

  return resend().emails.send({
    from: FROM,
    to,
    subject: stripHeaderNewlines(`${clinicName} te envió un mensaje`),
    html: `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8">
<style>
  body { margin:0; background:#f7f6f4; font-family:'Helvetica Neue',Arial,sans-serif; }
  .wrap { max-width:520px; margin:40px auto; padding:0 20px; }
  .card { background:#fff; border-radius:16px; padding:36px; border:1px solid #ebebeb; }
  h1 { font-size:20px; color:#1a1a1a; margin:0 0 12px; }
  p { font-size:15px; color:#555; line-height:1.6; margin:0 0 16px; }
  .preview { background:#f7f6f4; border-radius:10px; padding:14px 16px; font-size:14px; color:#444; margin:20px 0; border-left:3px solid #3ba99c; }
  .btn { display:block; text-align:center; background:#3ba99c; color:#fff !important; text-decoration:none; font-weight:700; font-size:15px; padding:16px; border-radius:12px; margin:24px 0 8px; }
  .footer { text-align:center; font-size:12px; color:#aaa; margin-top:24px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div style="text-align:center;margin-bottom:24px;font-size:36px;">💬</div>
    <h1>Hola ${firstName}, tienes un mensaje nuevo</h1>
    <p><strong>${safeClinicName}</strong> respondió en el hilo <em>"${safeSubject}"</em>${safePetName ? ` sobre <strong>${safePetName}</strong>` : ''}.</p>
    <div class="preview">${safePreview}${preview.length >= 200 ? '…' : ''}</div>
    <a href="${safeThreadHref}" class="btn">Ver mensaje →</a>
    <p style="font-size:12px;color:#aaa;text-align:center;">VetPlatform · Plataforma veterinaria</p>
  </div>
  <div class="footer">© ${new Date().getFullYear()} VetPlatform</div>
</div>
</body>
</html>`,
  })
}

// =============================================
// Email: Nuevo mensaje a la clínica desde el owner
// =============================================
export async function sendNewMessageToClinicEmail({
  to,
  ownerName,
  clinicName,
  petName,
  subject,
  preview,
  threadUrl,
}: {
  to: string
  ownerName: string
  clinicName: string
  petName?: string
  subject: string
  preview: string
  threadUrl: string
}) {
  const safeOwnerName = escapeHtml(ownerName || 'Tutor')
  const safeClinicName = escapeHtml(clinicName)
  const safeSubject = escapeHtml(subject)
  const safePetName = petName ? escapeHtml(petName) : ''
  const safePreview = escapeHtml(preview)
  const safeThreadHref = sanitizeEmailHref(threadUrl)

  return resend().emails.send({
    from: FROM,
    to,
    subject: stripHeaderNewlines(`${ownerName || 'Tutor'} te envió un mensaje`),
    html: `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8">
<style>
  body { margin:0; background:#f7f6f4; font-family:'Helvetica Neue',Arial,sans-serif; }
  .wrap { max-width:520px; margin:40px auto; padding:0 20px; }
  .card { background:#fff; border-radius:16px; padding:36px; border:1px solid #ebebeb; }
  h1 { font-size:20px; color:#1a1a1a; margin:0 0 12px; }
  p { font-size:15px; color:#555; line-height:1.6; margin:0 0 16px; }
  .preview { background:#f7f6f4; border-radius:10px; padding:14px 16px; font-size:14px; color:#444; margin:20px 0; border-left:3px solid #6366f1; }
  .btn { display:block; text-align:center; background:#6366f1; color:#fff !important; text-decoration:none; font-weight:700; font-size:15px; padding:16px; border-radius:12px; margin:24px 0 8px; }
  .footer { text-align:center; font-size:12px; color:#aaa; margin-top:24px; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <div style="text-align:center;margin-bottom:24px;font-size:36px;">💬</div>
    <h1>Mensaje nuevo en ${safeClinicName}</h1>
    <p><strong>${safeOwnerName}</strong> envió un mensaje en el hilo <em>"${safeSubject}"</em>${safePetName ? ` sobre <strong>${safePetName}</strong>` : ''}.</p>
    <div class="preview">${safePreview}${preview.length >= 200 ? '…' : ''}</div>
    <a href="${safeThreadHref}" class="btn">Ver mensaje →</a>
    <p style="font-size:12px;color:#aaa;text-align:center;">VetPlatform · Plataforma veterinaria</p>
  </div>
  <div class="footer">© ${new Date().getFullYear()} VetPlatform</div>
</div>
</body>
</html>`,
  })
}

export async function sendWelcomeEmail({
  to,
  name,
  clinicName,
  loginUrl,
}: {
  to: string
  name: string
  clinicName: string
  loginUrl: string
}) {
  const safeName = escapeHtml(name || 'Hola')
  const safeClinicName = escapeHtml(clinicName)
  const safeLoginHref = sanitizeEmailHref(loginUrl)

  return resend().emails.send({
    from: FROM,
    to,
    subject: stripHeaderNewlines(`¡Bienvenido/a a ${clinicName}! 🐾`),
    html: `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <style>
    body { margin: 0; background: #f7f6f4; font-family: Arial, sans-serif; }
    .wrapper { max-width: 560px; margin: 40px auto; padding: 0 20px; }
    .card { background: #fff; border-radius: 16px; padding: 40px; border: 1px solid #ebebeb; }
    h1 { color: #1a1a1a; font-size: 22px; }
    p { color: #555; font-size: 15px; line-height: 1.6; }
    .btn { display: block; text-align: center; background: #3ba99c; color: #fff !important; text-decoration: none; font-weight: 700; padding: 16px; border-radius: 12px; margin: 28px 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div style="text-align:center; margin-bottom:24px; font-size:40px;">🎉</div>
      <h1>¡Hola ${safeName}!</h1>
      <p>Ya eres parte de <strong>${safeClinicName}</strong> en VetPlatform. Tu cuenta está lista.</p>
      <a href="${safeLoginHref}" class="btn">Ir a mi cuenta →</a>
      <p style="font-size:13px; color:#aaa;">Si no esperabas este email, ignóralo.</p>
    </div>
  </div>
</body>
</html>`,
  })
}

export async function sendRemovedFromClinicEmail({
  to, ownerName, clinicName,
}: { to: string; ownerName: string; clinicName: string }) {
  const safeOwnerName = escapeHtml(ownerName || 'Hola')
  const safeClinicName = escapeHtml(clinicName)
  const directoryHref = sanitizeEmailHref(`${process.env.NEXT_PUBLIC_APP_URL ?? 'https://example.com'}/directorio`)

  return resend().emails.send({
    from: FROM,
    to,
    subject: stripHeaderNewlines(`Tu vinculación con ${clinicName} ha finalizado`),
    html: `
<!DOCTYPE html>
<html lang="es">
<head><meta charset="UTF-8"></head>
<body style="margin:0;background:#f7f6f4;font-family:'Helvetica Neue',Arial,sans-serif;padding:40px 20px;">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;border:1px solid #ebebeb;padding:36px;">
    <div style="text-align:center;margin-bottom:24px;font-size:36px;">🐾</div>
    <h1 style="font-size:20px;color:#1a1a1a;margin:0 0 12px;">Hola ${safeOwnerName},</h1>
    <p style="font-size:15px;color:#555;line-height:1.6;margin:0 0 16px;">
      Tu vinculación con <strong>${safeClinicName}</strong> ha finalizado.
      Tus datos y el historial de tus mascotas permanecen seguros en VetPlatform.
    </p>
    <p style="font-size:15px;color:#555;line-height:1.6;margin:0 0 16px;">
      Puedes encontrar otras clínicas en el <a href="${directoryHref}" style="color:#3ba99c;">directorio de VetPlatform</a>.
    </p>
    <p style="font-size:12px;color:#aaa;margin:16px 0 0;">Gracias por confiar en VetPlatform.</p>
  </div>
</body>
</html>`,
  }).catch((err: unknown) => {
    console.error('[sendRemovedFromClinicEmail]', err instanceof Error ? err.message : err)
  })
}

// =============================================
// Email: Código OTP para recuperación de contraseña
// =============================================
export async function sendPasswordResetOtpEmail({
  to,
  name,
  code,
  resetUrl,
}: {
  to: string
  name: string
  code: string
  resetUrl: string
}) {
  const firstName = escapeHtml(name ? name.split(' ')[0] : 'Hola')
  const safeCode = escapeHtml(code)
  const safeResetHref = sanitizeEmailHref(resetUrl)

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { margin: 0; padding: 0; background: #f7f6f4; font-family: 'Helvetica Neue', Arial, sans-serif; }
    .wrapper { max-width: 480px; margin: 40px auto; padding: 0 20px; }
    .card { background: #ffffff; border-radius: 16px; padding: 40px; border: 1px solid #ebebeb; }
    .logo { text-align: center; margin-bottom: 28px; }
    .logo-name { font-size: 20px; font-weight: 700; color: #1a1a1a; }
    h1 { font-size: 20px; font-weight: 700; color: #1a1a1a; margin: 0 0 8px; }
    p { font-size: 15px; color: #555; line-height: 1.6; margin: 0 0 16px; }
    .code-box { text-align: center; background: #fff0f0; border-radius: 16px; padding: 28px 20px; margin: 24px 0; }
    .code { font-size: 48px; font-weight: 800; letter-spacing: 10px; color: #3ba99c; font-family: 'Courier New', monospace; display: block; }
    .code-label { font-size: 12px; color: #aaa; margin-top: 8px; }
    .btn { display: block; text-align: center; background: #3ba99c; color: #ffffff !important; text-decoration: none; font-weight: 700; font-size: 15px; padding: 16px 32px; border-radius: 12px; margin: 28px 0; }
    .btn:hover { background: #21897e; }
    .footer { text-align: center; font-size: 12px; color: #aaa; margin-top: 28px; }
    .divider { border: none; border-top: 1px solid #ebebeb; margin: 24px 0; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="card">
      <div class="logo">
        <span style="font-size:32px;">🐾</span>
        <span class="logo-name" style="display:block; margin-top:4px;">VetPlatform</span>
      </div>

      <h1>Restablecer contraseña</h1>
      <p>¡Hola, ${firstName}!</p>
      <p>Hemos recibido una solicitud para cambiar tu contraseña. Usa este código de 6 dígitos junto con el enlace de abajo para crear una nueva contraseña. El código expira en <strong>15 minutos</strong>.</p>

      <div class="code-box">
        <span class="code">${safeCode}</span>
        <p class="code-label">Código de recuperación</p>
      </div>

      <a href="${safeResetHref}" class="btn">Cambiar mi contraseña →</a>

      <hr class="divider">
      <p style="font-size:13px; color:#aaa;">Si no solicitaste un cambio de contraseña, puedes ignorar este correo con seguridad.</p>
    </div>
    <div class="footer">© ${new Date().getFullYear()} VetPlatform · Plataforma veterinaria</div>
  </div>
</body>
</html>`

  return resend().emails.send({
    from: FROM,
    to,
    subject: `Tu código para restablecer la contraseña: ${code}`,
    html,
  })
}
