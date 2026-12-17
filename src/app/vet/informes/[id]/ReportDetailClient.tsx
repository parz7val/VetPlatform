'use client'

import React, { useState, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Printer, FileCheck, Loader2, FilePlus } from 'lucide-react'
import { ClinicalReportDocument, type ClinicalReportData, type ClinicalAddendum } from '@/components/vet/informes'
import ReportShareClient from '@/components/vet/pets/ReportShareClient'
import AddendumModal from './components/AddendumModal'
import { formatDate } from '@/lib/utils/date'

interface ReportDetailClientProps {
  report: any
  isVet: boolean
  signatureSignedUrl: string | null
}

export default function ReportDetailClient({
  report: r,
  isVet,
  signatureSignedUrl,
}: ReportDetailClientProps) {
  const router = useRouter()
  const [isPublished, setIsPublished] = useState<boolean>(r.is_published === true)
  const [isPublishing, setIsPublishing] = useState<boolean>(false)
  const [isAddendumModalOpen, setIsAddendumModalOpen] = useState(false)
  const addendaList = r.record_addenda ?? []

  const handleBack = useCallback(() => {
    if (typeof window !== 'undefined' && window.history.length > 2) {
      router.back()
    } else {
      router.push(isVet ? '/vet/informes' : '/owner/dashboard')
    }
  }, [router, isVet])

  const handlePublish = async () => {
    if (isPublishing || isPublished) return
    setIsPublishing(true)
    try {
      const res = await fetch(`/api/vet/informes/${r.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_published: true }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Error al publicar el informe')
      setIsPublished(true)
      router.refresh()
    } catch (err: any) {
      alert(err.message || 'No se pudo publicar el informe')
    } finally {
      setIsPublishing(false)
    }
  }

  const handleAddendumSuccess = () => {
    router.refresh()
  }

  const handlePrint = () => {
    window.print()
  }

  const exam = r.physical_exam ?? {}
  const treatmentPlan: string[] = []
  if (r.treatment) treatmentPlan.push(r.treatment)
  if (Array.isArray(r.medications) && r.medications.length > 0) {
    r.medications.forEach((m: any) => {
      const parts = [m.name]
      if (m.dose) parts.push(m.dose)
      if (m.route) parts.push(`(${m.route})`)
      if (m.frequency) parts.push(`— ${m.frequency}`)
      if (m.duration) parts.push(`× ${m.duration}`)
      treatmentPlan.push(parts.join(' '))
    })
  }

  const antecedents: string[] = []
  if (r.notes) antecedents.push(r.notes)

  const formattedDate = r.visit_date?.includes('T')
    ? formatDate(
        r.visit_date,
        {
          customOptions: {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          },
        },
        r.visit_date
      )
    : formatDate(r.visit_date, 'short', r.visit_date ?? '')

  const mappedAddenda: ClinicalAddendum[] = (addendaList ?? []).map((add: any) => ({
    id: add.id,
    body: add.body,
    created_at: add.created_at,
    authorName: add.author?.full_name,
    licenseNumber: add.author?.license_number,
  }))

  const reportData: ClinicalReportData = {
    id: r.id,
    consultationDate: formattedDate,
    vetName: r.vet?.full_name ?? r.profiles?.full_name ?? undefined,
    vetLicenseNumber: r.vet?.license_number ?? undefined,
    specialty: r.vet?.specialty ?? undefined,
    vetSignatureUrl: signatureSignedUrl ?? r.vet?.signature_url ?? undefined,

    petName: r.pets?.name,
    species: r.pets?.species,
    breed: r.pets?.breed ?? undefined,
    gender: r.pets?.gender ?? undefined,
    age: r.pets?.age ?? undefined,
    weight: exam.weight ? `${exam.weight} kg` : undefined,
    microchip: r.pets?.microchip ?? undefined,
    ownerName: r.pets?.profiles?.full_name ?? undefined,
    ownerPhone: r.pets?.profiles?.phone ?? undefined,

    antecedents: antecedents.length > 0 ? antecedents : undefined,
    reasonForVisit: r.reason,
    primaryDiagnosis: r.diagnosis ?? undefined,
    treatmentPlan: treatmentPlan.length > 0 ? treatmentPlan : undefined,
    addenda: mappedAddenda.length > 0 ? mappedAddenda : undefined,
  }

  return (
    <div className="min-h-screen bg-slate-100 py-6 px-4 print:p-0 print:m-0 print:min-h-0 print:h-auto print:bg-white">
      {/* TOOLBAR NAVEGACIÓN Y ACCIONES */}
      <div className="max-w-[800px] mx-auto mb-6 flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl shadow-sm border border-slate-200 no-print print:hidden">
        {/* Botón Volver Dinámico */}
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border-none cursor-pointer"
        >
          <ArrowLeft size={15} />
          <span>Volver</span>
        </button>

        {/* Acciones: Estado, Publicar, Agregar Adenda, Imprimir, Compartir */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Badge de Estado */}
          {isPublished ? (
            <span className="px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 rounded-lg border border-emerald-200">
              ✓ Publicado
            </span>
          ) : (
            <span className="px-3 py-1.5 text-xs font-bold text-amber-700 bg-amber-50 rounded-lg border border-amber-200">
              Borrador
            </span>
          )}

          {/* Botón Publicar (Solo si es vet y está en borrador) */}
          {isVet && !isPublished && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white rounded-lg shadow-sm transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 border-none cursor-pointer"
              style={{ background: 'var(--vp-coral)' }}
            >
              {isPublishing ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  <span>Publicando...</span>
                </>
              ) : (
                <>
                  <FileCheck size={14} strokeWidth={2.5} />
                  <span>Publicar Informe</span>
                </>
              )}
            </button>
          )}

          {/* Botón Agregar Adenda (Solo si es vet y ya está publicado) */}
          {isVet && isPublished && (
            <button
              type="button"
              onClick={() => setIsAddendumModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg shadow-2xs transition-colors cursor-pointer"
            >
              <FilePlus size={14} />
              <span>+ Agregar Adenda</span>
            </button>
          )}

          {/* Botón Imprimir */}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg shadow-2xs transition-colors cursor-pointer"
          >
            <Printer size={14} />
            <span>Imprimir / PDF</span>
          </button>

          {/* Componente Compartir */}
          <ReportShareClient
            reportId={r.id}
            petName={r.pets?.name ?? 'Mascota'}
            vetName={r.vet?.full_name ?? r.profiles?.full_name ?? 'Veterinario'}
            visitDateFormatted={formattedDate}
            reason={r.reason || 'Informe Clínico'}
          />
        </div>
      </div>

      {/* DOCUMENTO CLINICO OFICIAL A4 */}
      <ClinicalReportDocument data={reportData} />

      {/* MODAL AGREGAR ADENDA */}
      {isVet && (
        <AddendumModal
          reportId={r.id}
          isOpen={isAddendumModalOpen}
          onClose={() => setIsAddendumModalOpen(false)}
          onSuccess={handleAddendumSuccess}
        />
      )}
    </div>
  )
}
