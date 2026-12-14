'use client'

import { useState, useRef, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { Mail, RotateCw } from 'lucide-react'
import { clearOtpAndGoBack } from '../actions'

type State = 'IDLE' | 'PROCESSING' | 'SUCCESS' | 'ERROR' | 'RECONCILIATION'

function VerifyEmailContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const email = searchParams.get('email') ?? ''
  const attempt_id = searchParams.get('attempt_id')

  const [digits, setDigits]     = useState(['', '', '', '', '', ''])
  const [status, setStatus]     = useState<State>('IDLE')
  const [resending, setResending] = useState(false)
  const [error, setError]       = useState('')
  const [cooldown, setCooldown] = useState(0)
  const inputRefs = useRef<(HTMLInputElement | null)[]>([])

  useEffect(() => {
    if (!attempt_id || !email) {
      if (status === 'IDLE') inputRefs.current[0]?.focus()
      return
    }

    let isMounted = true
    const checkReconciliation = async () => {
      setStatus('RECONCILIATION')
      try {
        const res = await fetch(`/api/auth/verify-otp/status?attempt_id=${encodeURIComponent(attempt_id)}&email=${encodeURIComponent(email)}`)
        const json = await res.json()
        if (!isMounted) return
        
        if (res.ok && json.verified) {
          setStatus('SUCCESS')
          router.push(`/auth/login?email=${encodeURIComponent(email)}&verified=true`)
        } else {
          setStatus('IDLE')
          inputRefs.current[0]?.focus()
        }
      } catch {
        if (isMounted) {
          setStatus('IDLE')
          inputRefs.current[0]?.focus()
        }
      }
    }
    checkReconciliation()

    return () => { isMounted = false }
  }, [attempt_id, email, router, status])

  useEffect(() => {
    if (cooldown <= 0) return
    const t = setInterval(() => setCooldown(c => c - 1), 1000)
    return () => clearInterval(t)
  }, [cooldown])

  const submitCode = async (d: string[]) => {
    if (status !== 'IDLE') return
    const code = d.join('')
    if (code.length !== 6) return
    setStatus('PROCESSING'); setError('')

    const payload: Record<string, string> = { code }
    if (attempt_id) payload.attempt_id = attempt_id

    const res = await fetch('/api/auth/verify-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const json = await res.json()

    if (!res.ok) {
      if (json.already_verified || json.error === 'Este intento ya fue procesado.') {
        setStatus('SUCCESS')
        const dest = json.email || email
          ? `/auth/login?email=${encodeURIComponent(json.email || email)}&verified=true`
          : '/auth/login?verified=true'
        router.push(dest)
        return
      }
      
      setStatus('ERROR')
      setError(json.error ?? 'Código incorrecto')
      setDigits(['', '', '', '', '', ''])
      inputRefs.current[0]?.focus()
      setStatus('IDLE')
      return
    }

    setStatus('SUCCESS')

    // Verified — redirect to login with pre-filled email
    const dest = json.email
      ? `/auth/login?email=${encodeURIComponent(json.email)}&verified=true`
      : '/auth/login?verified=true'
    router.push(dest)
  }

  const handleDigit = (idx: number, val: string) => {
    const d = val.replace(/\D/g, '').slice(-1)
    const next = [...digits]
    next[idx] = d
    setDigits(next)
    if (status !== 'IDLE' && status !== 'ERROR') return
    if (d && idx < 5) inputRefs.current[idx + 1]?.focus()
    if (d && idx === 5) submitCode(next)
  }

  const handleKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus()
    }
  }

  const handlePaste = (e: React.ClipboardEvent) => {
    const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (text.length === 6 && (status === 'IDLE' || status === 'ERROR')) {
      const next = text.split('')
      setDigits(next)
      inputRefs.current[5]?.focus()
      submitCode(next)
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
      inputRefs.current[0]?.focus()
      
      if (json.attempt_id) {
        const params = new URLSearchParams(searchParams.toString())
        params.set('attempt_id', json.attempt_id)
        router.replace(`?${params.toString()}`)
      }
    } else {
      setError(json.error ?? 'Error al reenviar')
    }
  }

  const code = digits.join('')

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: 'var(--vp-bg)', paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
    >
      <div className="w-full max-w-sm">
        <div className="bg-white rounded-2xl shadow-sm border p-8 text-center" style={{ borderColor: 'var(--vp-border)' }}>

          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl mb-5"
            style={{ background: 'var(--vp-coral-soft)' }}>
            <Mail size={32} strokeWidth={1.5} style={{ color: 'var(--vp-coral)' }} />
          </div>

          <h1 className="text-xl font-bold mb-2" style={{ color: 'var(--vp-ink)' }}>Revisa tu correo</h1>
          <p className="text-sm mb-1" style={{ color: 'var(--vp-muted)' }}>Enviamos un código de 6 dígitos a</p>
          {email && (
            <p className="text-sm font-semibold mb-6" style={{ color: 'var(--vp-ink)' }}>{email}</p>
          )}

          {/* 6 digit inputs */}
          <div className="flex gap-2 justify-center mb-5" onPaste={handlePaste}>
            {digits.map((d, i) => (
              <input
                key={i}
                ref={el => { inputRefs.current[i] = el }}
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={1}
                value={d}
                disabled={status !== 'IDLE' && status !== 'ERROR'}
                onChange={e => handleDigit(i, e.target.value)}
                onKeyDown={e => handleKeyDown(i, e)}
                className="w-11 h-14 text-center font-bold rounded-xl border-2 outline-none transition"
                style={{
                  borderColor: d ? 'var(--vp-coral)' : 'var(--vp-border)',
                  color: 'var(--vp-ink)',
                  fontSize: 22,
                  WebkitAppearance: 'none',
                }}
                onFocus={e => { e.target.style.borderColor = 'var(--vp-coral)' }}
                onBlur={e => { e.target.style.borderColor = d ? 'var(--vp-coral)' : 'var(--vp-border)' }}
              />
            ))}
          </div>

          <button
            onClick={() => submitCode(digits)}
            disabled={(status !== 'IDLE' && status !== 'ERROR') || code.length !== 6}
            className="btn-vp w-full py-3 text-sm mb-3"
            style={{ opacity: code.length !== 6 || (status !== 'IDLE' && status !== 'ERROR') ? 0.5 : 1 }}>
            {status === 'RECONCILIATION' ? 'Verificando estado...' : status === 'PROCESSING' ? 'Verificando...' : status === 'SUCCESS' ? 'Verificado' : 'Verificar cuenta'}
          </button>

          {error && (
            <p className="text-sm mb-3 px-1" style={{ color: 'var(--vp-coral)' }}>{error}</p>
          )}

          <p className="text-sm" style={{ color: 'var(--vp-muted)' }}>
            ¿No recibiste el código?{' '}
            {cooldown > 0 ? (
              <span>Reenviar en {cooldown}s</span>
            ) : (
              <button
                onClick={resend}
                disabled={resending}
                className="font-semibold inline-flex items-center gap-1"
                style={{ color: 'var(--vp-coral)', background: 'none', border: 'none', cursor: 'pointer', padding: 0, fontSize: 'inherit' }}>
                <RotateCw size={13} strokeWidth={2.5} style={{ marginTop: 1 }} />
                {resending ? 'Enviando...' : 'Reenviar'}
              </button>
            )}
          </p>

          <form action={clearOtpAndGoBack} className="mt-6 pt-5 border-t" style={{ borderColor: 'var(--vp-border)' }}>
            <button type="submit" className="text-xs" style={{ color: 'var(--vp-muted)', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
              ← Volver al registro
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}

export default function VerifyEmailPage() {
  return <Suspense><VerifyEmailContent /></Suspense>
}
