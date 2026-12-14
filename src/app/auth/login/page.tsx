'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { signInAction, getCurrentUserSessionAction } from '@/app/actions/auth'
import { X, Plus, ChevronLeft, Eye, EyeOff } from 'lucide-react'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import Avatar from '@/components/shared/Avatar'
import packageJson from '../../../../package.json'
import { readAccounts, saveAccount, removeAccount, SavedAccount } from '@/lib/accounts'

const ROLE_REDIRECTS: Record<string, string> = {
  superadmin:   '/admin',
  admin:        '/admin',
  veterinarian: '/vet/dashboard',
  vet_admin:    '/vet/dashboard',
  vet:          '/vet/dashboard',
  pet_owner:    '/owner/dashboard',
  owner:        '/owner/dashboard',
  tutor:        '/owner/dashboard',
}

const ROLE_LABEL: Record<string, string> = {
  superadmin:   'Superadmin',
  admin:        'Administrador',
  veterinarian: 'Veterinario',
  vet_admin:    'Veterinario',
  vet:          'Veterinario',
  pet_owner:    'Tutor',
  owner:        'Tutor',
  tutor:        'Tutor',
}

function getRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Tutor'
  const normalized = role.toLowerCase().trim()
  if (['veterinarian', 'vet', 'vet_admin', 'doctor'].includes(normalized)) return 'Veterinario'
  if (['superadmin', 'admin', 'support'].includes(normalized)) return 'Superadmin'
  if (['pet_owner', 'owner', 'tutor', 'pet_tutor', 'client', 'user'].includes(normalized)) return 'Tutor'
  return ROLE_LABEL[normalized] ?? role
}

