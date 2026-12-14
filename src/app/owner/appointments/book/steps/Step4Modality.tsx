import React from 'react'
import { MapPin, Video, Home, Navigation } from 'lucide-react'

interface Step4ModalityProps {
  modality: 'presencial' | 'videollamada' | null
  vetHasPresencial: boolean
  vetHasVideollamada: boolean
  isHomeServiceEnabled?: boolean
  homeAddress?: string
  onSelectModality: (modality: 'presencial' | 'videollamada') => void
  onHomeAddressChange?: (address: string) => void
}

export function Step4Modality({
  modality,
  vetHasPresencial,
  vetHasVideollamada,
  isHomeServiceEnabled = false,
  homeAddress = '',
  onSelectModality,
  onHomeAddressChange,
}: Step4ModalityProps) {
  return (
    <div className="space-y-4 animate-in fade-in">
      <div>
        <h2 className="text-sm font-bold text-slate-800">¿Cómo prefieres tu atención?</h2>
        <p className="text-xs text-slate-500 mt-0.5">Elige la modalidad para tu cita programada.</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          disabled={!vetHasPresencial}
          onClick={() => onSelectModality('presencial')}
          className={`p-5 rounded-2xl border-2 text-left transition-all space-y-2.5 ${
            !vetHasPresencial
              ? 'border-slate-100 bg-slate-50/50 opacity-60 cursor-not-allowed'
              : modality === 'presencial'
                ? 'border-vp-coral bg-vp-coral-soft/10 shadow-2xs cursor-pointer'
                : 'border-slate-100 hover:bg-slate-50 bg-white cursor-pointer'
          }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${!vetHasPresencial ? 'bg-slate-200 text-slate-400' : modality === 'presencial' ? 'bg-vp-coral text-white' : 'bg-slate-100 text-slate-500'}`}>
            <MapPin size={16} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800 block">Atención Presencial</span>
              {!vetHasPresencial && (
                <span className="text-[9px] font-bold uppercase tracking-wider text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded">No disponible</span>
              )}
            </div>
            <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
              {!vetHasPresencial
                ? 'Este veterinario no ofrece servicios presenciales.'
                : isHomeServiceEnabled
                  ? 'Atención presencial a domicilio o en clínica.'
                  : 'Asiste a la clínica física para una revisión en directo.'}
            </span>
          </div>
        </button>

        <button
          type="button"
          disabled={!vetHasVideollamada}
          onClick={() => onSelectModality('videollamada')}
          className={`p-5 rounded-2xl border-2 text-left transition-all space-y-2.5 ${
            !vetHasVideollamada
              ? 'border-slate-100 bg-slate-50/50 opacity-60 cursor-not-allowed'
              : modality === 'videollamada'
                ? 'border-vp-coral bg-vp-coral-soft/10 shadow-2xs cursor-pointer'
                : 'border-slate-100 hover:bg-slate-50 bg-white cursor-pointer'
          }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${!vetHasVideollamada ? 'bg-slate-200 text-slate-400' : modality === 'videollamada' ? 'bg-vp-coral text-white' : 'bg-slate-100 text-slate-500'}`}>
            <Video size={16} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800 block">Videollamada Virtual</span>
              {!vetHasVideollamada && (
                <span className="text-[9px] font-bold uppercase tracking-wider text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded">No disponible</span>
              )}
            </div>
            <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
              {!vetHasVideollamada
                ? 'Este veterinario no ofrece videoconsultas virtuales.'
                : 'Conéctate de forma remota por videollamada interactiva.'}
            </span>
          </div>
        </button>
      </div>

      {/* Manual Home Address Section when Presencial & Home Service */}
      {modality === 'presencial' && isHomeServiceEnabled && (
        <div className="p-4 rounded-2xl border border-rose-200 bg-rose-50/50 space-y-2.5 animate-in fade-in">
          <div className="flex items-center gap-2 text-rose-900">
            <Home size={16} className="text-vp-coral shrink-0" />
            <span className="text-xs font-bold">Dirección de Atención a Domicilio</span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed">
            Indica la dirección exacta o punto de referencia a donde debe desplazarse el veterinario.
          </p>
          <div className="relative">
            <input
              type="text"
              value={homeAddress}
              onChange={e => onHomeAddressChange?.(e.target.value)}
              placeholder="Ej. Av. Las Américas, Res. Los Pinos, Apto 3B (al lado de la farmacia)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs text-slate-800 outline-none focus:border-vp-coral focus:ring-1 focus:ring-vp-coral"
            />
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-medium">
            <Navigation size={12} className="text-vp-coral" />
            <span>El veterinario calculará la ruta directamente a esta ubicación.</span>
          </div>
        </div>
      )}
    </div>
  )
}

