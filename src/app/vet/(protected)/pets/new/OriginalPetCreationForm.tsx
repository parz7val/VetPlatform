'use client'

import React, { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPetManualAction } from '@/app/actions/patients'
import BreedSelect from '@/components/shared/BreedSelect'
import PetSpeciesSVG from '@/components/shared/PetSpeciesSVG'

interface OriginalPetCreationFormProps {
  prefilledEmail?: string
  onCancel: () => void
}

export default function OriginalPetCreationForm({ prefilledEmail, onCancel }: OriginalPetCreationFormProps) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [inviteWarning, setInviteWarning] = useState('')

  const [form, setForm] = useState({
    name: '', species: 'dog', breed: '', gender: 'male',
    birth_date: '', weight: '', neutered: false,
    microchip: '', notes: '',
  })

  type PetForm = typeof form
  const set = <K extends keyof PetForm>(k: K, v: PetForm[K]) => setForm(p => ({ ...p, [k]: v }))

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')

    try {
      const res = await createPetManualAction({
        name: form.name,
        species: form.species,
        breed: form.breed || null,
        gender: form.gender,
        birth_date: form.birth_date || null,
        weight: form.weight ? parseFloat(form.weight) : null,
        neutered: form.neutered,
        microchip: form.microchip || null,
        notes: form.notes || null,
      })

      if (!res.success || !res.data) {
        setError(res.error || 'Error al crear la mascota')
        setLoading(false)
        return
      }

      const pet = res.data

    let inviteQuery = ''
    if (prefilledEmail) {
      try {
        const res = await fetch('/api/invitations/create', {
          method:  'POST',
          headers: { 'Content-Type': 'application/json' },
          body:    JSON.stringify({
            email:      prefilledEmail,
            role:       'pet_owner',
            pet_id:     pet.id,
            send_email: true,
          }),
        })
        inviteQuery = res.ok ? '&invited=true' : '&invite_failed=true'
      } catch {
        inviteQuery = '&invite_failed=true'
      }

      if (inviteQuery === '&invite_failed=true') {
        // No fatal: la mascota ya quedó guardada. Se avisa en la mascota
        // creada (query param) en vez de bloquear la navegación.
        setInviteWarning('Paciente creado. No se pudo enviar la invitación al tutor; puedes reenviarla desde el paciente.')
      }
    }

      router.push(`/vet/pets/${pet.id}?created=true${inviteQuery}`)
    } catch (err: any) {
      setError(err.message || 'Error inesperado al crear la mascota')
      setLoading(false)
    }
  }

  const inputCls = "w-full px-4 py-3 rounded-lg border outline-none transition"
  const inputStyle = { borderColor: 'var(--vp-border)', color: 'var(--vp-ink)', fontSize: 16 as const }
  const focus = {
    onFocus: (e: React.FocusEvent<HTMLElement>) => { e.currentTarget.style.borderColor = 'var(--vp-coral)' },
    onBlur:  (e: React.FocusEvent<HTMLElement>) => { e.currentTarget.style.borderColor = 'var(--vp-border)' },
  }

  const species = [
    { value: 'dog',    label: 'Perro' },
    { value: 'cat',    label: 'Gato' },
    { value: 'bird',   label: 'Ave' },
    { value: 'rabbit', label: 'Conejo' },
    { value: 'other',  label: 'Otro' },
  ]

  return (
    <div className="bg-white rounded-2xl border p-8" style={{ borderColor: 'var(--vp-border)' }}>
      <h1 className="text-xl font-bold mb-1" style={{ color: 'var(--vp-ink)', fontFamily: 'var(--vp-font-display)' }}>Registrar paciente manualmente</h1>
      <p className="text-sm mb-6" style={{ color: 'var(--vp-muted)' }}>Crea un registro de paciente desde cero</p>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Especie */}
        <div>
          <label className="block text-sm font-medium mb-2" style={{ color: 'var(--vp-ink)' }}>Especie</label>
          <div className="flex gap-2 flex-wrap">
            {species.map(s => {
              const selected = form.species === s.value
              return (
                <button key={s.value} type="button"
                  onClick={() => set('species', s.value)}
                  className="px-4 py-2.5 rounded-xl text-sm font-semibold border transition flex items-center gap-2"
                  style={{
                    borderColor: selected ? 'var(--vp-coral)' : 'var(--vp-border)',
                    background: selected ? 'var(--vp-coral-soft)' : '#fff',
                    color: selected ? 'var(--vp-coral)' : 'var(--vp-muted)',
                  }}>
                  <PetSpeciesSVG species={s.value} size={16} style={{ color: selected ? 'var(--vp-coral)' : 'var(--vp-muted)' }} />
                  {s.label}
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Nombre *</label>
            <input value={form.name} onChange={e => set('name', e.target.value)} required
              className={inputCls} style={inputStyle} {...focus} placeholder="Luna" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Raza</label>
            <BreedSelect species={form.species} value={form.breed} onChange={v => set('breed', v)} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Sexo</label>
            <div className="flex gap-2">
              {[{ v: 'male', l: 'Macho' }, { v: 'female', l: 'Hembra' }].map(g => (
                <button key={g.v} type="button" onClick={() => set('gender', g.v)}
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold border transition"
                  style={{
                    borderColor: form.gender === g.v ? 'var(--vp-coral)' : 'var(--vp-border)',
                    background: form.gender === g.v ? 'var(--vp-coral-soft)' : '#fff',
                    color: form.gender === g.v ? 'var(--vp-coral)' : 'var(--vp-muted)',
                  }}>
                  {g.l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Fecha de nacimiento</label>
            <input type="date" value={form.birth_date} onChange={e => set('birth_date', e.target.value)}
              className={inputCls} style={inputStyle} {...focus} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Peso (kg)</label>
            <input type="number" step="0.1" value={form.weight} onChange={e => set('weight', e.target.value)}
              className={inputCls} style={inputStyle} {...focus} placeholder="4.5" />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Microchip</label>
            <input value={form.microchip} onChange={e => set('microchip', e.target.value)}
              className={inputCls} style={inputStyle} {...focus} placeholder="985112345678900" />
          </div>
        </div>

        {/* Castrado */}
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => set('neutered', !form.neutered)}
            className="w-10 h-6 rounded-full transition-colors relative flex-shrink-0"
            style={{ background: form.neutered ? 'var(--vp-coral)' : 'var(--vp-border)' }}>
            <span className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform"
              style={{ transform: form.neutered ? 'translateX(18px)' : 'translateX(2px)' }} />
          </button>
          <span className="text-sm" style={{ color: 'var(--vp-ink)' }}>
            {form.neutered ? 'Castrado/Esterilizado' : 'No castrado'}
          </span>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1.5" style={{ color: 'var(--vp-ink)' }}>Notas adicionales</label>
          <textarea value={form.notes} onChange={e => set('notes', e.target.value)}
            rows={3}
            className="w-full px-4 py-3 rounded-lg border text-sm outline-none transition resize-none"
            style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--vp-coral)' }}
            onBlur={e => { e.currentTarget.style.borderColor = 'var(--vp-border)' }}
            placeholder="Alergias, condiciones previas, comportamiento..." />
        </div>

        {inviteWarning && (
          <div className="text-sm p-3 rounded-lg" style={{ background: '#fffbeb', color: '#b45309' }}>
            {inviteWarning}
          </div>
        )}

        {error && (
          <div className="text-sm p-3 rounded-lg" style={{ background: 'var(--vp-coral-soft)', color: 'var(--vp-coral-dark)' }}>
            {error}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button type="button" onClick={onCancel}
            className="flex-1 py-3 text-sm font-semibold rounded-lg border text-center transition"
            style={{ borderColor: 'var(--vp-border)', color: 'var(--vp-ink)' }}>
            Cancelar
          </button>
          <button type="submit" disabled={loading} className="btn-vp flex-1 py-3 text-sm">
            {loading ? 'Guardando...' : 'Registrar mascota'}
          </button>
        </div>
      </form>
    </div>
  )
}
