import React from 'react'
import { Coffee, Sun, Soup, Moon } from 'lucide-react'

interface DosageScheduleIconsProps {
  frequency?: string
  dose?: string
}

export default function DosageScheduleIcons({ frequency = '' }: DosageScheduleIconsProps) {
  const freqLower = frequency.toLowerCase()

  // Default values based on frequency parsing
  let breakfast = 0
  let lunch = 0
  let dinner = 0
  let night = 0

  if (freqLower.includes('cada 24') || freqLower.includes('1 al día') || freqLower.includes('una vez al día') || freqLower.includes('diaria')) {
    breakfast = 1
  } else if (freqLower.includes('cada 12') || freqLower.includes('2 al día') || freqLower.includes('dos veces')) {
    breakfast = 1
    dinner = 1
  } else if (freqLower.includes('cada 8') || freqLower.includes('3 al día') || freqLower.includes('tres veces')) {
    breakfast = 1
    lunch = 1
    dinner = 1
  } else if (freqLower.includes('desayuno')) {
    breakfast = 1
    if (freqLower.includes('cena')) dinner = 1
    if (freqLower.includes('almuerzo')) lunch = 1
    if (freqLower.includes('noche')) night = 1
  } else {
    // Default fallback
    breakfast = 1
  }

  const items = [
    { label: 'Desayuno', count: breakfast, Icon: Coffee },
    { label: 'Almuerzo', count: lunch, Icon: Sun },
    { label: 'Cena', count: dinner, Icon: Soup },
    { label: 'Noche', count: night, Icon: Moon },
  ]

  return (
    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2 shrink-0">
      {items.map((item, idx) => (
        <div key={idx} className="flex flex-col items-center min-w-[40px]">
          <div className={`p-1.5 rounded-lg ${item.count > 0 ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-400'}`}>
            <item.Icon size={14} />
          </div>
          <span className="text-[8px] font-bold text-slate-500 mt-1 uppercase tracking-tight">{item.label}</span>
          <span className={`text-xs font-extrabold mt-0.5 ${item.count > 0 ? 'text-slate-900' : 'text-slate-400'}`}>
            {item.count}
          </span>
        </div>
      ))}
    </div>
  )
}
