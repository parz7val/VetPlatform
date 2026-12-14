'use client'

import { useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'

function ResetPasswordForm() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  // Si no hay token, deberíamos mostrar error o redirigir
  if (!token) {
    return (
      <div className="vp-login-page">
        <div className="vp-login-card" style={{ textAlign: 'center' }}>
          <div className="vp-login-brand"><VetPlatformLogo size="lg" /></div>
          <p style={{ color: 'var(--vp-coral-dark)', fontWeight: 600 }}>Enlace inválido o expirado.</p>
          <Link href="/auth/forgot-password" style={{ color: 'var(--vp-coral)', textDecoration: 'none', display: 'block', marginTop: 16 }}>
            Volver a solicitar código
          </Link>
        </div>
      </div>
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    if (newPassword !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      setLoading(false)
      return
    }

    if (newPassword.length < 6) {
      setError('La contraseña debe tener al menos 6 caracteres.')
      setLoading(false)
      return
    }

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, code, newPassword })
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || 'Código incorrecto o expirado.')
      } else {
        setSuccess(true)
      }
    } catch {
      setError('Error de red. Intenta nuevamente.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="vp-login-page">
      <div className="vp-login-card">
        <div className="vp-login-brand">
          <VetPlatformLogo size="lg" showTagline />
        </div>

        {success ? (
          <div style={{ textAlign: 'center' }}>

            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 12px', color: 'var(--vp-ink)' }}>
              ¡Contraseña actualizada!
            </h2>
            <p style={{ fontSize: 14, color: 'var(--vp-muted)', lineHeight: 1.5, margin: '0 0 24px' }}>
              Tu contraseña ha sido cambiada exitosamente. Ya puedes iniciar sesión.
            </p>
            <Link href="/auth/login" className="vp-login-submit" style={{ display: 'block', textDecoration: 'none' }}>
              Iniciar sesión
            </Link>
          </div>
        ) : (
          <>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px', color: 'var(--vp-ink)' }}>
              Crear nueva contraseña
            </h2>
            <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: '0 0 20px', lineHeight: 1.5 }}>
              Ingresa el código de 6 dígitos que enviamos a tu correo junto con tu nueva contraseña.
            </p>

            <form onSubmit={handleSubmit} className="vp-login-form">
              <div className="vp-login-field">
                <label className="vp-login-label">Código de 6 dígitos</label>
                <input
                  type="text"
                  value={code}
                  onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  className="vp-login-input"
                  placeholder="123456"
                  style={{ letterSpacing: '0.2em', textAlign: 'center', fontSize: 18, fontWeight: 700 }}
                  autoFocus
                />
              </div>

              <div className="vp-login-field" style={{ marginTop: 8 }}>
                <label className="vp-login-label">Nueva contraseña</label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  required
                  className="vp-login-input"
                  placeholder="••••••••"
                />
              </div>

              <div className="vp-login-field">
                <label className="vp-login-label">Confirmar nueva contraseña</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  required
                  className="vp-login-input"
                  placeholder="••••••••"
                />
              </div>

              {error && <div className="vp-login-error">{error}</div>}

              <button type="submit" disabled={loading || code.length !== 6} className="vp-login-submit" style={{ marginTop: 8 }}>
                {loading ? 'Actualizando...' : 'Actualizar contraseña'}
              </button>
            </form>
          </>
        )}
      </div>

      <style>{`
        .vp-login-page {
          min-height: 100svh;
          display: flex; align-items: center; justify-content: center;
          padding: max(1rem, env(safe-area-inset-top)) 1rem max(1rem, env(safe-area-inset-bottom));
          background: var(--vp-bg);
        }
        .vp-login-card {
          width: 100%; max-width: 420px;
          background: var(--vp-white);
          border-radius: 20px;
          border: 0.5px solid var(--vp-border);
          box-shadow: var(--vp-shadow-sm);
          padding: 32px 28px;
        }
        .vp-login-brand { text-align: center; margin-bottom: 24px; }
        .vp-login-form { display: flex; flex-direction: column; gap: 14px; }
        .vp-login-field { display: flex; flex-direction: column; gap: 6px; }
        .vp-login-label {
          font-family: var(--vp-font-body);
          font-size: 12.5px; font-weight: 500; color: var(--vp-ink);
        }
        .vp-login-input {
          padding: 10px 14px;
          border-radius: 10px;
          border: 0.5px solid var(--vp-border-md);
          font-family: var(--vp-font-body);
          font-size: 15px; color: var(--vp-ink);
          background: var(--vp-white);
          outline: none;
          transition: border-color .15s, box-shadow .15s;
        }
        .vp-login-input::placeholder { color: var(--vp-hint); }
        .vp-login-input:focus {
          border-color: var(--vp-coral);
          box-shadow: var(--vp-shadow-focus);
        }
        .vp-login-error {
          font-family: var(--vp-font-body);
          font-size: 13px;
          padding: 10px 14px; border-radius: 10px;
          background: var(--vp-coral-soft); color: var(--vp-coral-dark);
        }
        .vp-login-submit {
          width: 100%; padding: 12px;
          background: var(--vp-coral); color: #fff;
          border: none; border-radius: 10px;
          font-family: var(--vp-font-body);
          font-size: 14px; font-weight: 600;
          cursor: pointer;
          transition: background .15s, transform .1s;
        }
        .vp-login-submit:hover { background: var(--vp-coral-dark); }
        .vp-login-submit:active { transform: scale(.98); }
        .vp-login-submit:disabled { opacity: .55; cursor: not-allowed; }
      `}</style>
    </div>
  )
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetPasswordForm />
    </Suspense>
  )
}
