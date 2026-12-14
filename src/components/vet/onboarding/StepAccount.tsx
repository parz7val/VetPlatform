'use client'

import { useState, useRef, useEffect } from 'react'
import { signInAction } from '@/app/actions/auth'
import type { VetOnboardingData } from '@/types'
import Link from 'next/link'
import { Check, X, Mail, RotateCw, Eye, EyeOff } from 'lucide-react'

interface Props {
  onNext: (data: Partial<VetOnboardingData>) => void
  onError: (msg: string) => void
}

// ── Fortaleza de contraseña ────────────────────────────────────────────────
interface PasswordRule {
  label: string
  test: (pw: string) => boolean
}
const PASSWORD_RULES: PasswordRule[] = [
  { label: 'Mínimo 8 caracteres',            test: pw => pw.length >= 8 },
  { label: 'Al menos una letra mayúscula',   test: pw => /[A-Z]/.test(pw) },
  { label: 'Al menos una letra minúscula',   test: pw => /[a-z]/.test(pw) },
  { label: 'Al menos un número',             test: pw => /\d/.test(pw) },
  { label: 'Al menos un símbolo (!@#$…)',    test: pw => /[^A-Za-z0-9]/.test(pw) },
]

function getStrength(pw: string): number {
  return PASSWORD_RULES.filter(r => r.test(pw)).length
}

