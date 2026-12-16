'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { signInAction, getCurrentUserSessionAction } from '@/app/actions/auth'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import packageJson from '../../../../package.json'
import { readAccounts, saveAccount, removeAccount, SavedAccount } from '@/lib/accounts'
import { LOGIN_PAGE_CSS, ROLE_REDIRECTS, safeNext } from './components/loginConfig'
import { AccountChooser } from './components/AccountChooser'
import { LoginFormFields } from './components/LoginFormFields'

function LoginForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const next = safeNext(searchParams.get('next'))
  const emailParam = searchParams.get('email') ?? ''

  const verificationError = searchParams.get('error') === 'verification'
  const justVerified = searchParams.get('verified') === 'true'

  const [accounts, setAccounts] = useState<SavedAccount[]>([])
  const [selected, setSelected] = useState<SavedAccount | null>(null)
  const [showNewForm, setShowNewForm] = useState(false)

  const [email, setEmail] = useState(emailParam)
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState('')
  const [failedAttempts, setFailedAttempts] = useState(0)

  const passwordRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    const saved = readAccounts()
    setAccounts(saved)

    const checkAndEnrich = async () => {
      if (saved.length > 0) {
        const emails = saved.map(a => a.email.toLowerCase())
        try {
          const res = await fetch('/api/auth/saved-accounts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ emails }),
            signal: controller.signal,
          })

          if (res.ok) {
            const { accounts: fetchedProfiles } = await res.json()
            if (Array.isArray(fetchedProfiles) && fetchedProfiles.length > 0) {
              const enrichedList = saved.map(acc => {
                const match = fetchedProfiles.find(
                  (p: { email: string; full_name?: string; role?: string; avatar_url?: string }) =>
                    p.email?.toLowerCase() === acc.email.toLowerCase(),
                )
                if (match) {
                  const updated: SavedAccount = {
                    email: acc.email,
                    name: match.full_name || (acc.name !== acc.email ? acc.name : acc.email),
                    role: match.role || acc.role || 'pet_owner',
                    avatar_url: match.avatar_url || acc.avatar_url || '',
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
          if ((e as { name?: string })?.name !== 'AbortError') {
            console.error('[login] Error fetching profile avatars for saved accounts:', e)
          }
        }
      }

      if (controller.signal.aborted) return

      const session = await getCurrentUserSessionAction()
      if (session.authenticated && session.user) {
        const u = session.user
        saveAccount({ email: u.email, name: u.name, role: u.role, avatar_url: u.avatar_url })
        const target = next ?? (u.role ? ROLE_REDIRECTS[u.role] : null) ?? '/owner/dashboard'
        router.replace(target)
      } else {
        setChecking(false)
        if (emailParam && saved.length === 0) setShowNewForm(true)
      }
    }

    checkAndEnrich().catch((e) => {
      if ((e as { name?: string })?.name === 'AbortError') return
      setChecking(false)
      setError(`No se pudo verificar la sesión: ${e instanceof Error ? e.message : String(e)}`)
    })

    return () => controller.abort()
  }, [emailParam, next, router])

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
      saveAccount({ email: loginEmail, name: u.name, role: u.role, avatar_url: u.avatar_url })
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
    setAccounts(readAccounts())
    if (selected?.email.toLowerCase() === emailToRemove.toLowerCase()) setSelected(null)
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

  const hasAccounts = accounts.length > 0
  const showChooser = hasAccounts && !selected && !showNewForm
  const showCredentialsForm = Boolean(selected) || showNewForm || !hasAccounts

  return (
    <main className="vp-login-page">
      <div className="vp-login-card">
        <div className="vp-login-brand">
          <VetPlatformLogo size="lg" showTagline />
        </div>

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

        {showChooser && (
          <AccountChooser
            accounts={accounts}
            onSelect={acc => { setSelected(acc); setShowNewForm(false) }}
            onRemove={handleRemove}
            onAddAnother={() => { setShowNewForm(true); setEmail(''); setPassword('') }}
          />
        )}

        {showCredentialsForm && (
          <LoginFormFields
            selectedAccount={selected}
            showBackButton={Boolean(selected) || hasAccounts}
            email={email}
            emailParam={emailParam}
            password={password}
            showPassword={showPassword}
            loading={loading}
            error={error}
            failedAttempts={failedAttempts}
            passwordRef={passwordRef}
            onBack={handleBack}
            onEmailChange={setEmail}
            onPasswordChange={setPassword}
            onTogglePassword={() => setShowPassword(p => !p)}
            onSubmit={handleLogin}
          />
        )}

        <div className="vp-login-footer">
          <p>¿No tienes cuenta? <Link href="/auth/choose-role">Crear cuenta</Link></p>
          <p>¿Olvidaste tu contraseña? <Link href="/auth/forgot-password">Recuperarla</Link></p>
          <p>¿Acceso por invitación? <Link href="/auth/invite">Usar link de invitación</Link></p>
        </div>
      </div>

      <div style={{ position: 'fixed', bottom: 16, right: 16, fontSize: 11, color: 'var(--vp-hint)', fontFamily: 'var(--vp-font-body)', fontWeight: 600, letterSpacing: '0.05em' }}>
        v{packageJson.version}
      </div>

      <style>{LOGIN_PAGE_CSS}</style>
    </main>
  )
}

export default function LoginPage() {
  return <Suspense><LoginForm /></Suspense>
}
