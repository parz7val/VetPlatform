'use client'

import { useState, Suspense } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import VetPlatformLogo from '@/components/shared/VetPlatformLogo'
import { VpSelect } from '@/components/shared/VpSelect'

function RegisterForm() {
  const router = useRouter()
  const [form, setForm] = useState({ full_name: '', email: '', password: '', confirm: '', gender: '' })
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')

  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [k]: e.target.value }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (form.password !== form.confirm) { setError('Las contraseñas no coinciden'); return }
    if (form.password.length < 8)       { setError('La contraseña debe tener mínimo 8 caracteres'); return }
    if (!form.gender)                  { setError('Por favor selecciona tu sexo / identificación'); return }
    setLoading(true); setError('')

    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email:     form.email.trim().toLowerCase(),
        password:  form.password,
        full_name: form.full_name.trim(),
        gender:    form.gender,
      }),
    })

    const json = await res.json()
    if (!res.ok) {
      setError(
        json.error === 'already_registered'
          ? 'Ya existe una cuenta con ese email. ¿Quieres iniciar sesión?'
          : (json.error ?? 'Error al crear la cuenta')
      )
      setLoading(false)
      return
    }

    let nextUrl = `/auth/verify-email?email=${encodeURIComponent(form.email.trim().toLowerCase())}`
    if (json.attempt_id) {
      nextUrl += `&attempt_id=${encodeURIComponent(json.attempt_id)}`
    }
    router.push(nextUrl)
  }

  const inp = 'w-full px-4 py-3 rounded-lg border transition outline-none'
  const inpStyle = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', fontSize: 16 as const }
  const focus = {
    onFocus: (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => e.target.style.borderColor = 'var(--vp-coral)',
    onBlur:  (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => e.target.style.borderColor = 'var(--vp-border)',
  }

  return (
    <main className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)', paddingTop: 'max(1rem, env(safe-area-inset-top))', paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
      <div className="w-full max-w-md">
        <div className="bg-white rounded-2xl shadow-sm border p-8" style={{ borderColor: 'var(--vp-border)' }}>

          <div className="text-center mb-8">
            <div style={{ marginBottom: 16 }}>
              <VetPlatformLogo size="lg" showTagline />
            </div>
            <h2 className="text-lg font-bold" style={{ color: 'var(--vp-ink)', marginBottom: 2 }}>Crear cuenta</h2>
            <p className="text-sm" style={{ color: 'var(--vp-muted)' }}>Registra tu cuenta de tutor</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Nombre completo</label>
              <input value={form.full_name} onChange={set('full_name')} required
                autoComplete="name" className={inp} style={inpStyle} {...focus} placeholder="María García" />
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
            <div>
              <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Email</label>
              <input type="email" value={form.email} onChange={set('email')} required
                autoComplete="email" className={inp} style={inpStyle} {...focus} placeholder="tu@email.com" />
            </div>
            <div>
              <label htmlFor="reg-password" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Contraseña</label>
              <input id="reg-password" type="password" value={form.password} onChange={set('password')} required minLength={8}
                autoComplete="new-password" className={inp} style={inpStyle} {...focus} placeholder="mínimo 8 caracteres" />
            </div>
            <div>
              <label htmlFor="reg-confirm" className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Confirmar contraseña</label>
              <input id="reg-confirm" type="password" value={form.confirm} onChange={set('confirm')} required
                autoComplete="new-password" className={inp} style={inpStyle} {...focus} placeholder="repite la contraseña" />
            </div>

            {error && (
              <div className="text-sm p-3 rounded-lg" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
                {error}
                {error.includes('iniciar sesión') && (
                  <Link href="/auth/login" className="block mt-1 font-semibold underline" style={{ color: 'var(--vp-coral)' }}>
                    Ir al login →
                  </Link>
                )}
              </div>
            )}

            <button type="submit" disabled={loading} className="btn-vp w-full py-3 text-sm mt-2">
              {loading ? 'Creando cuenta...' : 'Crear cuenta'}
            </button>
          </form>

          <p className="text-center text-xs mt-6" style={{ color: 'var(--vp-muted)' }}>
            ¿Ya tienes cuenta?{' '}
            <Link href="/auth/login" className="font-medium" style={{ color: 'var(--vp-coral)' }}>
              Iniciar sesión
            </Link>
          </p>
        </div>
      </div>
    </main>
  )
}

export default function RegisterPage() {
  return <Suspense><RegisterForm /></Suspense>
}
