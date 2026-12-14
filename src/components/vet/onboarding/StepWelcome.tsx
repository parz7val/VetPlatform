'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { completeOnboarding } from '@/app/actions/vet-onboarding'

export default function StepWelcome() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const handleFinish = async () => {
    setLoading(true)
    try {
      const res = await completeOnboarding()
      if (!res.success) {
        throw new Error(res.error)
      }
      
      // La SA ya marcó onboarding_completed = true y rol = veterinarian
      // Redirigimos al dashboard, que ahora debería ser accesible
      router.push('/vet/dashboard')
      
      // Refrescar el router para forzar al middleware a re-evaluar estado y borrar caché
      router.refresh()
    } catch (err: any) {
      console.error(err)
      // Aunque falle, no queremos bloquear al usuario aquí eternamente.
      // Se podría mostrar un toast y dejarle reintentar.
      alert(err.message || 'Error al completar el registro')
      setLoading(false)
    }
  }

  return (
    <div className="max-w-md mx-auto text-center py-10">
      <div className="flex justify-center mb-8">
        <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center">
          <svg className="w-12 h-12 text-green-500 animate-[bounce_1s_ease-in-out_infinite]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path>
          </svg>
        </div>
      </div>

      <h2 className="vp-h1 mb-3 text-gray-900">¡Bienvenido a VetPlatform!</h2>
      
      <p className="text-gray-600 mb-8 text-lg">
        Tu registro inicial está completo. Estamos felices de que te unas a nuestra comunidad de profesionales.
      </p>

      <div className="bg-gray-50 rounded-xl p-6 text-left mb-8 border border-gray-100 shadow-sm">
        <ul className="space-y-4">
          <li className="flex items-center gap-3">
            <svg className="w-5 h-5 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
            <span className="text-gray-700 font-medium">Cuenta activa y protegida</span>
          </li>
          <li className="flex items-center gap-3">
            <svg className="w-5 h-5 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
            <span className="text-gray-700 font-medium">Perfil profesional creado</span>
          </li>
          <li className="flex items-center gap-3">
            <svg className="w-5 h-5 text-orange-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
            <span className="text-gray-700 font-medium">Documentos en revisión</span>
          </li>
        </ul>
      </div>

      <div className="space-y-4">
        <button 
          onClick={handleFinish}
          disabled={loading}
          className="vp-btn vp-btn-primary w-full justify-center py-3.5 text-base shadow-md"
        >
          {loading ? 'Finalizando...' : 'Ir a mi panel →'}
        </button>
        
        <button 
          className="text-sm font-medium text-[var(--vp-coral)] hover:underline"
        >
          Ver guía rápida de uso
        </button>
      </div>
    </div>
  )
}