// Validates ?next= is a safe relative path (prevents open redirect)
function safeNext(next: string | null): string | null {
  if (!next) return null
  if (next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/auth')) return next
  return null
}

function LoginForm() {
  const router      = useRouter()
  const searchParams = useSearchParams()
  const next        = safeNext(searchParams.get('next'))
  const emailParam  = searchParams.get('email') ?? ''

  const verificationError = searchParams.get('error') === 'verification'
  const justVerified      = searchParams.get('verified') === 'true'

  // Account chooser state
  const [accounts, setAccounts]         = useState<SavedAccount[]>([])
  const [selected, setSelected]         = useState<SavedAccount | null>(null)
  const [showNewForm, setShowNewForm]   = useState(false)

  // Form fields
  const [email, setEmail]       = useState(emailParam)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [checking, setChecking] = useState(true)
  const [error, setError]       = useState('')
  const [failedAttempts, setFailedAttempts] = useState(0)

  const passwordRef = useRef<HTMLInputElement>(null)

  // Load saved accounts + check existing session + enrich avatars & profiles from API
  useEffect(() => {
    const saved = readAccounts()
    setAccounts(saved)

    const checkAndEnrich = async () => {
      // 1. Enriquecer perfiles de las cuentas guardadas mediante la API administrativa
      if (saved.length > 0) {
        const emails = saved.map(a => a.email.toLowerCase())
        try {
          const res = await fetch('/api/auth/saved-accounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emails })
          })

          if (res.ok) {
            const { accounts: fetchedProfiles } = await res.json()
            if (Array.isArray(fetchedProfiles) && fetchedProfiles.length > 0) {
              const enrichedList = saved.map(acc => {
                const match = fetchedProfiles.find((p: { email: string; full_name?: string; role?: string; avatar_url?: string }) => p.email?.toLowerCase() === acc.email.toLowerCase())
                if (match) {
                  const updated: SavedAccount = {
                    email: acc.email,
                    name: match.full_name || (acc.name !== acc.email ? acc.name : acc.email),
                    role: match.role || acc.role || 'pet_owner',
                    avatar_url: match.avatar_url || acc.avatar_url || ''
                  }
                  saveAccount(updated)
                  return updated
                }
                return acc
              })
              setAccounts(enrichedList)
            }
          }
        } catch (e) {
          console.error('[login] Error fetching profile avatars for saved accounts:', e)
        }
      }

      // 2. Verificar sesión actual
      const session = await getCurrentUserSessionAction()
      if (session.authenticated && session.user) {
        const u = session.user
        saveAccount({
          email: u.email,
          name: u.name,
          role: u.role,
          avatar_url: u.avatar_url
        })

        const target = next ?? (u.role ? ROLE_REDIRECTS[u.role] : null) ?? '/owner/dashboard'
        router.replace(target)
      } else {
        setChecking(false)
        if (emailParam && saved.length === 0) setShowNewForm(true)
      }
    }

    checkAndEnrich().catch((e) => {
      setChecking(false)
      setError(`No se pudo verificar la sesión: ${e instanceof Error ? e.message : String(e)}`)
    })
  }, [emailParam, next, router])

  // When a saved account is selected, focus password
  useEffect(() => {
    if (selected) {
      setPassword('')
      setError('')
      setTimeout(() => passwordRef.current?.focus(), 50)
    }
  }, [selected])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const loginEmail = selected ? selected.email : email.trim().toLowerCase()

    try {
      const res = await signInAction(loginEmail, password)

      if (!res.success || !res.user) {
        setError(res.error || 'Email o contraseña incorrectos')
        setFailedAttempts(prev => prev + 1)
        setLoading(false)
        return
      }

      const u = res.user

      // Persist account with full profile details including avatar_url
      saveAccount({
        email: loginEmail,
        name:  u.name,
        role:  u.role,
        avatar_url: u.avatar_url
      })

      const targetRoute = next ?? (u.role ? ROLE_REDIRECTS[u.role] : null) ?? '/owner/dashboard'
      router.push(targetRoute)
    } catch (err: unknown) {
      console.error('[login] Error de inicio de sesión:', err)
      const msg = err instanceof Error ? err.message : String(err)
      if (
        msg.includes('Failed to fetch') ||
        msg.includes('NetworkError') ||
        msg.includes('network') ||
        msg.includes('fetch') ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      ) {
        setError('Error de conexión a internet. Por favor verifica tu red e inténtalo de nuevo.')
      } else {
        setError('Ocurrió un error inesperado al iniciar sesión. Inténtalo de nuevo.')
      }
      setLoading(false)
    }
  }

  const handleRemove = (emailToRemove: string, e: React.MouseEvent) => {
    e.stopPropagation()
    removeAccount(emailToRemove)
    const updated = readAccounts()
    setAccounts(updated)
    if (selected?.email.toLowerCase() === emailToRemove.toLowerCase()) setSelected(null)
  }

  const handleSelectAccount = (account: SavedAccount) => {
    setSelected(account)
    setShowNewForm(false)
  }

  const handleBack = () => {
    setSelected(null)
    setShowNewForm(false)
    setPassword('')
    setError('')
  }

  if (checking) {
    return (
      <main className="vp-login-page">
        <div style={{ textAlign: 'center' }}>
          <VetPlatformLogo size="md" showTagline />
          <p style={{ fontFamily: 'var(--vp-font-body)', fontSize: 13, color: 'var(--vp-muted)', marginTop: 12 }}>
            Cargando...
          </p>
        </div>
      </main>
    )
  }

  // Decide which view to show
  const hasAccounts  = accounts.length > 0
  const showChooser  = hasAccounts && !selected && !showNewForm
  const showSelected = !!selected
  const showFull     = showNewForm || (!hasAccounts && !selected)

  return (
    <main className="vp-login-page">
      <div className="vp-login-card">

        {/* Logo */}
        <div className="vp-login-brand">
          <VetPlatformLogo size="lg" showTagline />
        </div>

        {/* Status banners */}
        {justVerified && (
          <div className="vp-login-banner vp-login-banner-success">
            Cuenta verificada. Ingresa tu contraseña para continuar.
          </div>
        )}
        {verificationError && (
          <div className="vp-login-banner vp-login-banner-warn">
            No se pudo verificar el enlace. Intenta iniciar sesión directamente.
          </div>
        )}

        {/* ── ACCOUNT CHOOSER ── */}
        {showChooser && (
          <>
            <p className="vp-login-chooser-label">Elige una cuenta</p>
            <div className="vp-login-accounts">
              {accounts.map(acc => (
                <div
                  key={acc.email}
                  role="button"
                  tabIndex={0}
                  className="vp-login-account-row"
                  onClick={() => handleSelectAccount(acc)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleSelectAccount(acc)
                    }
                  }}
                >
                  <Avatar 
                    url={acc.avatar_url} 
                    name={acc.name && acc.name !== acc.email ? acc.name : acc.email} 
                    size={40} 
                    type="user" 
                    style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', fontWeight: 700 }}
                  />
                  <span className="vp-login-account-info">
                    <span className="vp-login-account-name">
                      {acc.name && acc.name !== acc.email ? acc.name : acc.email}
                    </span>
                    {acc.name && acc.name !== acc.email && (
                      <span className="vp-login-account-email">{acc.email}</span>
                    )}
                    <span className="vp-login-account-role">{getRoleLabel(acc.role)}</span>
                  </span>
                  <button
                    type="button"
                    className="vp-login-remove"
                    aria-label={`Olvidar cuenta ${acc.email}`}
                    onClick={e => handleRemove(acc.email, e)}
                  >
                    <X size={14} strokeWidth={2} />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="vp-login-add-account"
              onClick={() => { setShowNewForm(true); setEmail(''); setPassword('') }}
            >
              <Plus size={15} strokeWidth={2} />
              Agregar otra cuenta
            </button>
          </>
        )}

        {/* ── SELECTED ACCOUNT (password only) ── */}
        {showSelected && selected && (
          <>
            <button type="button" className="vp-login-back" onClick={handleBack}>
              <ChevronLeft size={15} strokeWidth={2} />
              Todas las cuentas
            </button>

            <div className="vp-login-selected-chip">
              <Avatar 
                url={selected.avatar_url} 
                name={selected.name && selected.name !== selected.email ? selected.name : selected.email} 
                size={32} 
                type="user" 
                style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral)', fontWeight: 700 }}
              />
              <span className="vp-login-selected-email">{selected.email}</span>
            </div>

            <form onSubmit={handleLogin} className="vp-login-form">
              <div className="vp-login-field">
                <label htmlFor="password-select" className="vp-login-label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="password-select"
                    ref={passwordRef}
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="vp-login-input"
                    placeholder="••••••••"
                    style={{ width: '100%', paddingRight: '40px', boxSizing: 'border-box' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vp-hint)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0
                    }}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="vp-login-error">
                  {error}
                  {error.toLowerCase().includes('confirm') && (
                    <div style={{ marginTop: '8px' }}>
                      <Link
                        href={`/auth/verify-email?email=${encodeURIComponent(selected.email)}`}
                        style={{ color: 'var(--vp-coral)', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        Verificar correo ahora →
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {failedAttempts >= 3 && (
                <div className="vp-login-banner vp-login-banner-warn" style={{ margin: 0 }}>
                  ¿Olvidaste tu contraseña?{' '}
                  <Link href={`/auth/forgot-password?email=${encodeURIComponent(selected.email)}`} style={{ fontWeight: 'bold', textDecoration: 'underline', color: 'inherit' }}>
                    Recupérala aquí
                  </Link>
                </div>
              )}

              <button type="submit" disabled={loading} className="vp-login-submit">
                {loading ? 'Ingresando...' : 'Continuar'}
              </button>
            </form>
          </>
        )}

        {/* ── FULL FORM (email + password) ── */}
        {showFull && (
          <>
            {hasAccounts && (
              <button type="button" className="vp-login-back" onClick={handleBack}>
                <ChevronLeft size={15} strokeWidth={2} />
                Todas las cuentas
              </button>
            )}

            <form onSubmit={handleLogin} className="vp-login-form">
              <div className="vp-login-field">
                <label htmlFor="email" className="vp-login-label">Email</label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  autoComplete="email"
                  className="vp-login-input"
                  placeholder="tu@email.com"
                  autoFocus={!emailParam}
                />
              </div>

              <div className="vp-login-field">
                <label htmlFor="password" className="vp-login-label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    className="vp-login-input"
                    placeholder="••••••••"
                    style={{ width: '100%', paddingRight: '40px', boxSizing: 'border-box' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                      background: 'none', border: 'none', cursor: 'pointer', color: 'var(--vp-hint)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0
                    }}
                    tabIndex={-1}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="vp-login-error">
                  {error}
                  {error.toLowerCase().includes('confirm') && (
                    <div style={{ marginTop: '8px' }}>
                      <Link
                        href={`/auth/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`}
                        style={{ color: 'var(--vp-coral)', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        Verificar correo ahora →
                      </Link>
                    </div>
                  )}
                </div>
              )}

              {failedAttempts >= 3 && (
                <div className="vp-login-banner vp-login-banner-warn" style={{ margin: 0 }}>
                  ¿Olvidaste tu contraseña?{' '}
                  <Link href={`/auth/forgot-password?email=${encodeURIComponent(email)}`} style={{ fontWeight: 'bold', textDecoration: 'underline', color: 'inherit' }}>
                    Recupérala aquí
                  </Link>
                </div>
              )}

              <button type="submit" disabled={loading} className="vp-login-submit">
                {loading ? 'Ingresando...' : 'Ingresar'}
              </button>
            </form>
          </>
        )}

        {/* Footer links */}
        <div className="vp-login-footer">
          <p>
            ¿No tienes cuenta?{' '}
            <Link href="/auth/choose-role">Crear cuenta</Link>
          </p>
          <p>
            ¿Olvidaste tu contraseña?{' '}
            <Link href="/auth/forgot-password">Recuperarla</Link>
          </p>
          <p>
            ¿Acceso por invitación?{' '}
            <Link href="/auth/invite">Usar link de invitación</Link>
          </p>
        </div>
      </div>

      <div style={{ position: 'fixed', bottom: 16, right: 16, fontSize: 11, color: 'var(--vp-hint)', fontFamily: 'var(--vp-font-body)', fontWeight: 600, letterSpacing: '0.05em' }}>
        v{packageJson.version}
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
        .vp-login-brand { text-align: center; margin-bottom: 28px; }

        /* Banners */
        .vp-login-banner {
          font-family: var(--vp-font-body);
          font-size: 13px; border-radius: 10px;
          padding: 10px 14px; margin-bottom: 16px;
        }
        .vp-login-banner-success { background: var(--vp-success); color: var(--vp-success-fg); }
        .vp-login-banner-warn    { background: var(--vp-coral-soft); color: var(--vp-coral-dark); }

        /* Account chooser */
        .vp-login-chooser-label {
          font-family: var(--vp-font-body);
          font-size: 11px; font-weight: 700; color: var(--vp-muted);
          text-transform: uppercase; letter-spacing: .07em;
          margin: 0 0 10px;
        }
        .vp-login-accounts {
          display: flex; flex-direction: column; gap: 6px;
          margin-bottom: 12px;
        }
        .vp-login-account-row {
          display: flex; align-items: center; gap: 12px;
          padding: 10px 12px;
          background: var(--vp-surface);
          border: 0.5px solid var(--vp-border);
          border-radius: 12px;
          cursor: pointer;
          text-align: left;
          font-family: var(--vp-font-body);
          transition: border-color .15s, box-shadow .15s;
          width: 100%;
        }
        .vp-login-account-row:hover {
          border-color: var(--vp-coral-mid);
          box-shadow: var(--vp-shadow-card-hover);
        }
        .vp-login-account-info {
          flex: 1; min-width: 0;
          display: flex; flex-direction: column; gap: 1px;
        }
        .vp-login-account-name {
          font-size: 14px; font-weight: 600; color: var(--vp-ink);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .vp-login-account-email {
          font-size: 12px; color: var(--vp-muted);
          white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        .vp-login-account-role {
          font-size: 11px; color: var(--vp-coral);
          font-weight: 600; margin-top: 2px;
        }
        .vp-login-remove {
          display: inline-flex; align-items: center; justify-content: center;
          width: 26px; height: 26px; border-radius: 6px;
          background: transparent; border: none;
          color: var(--vp-hint); cursor: pointer;
          flex-shrink: 0;
          transition: background .15s, color .15s;
        }
        .vp-login-remove:hover { background: var(--vp-border); color: var(--vp-muted); }

        .vp-login-add-account {
          display: flex; align-items: center; justify-content: center; gap: 6px;
          width: 100%; padding: 10px;
          background: transparent; border: 0.5px dashed var(--vp-border-md);
          border-radius: 12px; cursor: pointer;
          font-family: var(--vp-font-body);
          font-size: 13px; font-weight: 600; color: var(--vp-muted);
          transition: border-color .15s, color .15s;
          margin-bottom: 4px;
        }
        .vp-login-add-account:hover { border-color: var(--vp-coral); color: var(--vp-coral); }

        /* Back button */
        .vp-login-back {
          display: inline-flex; align-items: center; gap: 4px;
          background: none; border: none; padding: 0;
          font-family: var(--vp-font-body);
          font-size: 13px; font-weight: 600; color: var(--vp-muted);
          cursor: pointer; margin-bottom: 16px;
          transition: color .15s;
        }
        .vp-login-back:hover { color: var(--vp-ink); }

        /* Selected account chip */
        .vp-login-selected-chip {
          display: flex; align-items: center; gap: 10px;
          padding: 8px 12px;
          background: var(--vp-surface);
          border: 0.5px solid var(--vp-border);
          border-radius: 10px; margin-bottom: 16px;
        }
        .vp-login-selected-email {
          font-family: var(--vp-font-body);
          font-size: 14px; font-weight: 500; color: var(--vp-ink);
        }

        /* Form */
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

        /* Footer */
        .vp-login-footer {
          margin-top: 20px;
          display: flex; flex-direction: column; gap: 6px;
          text-align: center;
        }
        .vp-login-footer p {
          margin: 0;
          font-family: var(--vp-font-body);
          font-size: 12px; color: var(--vp-muted);
        }
        .vp-login-footer a {
          color: var(--vp-coral); font-weight: 600; text-decoration: none;
        }
        .vp-login-footer a:hover { text-decoration: underline; }
      `}</style>
    </main>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
