'use client'

interface Props {
  onNext: () => void
}

export default function StepPendingReview({ onNext }: Props) {
  return (
    <div className="max-w-md mx-auto text-center py-12">
      <div className="flex justify-center mb-6">
        <div className="relative">
          <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-orange-500 animate-[spin_3s_linear_infinite]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path>
            </svg>
          </div>
          <div className="absolute top-0 right-0 w-6 h-6 bg-white rounded-full flex items-center justify-center shadow-sm">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-orange-500"></span>
            </span>
          </div>
        </div>
      </div>

      <h2 className="vp-h1 mb-4 text-gray-900">Documentación en revisión</h2>
      
      <p className="text-gray-600 mb-6 text-lg">
        Hemos recibido tus documentos. Nuestro equipo médico está validando tu identidad y credenciales.
      </p>

      <div className="bg-gray-50 rounded-xl p-6 text-left mb-8 border border-gray-100">
        <h3 className="font-semibold text-gray-800 mb-3 text-sm uppercase tracking-wider">Tiempo estimado</h3>
        <p className="text-gray-700 font-medium text-lg">24 - 48 horas laborables</p>
        <p className="text-sm text-gray-500 mt-2">Te enviaremos un correo electrónico cuando tu perfil haya sido aprobado.</p>
      </div>

      <div className="border-t border-gray-200 pt-8">
        <p className="text-gray-600 mb-4">
          Mientras tanto, puedes continuar completando la información pública de tu perfil para ganar tiempo.
        </p>
        
        <button 
          onClick={onNext}
          className="vp-btn vp-btn-primary w-full justify-center py-3"
        >
          Continuar con mi perfil público →
        </button>
      </div>
    </div>
  )
}
