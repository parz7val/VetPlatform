import React from 'react'
import { Sparkles } from 'lucide-react'

interface Step1WelcomeProps {
  onShowManual: () => void
}

export function Step1Welcome({ onShowManual }: Step1WelcomeProps) {
  return (
    <div className="space-y-6 text-center py-4 animate-in fade-in slide-in-from-bottom-3">
      <div className="w-16 h-16 bg-vp-coral-soft/30 rounded-full flex items-center justify-center mx-auto text-vp-coral">
        <Sparkles size={32} className="animate-pulse" />
      </div>
      <div className="space-y-2 max-w-md mx-auto">
        <h2 className="text-lg font-bold text-slate-800" style={{ fontFamily: 'var(--vp-font-display)' }}>
          Agenda la salud de tu mascota
        </h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          Nuestra plataforma te conecta con los mejores veterinarios de forma rápida y segura. Sigue los pasos para solicitar una cita en modalidad virtual o presencial.
        </p>
      </div>

      <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 text-left space-y-3 max-w-md mx-auto">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">Beneficios de agendar</span>
        <ul className="space-y-2 text-xs text-slate-600">
          <li className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-vp-coral" />
            <span>Atención presencial u online flexible</span>
          </li>
          <li className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-vp-coral" />
            <span>Control de veterinario de cabecera asignado</span>
          </li>
          <li className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-vp-coral" />
            <span>Videollamadas inmediatas de emergencia</span>
          </li>
        </ul>
      </div>

      <div className="pt-2 space-y-1">
        <p className="text-[11px] text-slate-400 font-semibold">Presiona "Siguiente" para elegir tu mascota.</p>
        <p className="text-[11px] text-slate-400">
          Para saber más acerca de cómo agendar citas presione{' '}
          <button
            type="button"
            onClick={onShowManual}
            className="text-vp-coral font-bold hover:underline cursor-pointer bg-transparent border-none p-0 inline text-[11px]"
          >
            aquí
          </button>
          .
        </p>
      </div>
    </div>
  )
}