function StrengthBar({ password }: { password: string }) {
  const strength = getStrength(password)
  if (!password) return null

  const levels = [
    { label: 'Muy débil',  color: '#ef4444' },
    { label: 'Débil',      color: '#f97316' },
    { label: 'Regular',    color: '#eab308' },
    { label: 'Buena',      color: '#22c55e' },
    { label: 'Excelente',  color: '#16a34a' },
  ]
  const current = levels[Math.min(strength - 1, 4)] ?? levels[0]

  return (
    <div className="mt-2 space-y-2">
      {/* Barra de progreso */}
      <div className="flex gap-1">
        {levels.map((_, i) => (
          <div
            key={i}
            className="h-1 flex-1 rounded-full transition-all duration-300"
            style={{
              background: i < strength ? current.color : 'var(--vp-border)',
            }}
          />
        ))}
      </div>
      <p className="text-xs font-medium" style={{ color: current.color }}>
        {current.label}
      </p>
      {/* Reglas individuales */}
      <ul className="space-y-1">
        {PASSWORD_RULES.map(rule => {
          const ok = rule.test(password)
          return (
            <li key={rule.label} className="flex items-center gap-1.5 text-xs"
              style={{ color: ok ? 'var(--vp-success-fg)' : 'var(--vp-muted)' }}>
              {ok
                ? <Check size={11} strokeWidth={3} />
                : <X size={11} strokeWidth={3} style={{ color: 'var(--vp-hint)' }} />}
              {rule.label}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

// ── Teclado OTP inline ─────────────────────────────────────────────────────
type OtpStatus = 'idle' | 'processing' | 'success' | 'error'

interface OtpPanelProps {
  email: string
  password?: string
  attemptId: string
  onAttemptIdUpdate: (id: string) => void
  onVerified: () => void
  onBack: () => void
}

function OtpPanel({ email, password, attemptId, onAttemptIdUpdate, onVerified, onBack }: OtpPanelProps) {
  const [digits, setDigits]   = useState(['', '', '', '', '', ''])
  const [status, setStatus]   = useState<OtpStatus>('idle')
  const [error, setError]     = useState('')
  const [cooldown, setCooldown] = useState(0)
  const [resending, setResending] = useState(false)
  const refs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => { refs.current[0]?.focus() }, [])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown(c => c - 1), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const submit = async (d: string[]) => {
    if (status !== 'idle') return
    const code = d.join('')
    if (code.length !== 6) return

    setStatus('processing')
    setError('')

    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, attempt_id: attemptId }),
    })
    const json = await res.json()

    if (!res.ok) {
      if (json.already_verified) { onVerified(); return }
      setError(json.error ?? 'Código incorrecto')
      setDigits(['', '', '', '', '', ''])
      refs.current[0]?.focus()
      setStatus('idle')
      return
    }

    setStatus('success')

    // Iniciar sesión automáticamente via Server Action usando la contraseña temporal
    if (password) {
      const signInRes = await signInAction(email, password)
      if (!signInRes.success) {
        console.error('[OtpPanel] Error al iniciar sesión automáticamente:', signInRes.error)
      }
    }
    // Simplemente avisamos al Wizard para avanzar al paso 2.
    onVerified()
  }

  const handleDigit = (idx: number, val: string) => {
    const d = val.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = d
    setDigits(next)
    if (d && idx < 5) refs.current[idx + 1]?.focus()
    if (d && idx === 5) submit(next)
  }

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) refs.current[idx - 1]?.focus()
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (text.length === 6) {
      const next = text.split('')
      setDigits(next)
      refs.current[5]?.focus()
      submit(next)
    }
  }

  const resend = async () => {
    setResending(true); setError('')
    const res = await fetch('/api/auth/resend-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email || undefined }),
    })
    const json = await res.json()
    setResending(false)
    if (res.ok) {
      setCooldown(60)
      setDigits(['', '', '', '', '', ''])
      if (json.attempt_id) onAttemptIdUpdate(json.attempt_id)
      refs.current[0]?.focus()
    } else {
      setError(json.error ?? 'Error al reenviar')
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className="rounded-xl px-4 py-3 flex items-start gap-3"
        style={{ background: 'var(--vp-coral-soft)' }}
      >
        <Mail size={20} style={{ color: 'var(--vp-coral)', marginTop: 1, flexShrink: 0 }} />
        <div>
          <p className="text-sm font-semibold" style={{ color: 'var(--vp-ink)' }}>Verifica tu correo</p>
          <p className="text-xs mt-0.5" style={{ color: 'var(--vp-muted)' }}>
            Enviamos un código de 6 dígitos a <span className="font-medium" style={{ color: 'var(--vp-ink)' }}>{email}</span>
          </p>
        </div>
      </div>

      {/* Inputs OTP */}
      <div className="flex gap-2 justify-center" onPaste={handlePaste}>
        {digits.map((d, i) => (
          <input
            key={i}
            ref={el => { refs.current[i] = el }}
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={1}
            value={d}
            disabled={status === 'processing' || status === 'success'}
            onChange={e => handleDigit(i, e.target.value)}
            onKeyDown={e => handleKeyDown(i, e)}
            style={{
              width: 48,
              height: 56,
              textAlign: 'center',
              fontSize: 22,
              fontWeight: 700,
              borderRadius: 'var(--vp-r-sm)',
              border: `2px solid ${d ? 'var(--vp-coral)' : error ? 'var(--vp-danger-fg)' : 'var(--vp-border-md)'}`,
              color: 'var(--vp-ink)',
              outline: 'none',
              transition: 'border-color 0.15s',
              background: 'var(--vp-white)',
            }}
          />
        ))}
      </div>

      {/* Error */}
      {error && (
        <p className="text-center text-sm" style={{ color: 'var(--vp-danger-fg)' }}>{error}</p>
      )}

      {/* Botón verificar */}
      <button
        onClick={() => submit(digits)}
        disabled={digits.join('').length !== 6 || status !== 'idle'}
        className="vp-btn vp-btn-primary w-full justify-center py-3"
        style={{ opacity: digits.join('').length !== 6 || status !== 'idle' ? 0.5 : 1 }}
      >
        {status === 'processing' ? 'Verificando...' : status === 'success' ? '¡Verificado! ✓' : 'Verificar cuenta'}
      </button>

      {/* Reenviar */}
      <p className="text-center text-sm" style={{ color: 'var(--vp-muted)' }}>
        ¿No recibiste el código?{' '}
        {cooldown > 0 ? (
          <span>Reenviar en {cooldown}s</span>
        ) : (
          <button
            onClick={resend}
            disabled={resending}
            className="font-semibold inline-flex items-center gap-1"
            style={{ color: 'var(--vp-coral)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: 'inherit' }}
          >
            <RotateCw size={12} strokeWidth={2.5} />
            {resending ? 'Enviando...' : 'Reenviar'}
          </button>
        )}
      </p>

      {/* Volver */}
      <button
        onClick={onBack}
        className="text-xs w-full text-center"
        style={{ color: 'var(--vp-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}
      >
        ← Cambiar email o contraseña
      </button>
    </div>
  )
}

// ── Componente Principal ───────────────────────────────────────────────────
type Phase = 'register' | 'verify'

export default function StepAccount({ onNext, onError }: Props) {
  const [phase, setPhase]       = useState<Phase>('register')
  const [name, setName]         = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone]       = useState('')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [showPw, setShowPw]     = useState(false)
  const [showPw2, setShowPw2]   = useState(false)
  const [loading, setLoading]   = useState(false)
  const [attemptId, setAttemptId] = useState('')
  const [touched, setTouched]   = useState(false)

  const strength        = getStrength(password)
  const isStrongEnough  = strength >= 3
  const passwordsMatch  = password === confirm
  const confirmError    = touched && confirm && !passwordsMatch
    ? 'Las contraseñas no coinciden'
    : null

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setTouched(true)
    if (!passwordsMatch) { onError('Las contraseñas no coinciden'); return }
    if (!isStrongEnough) { onError('La contraseña no es lo suficientemente segura'); return }

    setLoading(true)
    try {
      const res = await fetch('/api/auth/register-vet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          email: email.trim().toLowerCase(), 
          password,
          full_name: `${name} ${lastName}`.trim(),
          phone: phone.trim()
        }),
      })
      const json = await res.json()

      if (!res.ok) {
        if (json.error === 'already_registered') {
          throw new Error('Ya existe una cuenta con ese correo. Por favor, inicia sesión.')
        }
        throw new Error(json.error ?? 'Error al crear la cuenta')
      }

      setAttemptId(json.attempt_id)
      setPhase('verify')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al crear la cuenta'
      console.error('[StepAccount]', err)
      onError(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleVerified = () => {
    onNext({ full_name: `${name} ${lastName}`.trim(), phone })
  }

  // ── Fase 2: Verificación OTP ─────────────────────────────────────────────
  if (phase === 'verify') {
    return (
      <div className="max-w-md">
        <div className="mb-8">
          <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Verifica tu cuenta</h2>
          <p className="text-[15px] text-gray-500">Introduce el código de 6 dígitos que enviamos a tu correo.</p>
        </div>
        <OtpPanel
          email={email.trim().toLowerCase()}
          password={password}
          attemptId={attemptId}
          onAttemptIdUpdate={setAttemptId}
          onVerified={handleVerified}
          onBack={() => setPhase('register')}
        />
      </div>
    )
  }

  // ── Fase 1: Formulario de Registro ───────────────────────────────────────
  return (
    <div className="w-full">
      <div className="mb-8">
        <h2 className="text-[28px] font-bold text-[var(--vp-ink)] mb-2">Crea tu cuenta</h2>
        <p className="text-[15px] text-gray-500">Comienza tu registro en VetPlatform.</p>
      </div>

      <form onSubmit={handleRegister} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Nombre */}
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Nombre <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              required
              className="vp-input bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
            />
          </div>

          {/* Apellidos */}
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Apellidos <span className="text-red-500">*</span></label>
            <input
              type="text"
              value={lastName}
              onChange={e => setLastName(e.target.value)}
              required
              className="vp-input bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
            />
          </div>

          {/* Email */}
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Email <span className="text-red-500">*</span></label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              className="vp-input bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
              autoComplete="email"
            />
          </div>

          {/* Teléfono */}
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Teléfono <span className="text-red-500">*</span></label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              required
              className="vp-input bg-white w-full transition-all duration-200 hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
            />
          </div>

          {/* Contraseña */}
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Contraseña <span className="text-red-500">*</span></label>
            <div className="relative group">
              <input
                type={showPw ? 'text' : 'password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="vp-input bg-white w-full pr-10 transition-all duration-200 group-hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPw(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                tabIndex={-1}
              >
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {password && <StrengthBar password={password} />}
          </div>

          {/* Confirmar contraseña */}
          <div>
            <label className="block text-[14px] font-semibold text-gray-800 mb-2">Confirmar contraseña <span className="text-red-500">*</span></label>
            <div className="relative group">
              <input
                type={showPw2 ? 'text' : 'password'}
                value={confirm}
                onChange={e => { setConfirm(e.target.value); setTouched(true) }}
                required
                className="vp-input bg-white w-full pr-10 transition-all duration-200 group-hover:border-gray-300 focus:border-[var(--vp-coral)] focus:ring-2 focus:ring-[var(--vp-coral-soft)]"
                autoComplete="new-password"
                style={confirmError ? { borderColor: 'var(--vp-danger-fg)' } : {}}
              />
              <button
                type="button"
                onClick={() => setShowPw2(v => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                tabIndex={-1}
              >
                {showPw2 ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {confirmError && <p className="text-xs mt-1.5" style={{ color: 'var(--vp-danger-fg)' }}>{confirmError}</p>}
          </div>
        </div>

        <div className="flex flex-col items-center pt-4">
          <button
            type="submit"
            disabled={loading || !isStrongEnough}
            className="vp-btn vp-btn-primary w-64 justify-center py-3 rounded-lg"
            style={{ opacity: loading || !isStrongEnough ? 0.5 : 1 }}
          >
            {loading ? 'Creando...' : 'Continuar →'}
          </button>
          
          <p className="text-center text-sm mt-6" style={{ color: 'var(--vp-muted)' }}>
            ¿Ya tienes cuenta?{' '}
            <Link href="/auth/login" className="font-medium hover:underline" style={{ color: 'var(--vp-coral)' }}>
              Inicia sesión
            </Link>
          </p>
        </div>
      </form>
    </div>
  )
}
