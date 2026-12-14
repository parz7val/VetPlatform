'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { PawPrint, Building2, ChevronRight, ChevronLeft, Check } from 'lucide-react'

const SPECIES = [
  { value: 'dog',    label: 'Perro',   emoji: '🐕' },
  { value: 'cat',    label: 'Gato',    emoji: '🐈' },
  { value: 'bird',   label: 'Ave',     emoji: '🦜' },
  { value: 'rabbit', label: 'Conejo',  emoji: '🐇' },
  { value: 'other',  label: 'Otro',    emoji: '🐾' },
]

export default function OwnerSetupPage() {
  const router = useRouter()
  const [step, setStep]             = useState<'clinic' | 'pet'>('clinic')
  const [clinicSlug, setClinicSlug] = useState('')
  const [petName, setPetName]       = useState('')
  const [species, setSpecies]       = useState('')
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')

  const finish = async (withPet: boolean) => {
    setLoading(true); setError('')
    const res = await fetch('/api/owner/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        clinic_slug: clinicSlug.trim(),
        pet_name:    withPet ? petName.trim() : '',
        pet_species: withPet ? species : '',
      }),
    })
    const data = await res.json()
    if (!res.ok) { setError(data.error ?? 'Error al guardar'); setLoading(false); return }
    router.push('/owner/dashboard')
  }

  const inp = 'w-full px-4 py-3 rounded-xl border outline-none transition'
  const inpStyle = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', fontSize: 16 as const }
  const canSavePet = petName.trim() !== '' && species !== ''

  return (
    <div className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--vp-bg)' }}>
      <style>{`.species-grid{display:grid;gap:8px;grid-template-columns:repeat(3,1fr)}@media(min-width:420px){.species-grid{grid-template-columns:repeat(5,1fr)}}`}</style>
      <div className="w-full max-w-md">

        {/* Progress */}
        <div className="flex items-center gap-2 mb-6 justify-center">
          {(['clinic', 'pet'] as const).map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
                style={{
                  background: step === s ? 'var(--vp-coral)' : (i === 0 && step === 'pet') ? '#edfaf1' : 'var(--vp-bg)',
                  color:      step === s ? '#fff' : (i === 0 && step === 'pet') ? '#1a7a3c' : 'var(--vp-muted)',
                  border: `1.5px solid ${step === s ? 'var(--vp-coral)' : (i === 0 && step === 'pet') ? '#b2f0c9' : 'var(--vp-border)'}`,
                }}>
                {i === 0 && step === 'pet' ? <Check size={12} strokeWidth={3} /> : i + 1}
              </div>
              {i === 0 && <div className="w-10 h-0.5" style={{ background: 'var(--vp-border)' }} />}
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl shadow-sm border p-8" style={{ borderColor: 'var(--vp-border)' }}>

          {/* STEP 1: Clínica (opcional) */}
          {step === 'clinic' && (
            <>
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
                  style={{ background: '#eff6ff' }}>
                  <Building2 size={28} strokeWidth={1.5} style={{ color: '#2563eb' }} />
                </div>
                <h1 className="text-xl font-bold" style={{ color: 'var(--vp-ink)' }}>Conecta tu clínica</h1>
                <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
                  Opcional — puedes vincular una clínica más tarde
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>
                    Código de clínica
                  </label>
                  <input value={clinicSlug} onChange={e => setClinicSlug(e.target.value)}
                    className={inp} style={inpStyle} placeholder="ej: clinica-mi-vet"
                    onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
                    onBlur={e => e.target.style.borderColor = 'var(--vp-border)'} />
                  <p className="text-xs mt-1.5" style={{ color: 'var(--vp-muted)' }}>
                    Lo encuentras en el enlace de invitación de tu veterinaria. También puedes buscarlo en el directorio.
                  </p>
                </div>

                <button
                  onClick={() => { setError(''); setStep('pet') }}
                  disabled={loading}
                  className="btn-vp w-full py-3 text-sm flex items-center justify-center gap-2">
                  <span>Continuar</span><ChevronRight size={16} strokeWidth={2} />
                </button>
              </div>
            </>
          )}

          {/* STEP 2: Mascota (siempre visible, clínica es opcional) */}
          {step === 'pet' && (
            <>
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
                  style={{ background: 'var(--vp-coral-soft)' }}>
                  <PawPrint size={28} strokeWidth={1.5} style={{ color: 'var(--vp-coral)' }} />
                </div>
                <h1 className="text-xl font-bold" style={{ color: 'var(--vp-ink)' }}>Añade tu mascota</h1>
                <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
                  Opcional — puedes agregarla más tarde desde el inicio
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Nombre</label>
                  <input value={petName} onChange={e => setPetName(e.target.value)}
                    className={inp} style={inpStyle} placeholder="Luna, Max, Coco..."
                    onFocus={e => e.target.style.borderColor = 'var(--vp-coral)'}
                    onBlur={e => e.target.style.borderColor = 'var(--vp-border)'} />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Especie</label>
                  <div className="species-grid">
                    {SPECIES.map(s => (
                      <button key={s.value} type="button" onClick={() => setSpecies(s.value)}
                        className="flex flex-col items-center gap-1 py-2.5 rounded-xl text-xs font-medium border-2 transition"
                        style={{
                          borderColor: species === s.value ? 'var(--vp-coral)' : 'var(--vp-border)',
                          background:  species === s.value ? 'var(--vp-coral-soft)' : 'transparent',
                          color:       species === s.value ? 'var(--vp-coral)' : 'var(--vp-muted)',
                        }}>
                        <span className="text-lg">{s.emoji}</span>
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="text-sm p-3 rounded-lg" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
                    {error}
                  </div>
                )}

                <button
                  onClick={() => finish(canSavePet)}
                  disabled={loading}
                  className="btn-vp w-full py-3 text-sm">
                  {loading ? 'Guardando...' : canSavePet ? 'Guardar mascota y entrar' : 'Entrar sin mascota'}
                </button>

                <button
                  onClick={() => { setError(''); setStep('clinic') }}
                  disabled={loading}
                  className="w-full py-2 text-sm flex items-center justify-center gap-1"
                  style={{ color: 'var(--vp-muted)', background: 'none', border: 'none', cursor: 'pointer' }}>
                  <ChevronLeft size={14} strokeWidth={2} /> Volver
                </button>
              </div>
            </>
          )}

        </div>
      </div>
    </div>
  )
}
