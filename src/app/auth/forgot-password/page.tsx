'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      })

      if (!res.ok) {
        const data = await res.json()
        setError(data.error || 'Ocurrió un error inesperado.')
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
    <main className="vp-login-page">
      <div className="vp-login-card">
        <div className="vp-login-brand">
          <VetPlatformLogo size="lg" showTagline />
        </div>

        {success ? (
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>📨</div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 12px', color: 'var(--vp-ink)' }}>
              Revisa tu correo
            </h2>
            <p style={{ fontSize: 14, color: 'var(--vp-muted)', lineHeight: 1.5, margin: '0 0 24px' }}>
              Si <strong>{email}</strong> está registrado, te hemos enviado un código de 6 dígitos para recuperar tu contraseña.
            </p>
            <Link href="/auth/login" className="vp-login-submit" style={{ display: 'block', textDecoration: 'none' }}>
              Volver al login
            </Link>
          </div>
        ) : (
          <>
            <Link href="/auth/login" className="vp-login-back" style={{ textDecoration: 'none' }}>
              <ChevronLeft size={15} strokeWidth={2} />
              Volver al login
            </Link>

            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 8px', color: 'var(--vp-ink)' }}>
              Recuperar contraseña
            </h2>
            <p style={{ fontSize: 13, color: 'var(--vp-muted)', margin: '0 0 20px', lineHeight: 1.5 }}>
              Ingresa tu correo electrónico y te enviaremos un código para restablecer tu contraseña.
            </p>

            <form onSubmit={handleSubmit} className="vp-login-form">
              <div className="vp-login-field">
                <label className="vp-login-label">Email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="vp-login-input"
                  placeholder="tu@email.com"
                  autoFocus
                />
              </div>

              {error && <div className="vp-login-error">{error}</div>}

              <button type="submit" disabled={loading} className="vp-login-submit">
                {loading ? 'Enviando...' : 'Enviar código'}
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
        .vp-login-back {
          display: inline-flex; align-items: center; gap: 4px;
          background: none; border: none; padding: 0;
          font-family: var(--vp-font-body);
          font-size: 13px; font-weight: 600; color: var(--vp-muted);
          cursor: pointer; margin-bottom: 16px;
          transition: color .15s;
        }
        .vp-login-back:hover { color: var(--vp-ink); }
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
    </main>
  )
}
