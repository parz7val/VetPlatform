'use client'

import React, { useState, useEffect, useMemo } from 'react'
import { usePathname } from 'next/navigation'
import { FileText, BookOpen, Shield } from 'lucide-react'
import type { PetFile, Prescription } from '@/types'
import type {
  SubTabKey,
  InformesFilter,
  InsuranceSubTab,
  CombinedInformeItem,
} from './docs/types'
import { DocsInformesView } from './docs/DocsInformesView'
import { DocsFolderView } from './docs/DocsFolderView'
import { UploadDocModal } from './docs/UploadDocModal'
import { useToast } from '@/components/ui/toast'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

const SUB_TABS = [
  { key: 'informes' as const, label: 'Informes Médicos', Icon: FileText },
  { key: 'passport' as const, label: 'Pasaporte', Icon: BookOpen },
  { key: 'insurance' as const, label: 'Seguros', Icon: Shield },
]

export interface PetDocsTabProps {
  petId: string
  initialDocs: PetFile[]
  isVet?: boolean
}

export default function PetDocsTab({
  petId,
  initialDocs,
  isVet: propIsVet,
}: PetDocsTabProps) {
  const pathname = usePathname()
  const isVet = propIsVet ?? pathname?.startsWith('/vet')

  const [docs, setDocs] = useState<PetFile[]>(initialDocs)
  const [activeSubTab, setActiveSubTab] = useState<SubTabKey>('informes')
  const [informesFilter, setInformesFilter] = useState<InformesFilter>('all')
  const [insuranceSubTab, setInsuranceSubTab] = useState<InsuranceSubTab>('rc')

  const [prescriptions, setPrescriptions] = useState<Prescription[]>([])
  const [loadingPrescriptions, setLoadingPrescriptions] = useState(false)
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null)
  const [prescriptionToVoid, setPrescriptionToVoid] = useState<string | null>(null)
  const [voidingPrescription, setVoidingPrescription] = useState(false)
  const { toast } = useToast()

  const [showUploadModal, setShowUploadModal] = useState(false)
  const [uploadCategory, setUploadCategory] = useState('passport')

  // Carga asíncrona segura con AbortController
  useEffect(() => {
    if (activeSubTab !== 'informes') return
    const controller = new AbortController()
    setLoadingPrescriptions(true)

    fetch(`/api/vet/prescriptions?pet_id=${petId}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data) => {
        setPrescriptions(data.prescriptions ?? [])
      })
      .catch((err: unknown) => {
        if ((err as Error)?.name === 'AbortError') return
        console.error('[PetDocsTab] Error fetching prescriptions:', err)
      })
      .finally(() => {
        setLoadingPrescriptions(false)
      })

    return () => {
      controller.abort()
    }
  }, [activeSubTab, petId])

  const addToast = (message: string, type: 'success' | 'error' = 'success') => {
    toast(message, type)
  }

  const handleAnularClick = async (prescriptionId: string) => {
    setOpenDropdownId(null)
    setPrescriptionToVoid(prescriptionId)
  }

  const confirmAnularPrescription = async () => {
    if (!prescriptionToVoid) return
    setVoidingPrescription(true)
    try {
      const res = await fetch(`/api/vet/prescriptions?id=${encodeURIComponent(prescriptionToVoid)}`, {
        method: 'DELETE',
      })

      const data = await res.json()
      if (!res.ok) {
        addToast(data.error || 'Error al anular la receta', 'error')
        return
      }

      setPrescriptions((prev) => prev.filter((p) => p.id !== prescriptionToVoid))
      setPrescriptionToVoid(null)
      addToast('Receta anulada con éxito', 'success')
    } catch {
      addToast('Error de conexión al anular la receta', 'error')
    } finally {
      setVoidingPrescription(false)
    }
  }

  const handleOpenUpload = () => {
    let category: string
    if (activeSubTab === 'insurance') {
      category = insuranceSubTab === 'rc' ? 'insurance_rc' : 'insurance_medico'
    } else {
      const categoryMap: Record<string, string> = {
        passport: 'passport',
        informes: 'other',
      }
      category = categoryMap[activeSubTab] ?? 'other'
    }
    setUploadCategory(category)
    setShowUploadModal(true)
  }

  // Filtrado de documentos según la pestaña activa
  const rawInformesFiles = useMemo(() => {
    return docs.filter((d) => {
      return (
        ['health_booklet', 'medical_tests', 'informes', 'reports'].includes(d.category) ||
        !d.category ||
        d.category === 'other'
      )
    })
  }, [docs])

  const combinedInformesItems = useMemo((): CombinedInformeItem[] => {
    const items: CombinedInformeItem[] = []

    if (informesFilter === 'all' || informesFilter === 'reports') {
      for (const doc of rawInformesFiles) {
        items.push({
          id: `file-${doc.id}`,
          type: 'file',
          date: doc.created_at || '1970-01-01',
          raw: doc,
        })
      }
    }

    if (informesFilter === 'all' || informesFilter === 'prescriptions') {
      for (const p of prescriptions) {
        items.push({
          id: `rx-${p.id}`,
          type: 'prescription',
          date: p.created_at || '1970-01-01',
          raw: p,
        })
      }
    }

    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
  }, [informesFilter, rawInformesFiles, prescriptions])

  const folderFiles = useMemo(() => {
    return docs.filter((d) => {
      if (activeSubTab === 'passport') return d.category === 'passport'
      if (activeSubTab === 'insurance') {
        if (insuranceSubTab === 'rc') {
          return d.category === 'insurance_rc' || d.category === 'insurance'
        }
        return d.category === 'insurance_medico'
      }
      return false
    })
  }, [docs, activeSubTab, insuranceSubTab])

  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  return (
    <>
      {/* Subtab Navigator */}
      <div className="flex bg-slate-100/80 backdrop-blur-sm rounded-xl p-1 gap-1 mb-6 border border-slate-200/50">
        {SUB_TABS.map(({ key, label, Icon }) => {
          const isActive = activeSubTab === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSubTab(key)}
              className={`flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-bold transition-all duration-200 cursor-pointer border-none ${
                isActive
                  ? 'bg-white text-slate-800 shadow-sm border border-slate-200/40'
                  : 'bg-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-200/40'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-vp-coral' : 'text-slate-400'} />
              <span className="hidden sm:inline">{label}</span>
              <span className="sm:hidden">{label.slice(0, 4)}...</span>
            </button>
          )
        })}
      </div>

      {activeSubTab === 'informes' ? (
        <DocsInformesView
          petId={petId}
          isVet={!!isVet}
          informesFilter={informesFilter}
          setInformesFilter={setInformesFilter}
          rawInformesFilesCount={rawInformesFiles.length}
          prescriptionsCount={prescriptions.length}
          loadingPrescriptions={loadingPrescriptions}
          combinedItems={combinedInformesItems}
          openDropdownId={openDropdownId}
          setOpenDropdownId={setOpenDropdownId}
          handleAnularClick={handleAnularClick}
          onOpenUpload={handleOpenUpload}
          addToast={addToast}
          today={today}
        />
      ) : (
        <DocsFolderView
          activeSubTab={activeSubTab}
          insuranceSubTab={insuranceSubTab}
          setInsuranceSubTab={setInsuranceSubTab}
          files={folderFiles}
          onOpenUpload={handleOpenUpload}
          addToast={addToast}
        />
      )}

      {/* Modal de subida desacoplado */}
      <UploadDocModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        petId={petId}
        activeSubTab={activeSubTab}
        category={uploadCategory}
        onUploadSuccess={(newDocs) => {
          setDocs((prev) => [...newDocs.reverse(), ...prev])
          addToast('Documento subido con éxito', 'success')
        }}
      />

      <ConfirmDialog
        open={Boolean(prescriptionToVoid)}
        title="Anular receta médica"
        description="¿Estás seguro de que deseas anular esta receta? Esta acción no se puede deshacer."
        confirmLabel="Anular receta"
        variant="danger"
        loading={voidingPrescription}
        onConfirm={confirmAnularPrescription}
        onCancel={() => setPrescriptionToVoid(null)}
      />
    </>
  )
}
