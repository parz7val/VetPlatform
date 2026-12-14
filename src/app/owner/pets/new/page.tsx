'use client'

import { useRouter } from 'next/navigation'
import { PawPrint } from 'lucide-react'
import BackLink from '@/components/shared/BackLink'
import { AddPetForm } from '@/components/owner/pets/AddPetModal'

export default function NewPetPage() {
  const router = useRouter()

  return (
    <div className="min-h-screen p-4" style={{ background: 'var(--vp-bg)', paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
      <div className="max-w-md mx-auto">

        <BackLink 
          fallbackHref="/owner/dashboard" 
          fallbackLabel="← Volver" 
          style={{ fontSize: '0.875rem', display: 'inline-block', marginBottom: '1.5rem', color: 'var(--vp-muted)', textDecoration: 'none' }} 
        />

        <div className="bg-white rounded-2xl shadow-sm border p-8" style={{ borderColor: 'var(--vp-border)' }}>
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl mb-3"
              style={{ background: 'var(--vp-coral-soft)' }}>
              <PawPrint size={28} strokeWidth={1.5} style={{ color: 'var(--vp-coral)' }} />
            </div>
            <h1 className="text-xl font-bold" style={{ color: 'var(--vp-ink)' }}>Nueva mascota</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--vp-muted)' }}>
              Registra a tu compañero
            </p>
          </div>

          <AddPetForm
            onSuccess={() => router.push('/owner/dashboard')}
          />
        </div>
      </div>
    </div>
  )
}
