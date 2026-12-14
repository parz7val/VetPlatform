import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'

export type Tab = 'info' | 'galeria' | 'docs' | 'historial' | 'citas' | 'recetas'

export function useOwnerPetView() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const validTabs: Tab[] = ['info', 'galeria', 'docs', 'historial', 'citas', 'recetas']
  const fromQuickAction = searchParams.has('tab')
  const initialTab = (() => {
    const t = searchParams.get('tab') as Tab | null
    return t && validTabs.includes(t) ? t : 'info'
  })()
  const [tab, setTab] = useState<Tab>(initialTab)

  return {
    tab,
    setTab,
    fromQuickAction,
    router
  }
}
