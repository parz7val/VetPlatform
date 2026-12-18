'use client'

import { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { signInAction, getCurrentUserSessionAction } from '@/app/actions/auth'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import { VpSelect } from '@/components/shared/VpSelect'

type InvitationData = {
  email: string
  role: string
  clinics?: { name: string } | null
  pets?: { name: string } | null
}

type Step = 'loading' | 'pin' | 'register' | 'link' | 'error'

function InviteForm() {
  const searchParams = useSearchParams()
  const token = searchParams.get('token')

  const [step, setStep]             = useState<Step>('loading')
  const [invitation, setInvitation] = useState<InvitationData | null>(null)
  const [currentEmail, setCurrentEmail] = useState<string | null>(null)
  const [form, setForm]             = useState({ full_name: '', password: '', confirm: '', gender: '', role: '' })
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')

  // PIN state
  const [pin, setPin]               = useState('')
  const [pinLoading, setPinLoading] = useState(false)
  const [pinError, setPinError]     = useState('')
  const pinRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!token) { setStep('error'); return }

    let cancelled = false

    const init = async () => {
      // First check token exists and is not expired (no PIN yet — we do that separately)
      const res = await fetch(`/api/auth/validate-invite?token=${token}`)
      if (cancelled) return

      if (res.status === 401) {
        // Token valid but PIN required — go to pin step
        setStep('pin')
        return
      }
      if (!res.ok) { setStep('error'); return }
      const { invitation: inv, userExists: exists } = await res.json()
      if (!inv) { setStep('error'); return }
      setInvitation(inv)

      const session = await getCurrentUserSessionAction()
      if (cancelled) return
      setCurrentEmail(session.authenticated && session.user?.email ? session.user.email : null)

      setStep(exists ? 'link' : 'register')
    }
    init()

    return () => { cancelled = true }
  }, [token])

  // Auto-focus PIN input when step becomes 'pin'
  useEffect(() => {
    if (step === 'pin') setTimeout(() => pinRef.current?.focus(), 100)
  }, [step])

  // ── PIN VERIFICATION ──────────────────────────────────────────────────────
  const handleVerifyPin = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pin.length !== 6) { setPinError('Ingresa los 6 dígitos'); return }
    setPinLoading(true); setPinError('')

    const res = await fetch(`/api/auth/validate-invite?token=${token}&pin=${pin}`)
    const data = await res.json()

    if (!res.ok) {
      setPinError(data.error ?? 'Código incorrecto')
      setPinLoading(false)
      setPin('')
      pinRef.current?.focus()
      return
    }

    setInvitation(data.invitation)

    const session = await getCurrentUserSessionAction()
    setCurrentEmail(session.authenticated && session.user?.email ? session.user.email : null)

    setStep(data.userExists ? 'link' : 'register')
    setPinLoading(false)
  }

  // ── NEW USER: register + auto-link ────────────────────────────────────────
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirm) { setError('Las contraseñas no coinciden'); return }
    if (!form.gender) { setError('Por favor selecciona tu sexo / identificación'); return }
    setLoading(true); setError('')

    const res = await fetch('/api/auth/accept-invite', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token,
        full_name: form.full_name,
        password: form.password,
        gender: form.gender,
        pin: pin || undefined,
      }),
    })
    const result = await res.json()
    if (!res.ok) { setError(result.error ?? 'Error al registrarse'); setLoading(false); return }

    try {
      const signInRes = await signInAction(invitation!.email, form.password)
      if (!signInRes.success) {
        setError('Cuenta creada. Ve a iniciar sesión manualmente.')
        setLoading(false)
        return
      }
      redirectToDashboard(invitation!.role)
    } catch {
      setError('Error de conexión al iniciar sesión. Por favor verifica tu red.')
      setLoading(false)
    }
  }

  // ── EXISTING USER: login + link ───────────────────────────────────────────
  const handleLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')

    try {
      if (currentEmail?.toLowerCase() !== invitation!.email.toLowerCase()) {
        const signInRes = await signInAction(invitation!.email, form.password)
        if (!signInRes.success) {
          setError('Contraseña incorrecta')
          setLoading(false)
          return
        }
      }

      const res = await fetch('/api/auth/link-invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          pin: pin || undefined,
        }),
      })
      const result = await res.json()
      if (!res.ok) { setError(result.error ?? 'Error al vincular'); setLoading(false); return }

      redirectToDashboard(invitation!.role)
    } catch {
      setError('Error de conexión al vincular la invitación. Por favor verifica tu red.')
      setLoading(false)
    }
  }

  const redirectToDashboard = (role: string) => {
    window.location.href = ['veterinarian'].includes(role) ? '/vet/dashboard' : '/owner/dashboard'
  }

  const inputCls   = 'w-full px-4 py-3 rounded-lg border text-sm outline-none transition'
  const inputStyle = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }
  const focus = {
    onFocus: (e: { currentTarget: HTMLInputElement | HTMLSelectElement }) => { e.currentTarget.style.borderColor = 'var(--vp-coral)' },
    onBlur:  (e: { currentTarget: HTMLInputElement | HTMLSelectElement }) => { e.currentTarget.style.borderColor = 'var(--vp-border)' },
  }

  // ── LOADING ───────────────────────────────────────────────────────────────
  if (step === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--vp-bg)' }}>
        <div className="text-center">
          <div className="mb-3" style={{ display: 'flex', justifyContent: 'center' }}><VetPlatformLogo size="md" showTagline /></div>
          <p className="text-sm" style={{ color: 'var(--vp-muted)' }}>Validando invitación...</p>
        </div>
      </div>
    )
  }

  // ── ERROR ─────────────────────────────────────────────────────────────────
  if (step === 'error') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)' }}>
        <div className="bg-white rounded-2xl border p-8 max-w-sm w-full text-center" style={{ borderColor: 'var(--vp-border)' }}>
          <div className="text-4xl mb-4">😕</div>
          <h2 className="font-bold text-lg mb-2" style={{ color: 'var(--vp-ink)' }}>Invitación inválida</h2>
          <p className="text-sm mb-6" style={{ color: 'var(--vp-muted)' }}>
            Este link ya fue usado, expiró o no es válido. Pide una nueva invitación a tu veterinaria.
          </p>
          <Link href="/auth/login" className="btn-vp px-6 py-2.5 text-sm inline-block">Ir al login</Link>
        </div>
      </div>
    )
  }

  // ── PIN ───────────────────────────────────────────────────────────────────
  if (step === 'pin') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)' }}>
        <div className="w-full max-w-sm">
          <div className="bg-white rounded-2xl border p-8" style={{ borderColor: 'var(--vp-border)' }}>
            <div className="text-center mb-6">
              <div className="mb-3" style={{ display: 'flex', justifyContent: 'center' }}>
                <VetPlatformLogo size="md" />
              </div>
              <h1 className="text-xl font-bold" style={{ color: 'var(--vp-ink)' }}>Verificar invitación</h1>
              <p className="text-sm mt-2" style={{ color: 'var(--vp-muted)' }}>
                Ingresa el código de 6 dígitos que recibiste en tu correo electrónico.
              </p>
            </div>

            <form onSubmit={handleVerifyPin} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2 text-center" style={{ color: 'var(--vp-ink)' }}>
                  Código de acceso
                </label>
                <input
                  ref={pinRef}
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={6}
                  value={pin}
                  onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  required
                  placeholder="000000"
                  style={{
                    width: '100%',
                    padding: '16px',
                    fontSize: '28px',
                    fontWeight: 700,
                    letterSpacing: '10px',
                    textAlign: 'center',
                    fontFamily: 'monospace',
                    borderRadius: '12px',
                    border: `2px solid ${pinError ? 'var(--vp-danger-fg)' : 'var(--vp-border)'}`,
                    outline: 'none',
                    color: 'var(--vp-ink)',
                    background: pinError ? 'var(--vp-danger)' : 'var(--vp-white)',
                    transition: 'border-color 0.15s',
                  }}
                  onFocus={e => { if (!pinError) e.currentTarget.style.borderColor = 'var(--vp-coral)' }}
                  onBlur={e => { if (!pinError) e.currentTarget.style.borderColor = 'var(--vp-border)' }}
                />
              </div>

              {pinError && (
                <div className="text-sm p-3 rounded-lg text-center" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
                  {pinError}
                </div>
              )}

              <button
                type="submit"
                disabled={pinLoading || pin.length !== 6}
                className="btn-vp w-full py-3 text-sm"
              >
                {pinLoading ? 'Verificando...' : 'Continuar →'}
              </button>
            </form>

            <p className="text-xs text-center mt-4" style={{ color: 'var(--vp-muted)' }}>
              ¿No recibiste el código? Pide al remitente que genere una nueva invitación.
            </p>
          </div>
        </div>
      </div>
    )
  }

  const clinicName = invitation!.clinics?.name ?? 'Tu veterinaria'
  const isAlreadyLoggedIn = !!currentEmail && currentEmail.toLowerCase() === invitation!.email.toLowerCase()
  const isWrongAccount    = !!currentEmail && currentEmail.toLowerCase() !== invitation!.email.toLowerCase()

  // ── REGISTER (new user) ───────────────────────────────────────────────────
  if (step === 'register') {
    return (
      <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)' }}>
        <div className="w-full max-w-md">
          <div className="bg-white rounded-2xl border p-8" style={{ borderColor: 'var(--vp-border)' }}>
            <div className="text-center mb-6">
              <div className="mb-3" style={{ display: 'flex', justifyContent: 'center' }}>
                <VetPlatformLogo size="md" />
              </div>
              <h1 className="text-xl font-bold" style={{ color: 'var(--vp-ink)' }}>
                {clinicName} te invita
              </h1>
              {invitation!.pets && (
                <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
                  Acceso al perfil de <strong>{invitation!.pets.name}</strong>
                </p>
              )}
            </div>

            <div className="rounded-xl p-3 mb-6 text-sm" style={{ background: 'var(--vp-coral-soft)' }}>
              <p style={{ color: 'var(--vp-coral)' }}>
                📧 Invitación para <strong>{invitation!.email}</strong>
              </p>
            </div>

            <form onSubmit={handleRegister} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Tu nombre</label>
                <input value={form.full_name} onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
                  required className={inputCls} style={inputStyle} {...focus} placeholder="María García" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Sexo / Identificación</label>
                <VpSelect
                  value={form.gender}
                  onChange={v => setForm(p => ({ ...p, gender: v }))}
                  placeholder="Selecciona una opción"
                  options={[
                    { value: 'male', label: 'Masculino / Hombre' },
                    { value: 'female', label: 'Femenino / Mujer' },
                    { value: 'other', label: 'Otro / Prefiero no decirlo' },
                  ]}
                />
              </div>
              <div className="rounded-xl p-3 text-sm mb-4" style={{ background: 'var(--vp-cream)', border: '1px solid var(--vp-border)' }}>
                <p style={{ color: 'var(--vp-ink)' }}>
                  Rol asignado: <strong>{invitation!.role === 'veterinarian' ? 'Veterinario' : 'Tutor / Propietario'}</strong>
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Contraseña</label>
                <input type="password" value={form.password}
                  onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                  required minLength={8} className={inputCls} style={inputStyle} {...focus}
                  placeholder="mínimo 8 caracteres" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Confirmar contraseña</label>
                <input type="password" value={form.confirm}
                  onChange={e => setForm(p => ({ ...p, confirm: e.target.value }))}
                  required className={inputCls} style={inputStyle} {...focus}
                  placeholder="repite la contraseña" />
              </div>

              {error && (
                <div className="text-sm p-3 rounded-lg" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-vp w-full py-3 text-sm mt-2">
                {loading ? 'Creando cuenta...' : '✓ Crear mi cuenta'}
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // ── LINK (existing user) ──────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)' }}>
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl border p-8" style={{ borderColor: 'var(--vp-border)' }}>
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center mb-3">
              <img src="/logo-vp.png" width={56} height={56} alt="VetPlatform" style={{ borderRadius: '50%', objectFit: 'cover' }} />
            </div>
            <h1 className="text-xl font-bold" style={{ color: 'var(--vp-ink)' }}>
              {clinicName} te invita
            </h1>
            {invitation!.pets && (
              <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
                Acceso al perfil de <strong>{invitation!.pets.name}</strong>
              </p>
            )}
          </div>

          {isWrongAccount ? (
            <div>
              <div className="rounded-xl p-4 mb-4 text-sm" style={{ background: '#fff8e6', border: '1px solid #fde68a' }}>
                <p style={{ color: '#b07800', fontWeight: 600, marginBottom: 4 }}>Sesión activa con otra cuenta</p>
                <p style={{ color: '#b07800' }}>
                  Estás conectado como <strong>{currentEmail}</strong>, pero esta invitación
                  es para <strong>{invitation!.email}</strong>. Cierra sesión y vuelve a abrir el link.
                </p>
              </div>
              <Link href="/auth/login" className="btn-vp w-full py-3 text-sm block text-center">
                Cerrar sesión e ir al login
              </Link>
            </div>
          ) : (
            <form onSubmit={handleLink} className="space-y-4">
              <div className="rounded-xl p-3 text-sm" style={{ background: 'var(--vp-coral-soft)' }}>
                <p style={{ color: 'var(--vp-coral)' }}>
                  📧 Ya tienes cuenta con <strong>{invitation!.email}</strong>
                </p>
              </div>

              {!isAlreadyLoggedIn && (
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>
                    Tu contraseña de VetPlatform
                  </label>
                  <input type="password" value={form.password}
                    onChange={e => setForm(p => ({ ...p, password: e.target.value }))}
                    required className={inputCls} style={inputStyle} {...focus}
                    placeholder="Tu contraseña actual" />
                </div>
              )}

              {isAlreadyLoggedIn && (
                <p className="text-sm" style={{ color: 'var(--vp-muted)' }}>
                  Sesión activa. Un clic y listo.
                </p>
              )}

              {error && (
                <div className="text-sm p-3 rounded-lg" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
                  {error}
                </div>
              )}

              <button type="submit" disabled={loading} className="btn-vp w-full py-3 text-sm">
                {loading ? 'Vinculando...' : `Vincular a ${clinicName}`}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

export default function InvitePage() {
  return <Suspense><InviteForm /></Suspense>
}
