'use client'

import React, { useCallback } from 'react'
import { X, Loader2, FileCheck, Printer } from 'lucide-react'
import type { PhysicalExam } from '@/types'
import { ClinicalReportDocument } from '@/components/vet/informes'
import type { ClinicalReportData } from '@/components/vet/informes'
import { formatDateTime, formatDate } from '@/lib/utils/date'

export type VisitType = 'consultation' | 'inmediata' | 'surgery' | 'followup' | 'vaccination' | 'checkup'

export type MedicalRecordItem = {
  id: string
  visit_date: string
  visit_type: VisitType
  reason: string
  diagnosis: string | null
  notes?: string | null
  treatment?: string | null
  prognosis?: string | null
  medications?: { name: string; dose?: string; frequency?: string; duration?: string; route?: string }[]
  vaccines?: any[]
  physical_exam?: PhysicalExam | null
  is_published?: boolean
  vet?: {
    full_name?: string | null
    license_number?: string | null
    specialty?: string | null
    signature_url?: string | null
  } | null
  pets: {
    name: string
    species: string
    breed?: string | null
    gender?: string | null
    age?: string | null
    microchip?: string | null
    photo_url?: string | null
    owner_id?: string
    profiles?: { full_name: string; phone?: string | null } | null
  } | null
}

function mapToReportData(report: MedicalRecordItem): ClinicalReportData {
  const exam = (report.physical_exam ?? {}) as Partial<PhysicalExam>

  // Build treatment plan array from treatment text + medications
  const treatmentPlan: string[] = []
  if (report.treatment) treatmentPlan.push(report.treatment)
  if (report.medications && report.medications.length > 0) {
    report.medications.forEach(m => {
      const parts = [m.name]
      if (m.dose) parts.push(m.dose)
      if (m.route) parts.push(`(${m.route})`)
      if (m.frequency) parts.push(`— ${m.frequency}`)
      if (m.duration) parts.push(`× ${m.duration}`)
      treatmentPlan.push(parts.join(' '))
    })
  }

  // Build antecedents from notes and vitals
  const antecedents: string[] = []
  if (report.notes) antecedents.push(report.notes)

  const formattedDate = report.visit_date?.includes(':')
    ? formatDateTime(report.visit_date, 'es-ES', report.visit_date)
    : formatDate(report.visit_date, 'short', report.visit_date)

  return {
    id: report.id,
    consultationDate: formattedDate,
    vetName: report.vet?.full_name ?? undefined,
    vetLicenseNumber: report.vet?.license_number ?? undefined,
    specialty: report.vet?.specialty ?? undefined,
    vetSignatureUrl: report.vet?.signature_url ?? undefined,

    // Paciente
    petName: report.pets?.name,
    species: report.pets?.species,
    breed: report.pets?.breed ?? undefined,
    gender: report.pets?.gender ?? undefined,
    age: report.pets?.age ?? undefined,
    weight: exam.weight ? `${exam.weight} kg` : undefined,
    microchip: report.pets?.microchip ?? undefined,
    ownerName: report.pets?.profiles?.full_name ?? undefined,
    ownerPhone: report.pets?.profiles?.phone ?? undefined,

    // Clínica
    antecedents: antecedents.length > 0 ? antecedents : undefined,
    reasonForVisit: report.reason,
    primaryDiagnosis: report.diagnosis ?? undefined,
    treatmentPlan: treatmentPlan.length > 0 ? treatmentPlan : undefined,
  }
}

export default function ReportPreviewModal({
  report,
  onClose,
  onPublish,
  publishingId,
}: {
  report: MedicalRecordItem
  onClose: () => void
  onPublish: (id: string) => Promise<void>
  publishingId: string | null
}) {
  const isPublished = report.is_published === true
  const isPublishing = publishingId === report.id

  const handlePrint = useCallback(() => {
    window.print()
  }, [])

  const reportData = mapToReportData(report)

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: 'rgba(15,15,25,0.6)', backdropFilter: 'blur(6px)' }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-slate-100 rounded-3xl border border-slate-200/80 shadow-2xl flex flex-col overflow-hidden max-h-[92vh] animate-in zoom-in-95 duration-200"
        onClick={e => e.stopPropagation()}
      >
        {/* Toolbar del Modal — oculto al imprimir */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-200 bg-white shrink-0 no-print">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {isPublished ? 'Informe Publicado' : 'Borrador — Previsualización'}
            </span>
            {!isPublished && (
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-100 text-amber-700">
                No publicado
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors border-none cursor-pointer"
            >
              <Printer size={13} />
              Imprimir / PDF
            </button>
            {!isPublished ? (
              <button
                type="button"
                disabled={isPublishing}
                onClick={async () => { await onPublish(report.id) }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-bold text-white rounded-lg transition-all hover:opacity-90 active:scale-[0.98] disabled:opacity-50 border-none cursor-pointer"
                style={{ background: 'var(--vp-coral)' }}
              >
                {isPublishing ? (
                  <><Loader2 size={13} className="animate-spin" /><span>Publicando...</span></>
                ) : (
                  <><FileCheck size={13} strokeWidth={2.5} /><span>Publicar</span></>
                )}
              </button>
            ) : (
              <span className="px-3 py-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 rounded-lg border border-emerald-100">
                ✓ Publicado
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors border-none bg-transparent cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Documento A4 */}
        <div className="flex-1 overflow-y-auto bg-slate-100 py-6 px-4">
          <ClinicalReportDocument data={reportData} />
        </div>
      </div>
    </div>
  )
}
