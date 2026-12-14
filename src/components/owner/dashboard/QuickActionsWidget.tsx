'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { FileText, Camera, Stethoscope, Utensils, type LucideIcon } from 'lucide-react'
import PetSelectorModal from './PetSelectorModal'
import type { DashboardPet } from './PetSummaryWidget'

type ActionKey = 'documentos' | 'fotos' | 'servicios' | 'nutrition'

interface ActionConfig {
  key: ActionKey
  label: string
  Icon: LucideIcon
  petTab?: 'docs' | 'galeria' | 'recetas'
  route?: string
}

const ACTIONS: ActionConfig[] = [
  { key: 'documentos', label: 'Documentos', Icon: FileText, petTab: 'docs' },
  { key: 'fotos', label: 'Fotos', Icon: Camera, petTab: 'galeria' },
  { key: 'servicios', label: 'Servicios', Icon: Stethoscope, route: '/directorio' },
  { key: 'nutrition', label: 'Home nutrition', Icon: Utensils, petTab: 'recetas' },
]

export default function QuickActionsWidget({
  pets = [],
}: {
  pets?: DashboardPet[]
}) {
  const router = useRouter()
  const [pendingAction, setPendingAction] = useState<ActionConfig | null>(null)

  const handleAction = (action: ActionConfig) => {
    if (action.route) {
      router.push(action.route)
      return
    }

    if (action.petTab) {
      if (!pets || pets.length === 0) {
        router.push('/owner/pets/new')
        return
      }
      if (pets.length === 1) {
        router.push(`/owner/pets/${pets[0].id}?tab=${action.petTab}`)
        return
      }
      setPendingAction(action)
    }
  }

  return (
    <section aria-label="Acciones rápidas" className="w-full">
      <h3 className="m-0 text-base sm:text-lg font-extrabold text-slate-900 mb-3">
        Acciones rápidas
      </h3>

      <div className="grid grid-cols-4 gap-2.5 sm:gap-3.5">
        {ACTIONS.map((action) => {
          const { key, label, Icon } = action
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleAction(action)}
              className="bg-white rounded-2xl border border-slate-100 p-3 sm:p-4 flex flex-col items-center justify-center text-center shadow-xs hover:shadow-md transition-all duration-200 cursor-pointer group hover:border-slate-200"
            >
              <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl bg-red-50 text-[var(--vp-coral)] border border-red-100 flex items-center justify-center mb-2 group-hover:scale-105 transition-transform shrink-0">
                <Icon size={20} className="sm:w-6 sm:h-6" strokeWidth={2.2} />
              </div>

              <span className="text-xs sm:text-[13px] font-bold text-slate-800 leading-tight">
                {label}
              </span>
            </button>
          )
        })}
      </div>

      {pendingAction && (
        <PetSelectorModal
          pets={pets}
          actionLabel={pendingAction.label}
          onSelect={(petId: string) => {
            const tab = pendingAction.petTab
            setPendingAction(null)
            if (tab) {
              router.push(`/owner/pets/${petId}?tab=${tab}`)
            }
          }}
          onClose={() => setPendingAction(null)}
        />
      )}
    </section>
  )
}

