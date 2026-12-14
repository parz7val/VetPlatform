'use client'

import { useState } from 'react'
import { usePathname } from 'next/navigation'
import AiFloatingWidget from '@/components/vet/AiFloatingWidget'
import OwnerVoiceAssistant from '@/components/owner/voice/OwnerVoiceAssistant'

const OWNER_SUGGESTED_PROMPTS = [
  '¿Qué vacunas le tocan a mi mascota?',
  '¿Cómo cuido a mi mascota tras la consulta?',
]

interface PetOption {
  id: string
  name: string
}

interface OwnerFloatingWidgetsProps {
  pets: PetOption[]
  userEmail?: string
  voiceEnabled: boolean
}

export default function OwnerFloatingWidgets({
  pets,
  voiceEnabled,
}: OwnerFloatingWidgetsProps) {
  const pathname = usePathname()
  const [voiceOpen, setVoiceOpen] = useState(false)

  if (pathname.startsWith('/owner/store')) {
    return null
  }

  const petMatch = pathname.match(/^\/owner\/pets\/([a-zA-Z0-9-]+)/)
  let activePet = pets[0]
  if (petMatch) {
    const petIdFromPath = petMatch[1]
    const foundPet = pets.find(p => p.id === petIdFromPath)
    if (foundPet) {
      activePet = foundPet
    }
  }

  const hasActivePet = pets.length > 0 && !!activePet

  // Un solo botón flotante: el chat es la entrada — el asistente de voz se
  // alcanza desde adentro (botón "Hablar"), nunca como un segundo FAB propio.
  // Si no hay ninguna mascota registrada el chat no puede montarse (necesita
  // petId), así que la voz cae a su modo autónomo (su propio botón) en ese
  // caso — sigue siendo alcanzable, solo no comparte el mismo punto de entrada.
  return (
    <>
      {voiceEnabled && (
        <OwnerVoiceAssistant
          {...(hasActivePet ? { open: voiceOpen, onOpenChange: setVoiceOpen } : {})}
        />
      )}
      {hasActivePet && (
        <AiFloatingWidget
          key={activePet.id}
          petId={activePet.id}
          petName={activePet.name}
          endpoint="/api/owner/ai-chat"
          title="Asistente VetPlatform"
          suggestedPrompts={OWNER_SUGGESTED_PROMPTS}
          showDictation={false}
          onOpenVoice={voiceEnabled ? () => setVoiceOpen(true) : undefined}
        />
      )}
    </>
  )
}
