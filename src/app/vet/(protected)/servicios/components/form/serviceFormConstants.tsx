'use client'

import React from 'react'
import {
  Monitor,
  Video,
  Stethoscope,
  Sparkles,
  Syringe,
  Scissors,
  Microscope,
  Flame,
  HeartPulse,
} from 'lucide-react'
import type { ClinicalCategory } from '@/services/vet/services.utils'

export const CLINICAL_CATEGORY_ICONS: Record<ClinicalCategory, React.ReactNode> = {
  consulta: <Stethoscope size={15} className="text-sky-500 shrink-0" />,
  preventiva: <Syringe size={15} className="text-emerald-500 shrink-0" />,
  cirugia: <Scissors size={15} className="text-rose-500 shrink-0" />,
  diagnostico: <Microscope size={15} className="text-blue-500 shrink-0" />,
  emergencia: <Flame size={15} className="text-red-500 shrink-0" />,
  odontologia: <Sparkles size={15} className="text-teal-500 shrink-0" />,
  rehabilitacion: <HeartPulse size={15} className="text-indigo-500 shrink-0" />,
}

export const SERVICE_COLORS = [
  { value: '#3b82f6', label: 'Azul' },
  { value: '#ef4444', label: 'Rojo' },
  { value: '#eab308', label: 'Amarillo' },
  { value: '#10b981', label: 'Verde' },
  { value: '#8b5cf6', label: 'Morado' },
]

export const CANCELLATION_OPTIONS: { value: '2h' | '8h' | '24h' | 'never'; label: string; sublabel: string }[] = [
  { value: '2h',    label: '2 horas',   sublabel: 'Hasta 2h antes' },
  { value: '8h',    label: '8 horas',   sublabel: 'Hasta 8h antes' },
  { value: '24h',   label: '24 horas',  sublabel: 'Hasta 24h antes' },
  { value: 'never', label: 'No aplica', sublabel: 'Sin cancelación' },
]

export const MODALITY_OPTIONS: { value: 'presencial' | 'videollamada' | 'ambas'; label: string; icon: React.ReactNode }[] = [
  { value: 'presencial',   label: 'Presencial',    icon: <Monitor size={14} /> },
  { value: 'videollamada', label: 'Videollamada',  icon: <Video size={14} /> },
  { value: 'ambas',        label: 'Ambas',         icon: <><Monitor size={13} /><Video size={13} /></> },
]

export const DURATION_OPTIONS = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min (1 hora)' },
  { value: '90', label: '90 min (1.5 horas)' },
  { value: '120', label: '120 min (2 horas)' },
]

export const REST_OPTIONS = [
  { value: '0', label: '0 min (Sin descanso)' },
  { value: '5', label: '5 min' },
  { value: '10', label: '10 min' },
  { value: '15', label: '15 min' },
  { value: '20', label: '20 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '60 min' },
]
