import React from 'react'
import { Clock, Video } from 'lucide-react'

interface Step3TypeProps {
  appointmentType: 'programada' | 'inmediata'
  vetHasVideollamada: boolean
  onSelectType: (type: 'programada' | 'inmediata') => void
}

export function Step3Type({ appointmentType, vetHasVideollamada, onSelectType }: Step3TypeProps) {
  return (
    <div className="space-y-5 animate-in fade-in">
      <div>
        <h2 className="text-sm font-bold text-slate-800">Tipo de Atención</h2>
        <p className="text-xs text-slate-500 mt-0.5">¿Qué tipo de consulta necesitas programar hoy?</p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <button
          type="button"
          onClick={() => onSelectType('programada')}
          className={`p-5 rounded-2xl border-2 text-left cursor-pointer transition-all space-y-2 ${
            appointmentType === 'programada'
              ? 'border-vp-coral bg-vp-coral-soft/10 shadow-2xs'
              : 'border-slate-100 hover:bg-slate-50 bg-white'
          }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${appointmentType === 'programada' ? 'bg-vp-coral text-white' : 'bg-slate-100 text-slate-500'}`}>
            <Clock size={16} />
          </div>
          <div>
            <span className="font-bold text-xs text-slate-800 block">Programar Cita</span>
            <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
              Agenda un horario a futuro con un veterinario de tu red.
            </span>
          </div>
        </button>

        <button
          type="button"
          disabled={!vetHasVideollamada}
          onClick={() => onSelectType('inmediata')}
          className={`p-5 rounded-2xl border-2 text-left transition-all space-y-2 ${
            !vetHasVideollamada
              ? 'border-slate-100 bg-slate-50/50 opacity-60 cursor-not-allowed'
              : appointmentType === 'inmediata'
                ? 'border-vp-coral bg-vp-coral-soft/10 shadow-2xs cursor-pointer'
                : 'border-slate-100 hover:bg-slate-50 bg-white cursor-pointer'
          }`}
        >
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${!vetHasVideollamada ? 'bg-slate-200 text-slate-400' : appointmentType === 'inmediata' ? 'bg-vp-coral text-white' : 'bg-slate-100 text-slate-500'}`}>
            <Video size={16} />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800 block">Llamada Inmediata</span>
              {!vetHasVideollamada && (
                <span className="text-[9px] font-bold uppercase tracking-wider text-rose-500 bg-rose-50 px-1.5 py-0.5 rounded">No disponible</span>
              )}
            </div>
            <span className="text-[10px] text-slate-500 block mt-1 leading-normal">
              {!vetHasVideollamada
                ? 'Este veterinario no realiza videoconsultas virtuales.'
                : 'Videoconsulta de urgencia o rápida ahora mismo con veterinario.'}
            </span>
          </div>
        </button>
      </div>
    </div>
  )
}
