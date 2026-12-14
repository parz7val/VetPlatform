'use client'

import React from 'react'
import { MapPin, MapPinOff, AlertCircle } from 'lucide-react'

interface LiveLocationToggleProps {
  isActive: boolean
  isTracking: boolean
  error: string | null
  isDegraded?: boolean
  setIsActive: (active: boolean) => void
}

export default function LiveLocationToggle({
  isActive,
  isTracking,
  error,
  isDegraded = false,
  setIsActive,
}: LiveLocationToggleProps) {
  const toggle = () => setIsActive(!isActive)

  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div
        onClick={toggle}
        className={`flex items-center justify-between w-full p-2.5 rounded-xl transition-all duration-200 cursor-pointer border select-none ${
          isActive
            ? 'bg-emerald-50/60 border-emerald-100 hover:bg-emerald-50'
            : 'bg-transparent border-slate-100 hover:bg-slate-50'
        }`}
        title={isActive ? 'Detener transmisión de ubicación en tiempo real' : 'Activar transmisión de ubicación en tiempo real'}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={`p-1.5 rounded-lg transition-colors ${isActive ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-100 text-slate-400'}`}>
            {isActive ? <MapPin size={15} /> : <MapPinOff size={15} />}
          </div>
          <div className="flex flex-col text-left min-w-0">
            <span className="font-semibold text-xs text-slate-700 leading-tight">
              Ubicación en vivo
            </span>
            <span className="text-[10px] text-slate-400 font-medium truncate mt-0.5">
              {isActive 
                ? (error ? 'Error' : isTracking ? 'Transmitiendo...' : 'Iniciando...') 
                : 'Desconectado'}
            </span>
          </div>
        </div>

        {/* Switch Control */}
        <div className={`relative w-8 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out shrink-0 ${
          isActive ? 'bg-emerald-500' : 'bg-slate-200'
        }`}>
          <div className={`w-4 h-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 ease-in-out ${
            isActive ? 'translate-x-3' : 'translate-x-0'
          }`} />
        </div>
      </div>

      {/* Status Indicators & Error handling */}
      {isActive && isTracking && !error && !isDegraded && (
        <div className="flex items-center gap-1.5 px-3 py-0.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-[9px] font-semibold text-emerald-600 uppercase tracking-wider">
            GPS Activo
          </span>
        </div>
      )}

      {isActive && isTracking && isDegraded && (
        <div className="flex items-center gap-1.5 px-3 py-1 bg-yellow-50 border border-yellow-100 rounded-lg text-yellow-600 text-[10px] leading-tight">
          <AlertCircle size={12} className="shrink-0" />
          <span className="font-medium">Precisión baja (Red)</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-1.5 px-3 py-1 bg-rose-50 border border-rose-100 rounded-lg text-rose-600 text-[10px] leading-tight">
          <AlertCircle size={12} className="shrink-0" />
          <span className="font-medium">{error}</span>
        </div>
      )}
    </div>
  )
}
