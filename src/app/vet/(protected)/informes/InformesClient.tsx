'use client'

import React, { useEffect, useState, useMemo } from 'react'
import { Calendar, AlertTriangle } from 'lucide-react'
import FilterDropdown from '@/components/shared/FilterDropdown'
import PageHeader from '@/components/shared/PageHeader'
import { getPrescriptionExpiryDate } from '@/lib/prescriptions'
import { publishInformeAction } from '@/app/actions/informes'
import type { InformesDashboardMetrics } from '@/services/vet/informes.service'
import { parseSafeDate, formatDate as formatUtilDate } from '@/lib/utils/date'
import AIChatModal from './components/AIChatModal'
import RxAIModal from './components/RxAIModal'
import ReportPreviewModal, { type MedicalRecordItem, type VisitType } from './components/ReportPreviewModal'
import { InformesMetricsGrid } from './components/InformesMetricsGrid'
import { InformesTemplatesAndAiBanner } from './components/InformesTemplatesAndAiBanner'
import { ReportsHistoryPanel } from './components/ReportsHistoryPanel'
import { PrescriptionsHistoryPanel } from './components/PrescriptionsHistoryPanel'
import type { PrescriptionItem } from './components/informesConfig'

export interface InformesClientProps {
  initialData: {
    reports: MedicalRecordItem[]
    prescriptions: PrescriptionItem[]
    metrics: InformesDashboardMetrics | null
    partialErrors?: { reports?: string; prescriptions?: string }
  }
}

export default function InformesClient({ initialData }: InformesClientProps) {
  const [reports, setReports] = useState<MedicalRecordItem[]>(initialData.reports ?? [])
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>(initialData.prescriptions ?? [])
  const [metrics, setMetrics] = useState<InformesDashboardMetrics>(
    initialData.metrics ?? {
      reportsCount: 0,
      reportsGrowth: 0,
      activePrescriptions: 0,
      activePrescriptionsGrowth: 0,
      aiRatio: 0,
      aiRatioGrowth: 0,
      activePatients: 0,
      activePatientsGrowth: 0,
    },
  )

  useEffect(() => {
    setReports(initialData.reports ?? [])
    setPrescriptions(initialData.prescriptions ?? [])
    if (initialData.metrics) setMetrics(initialData.metrics)
  }, [initialData])

  const [aiOpen, setAiOpen] = useState(false)
  const [rxAiOpen, setRxAiOpen] = useState(false)
  const [previewReport, setPreviewReport] = useState<MedicalRecordItem | null>(null)
  const [publishingId, setPublishingId] = useState<string | null>(null)

  async function handlePublish(id: string) {
    setPublishingId(id)
    try {
      const res = await publishInformeAction(id)
      if (res.success) {
        setReports(prev => prev.map(r => r.id === id ? { ...r, is_published: true } : r))
        setPreviewReport(prev => prev && prev.id === id ? { ...prev, is_published: true } : prev)
      } else {
        alert(res.error || 'Error al publicar el informe')
      }
    } catch (err) {
      console.error(err)
      alert('Error de conexión')
    } finally {
      setPublishingId(null)
    }
  }

  const [searchReport, setSearchReport] = useState('')
  const [searchPrescription, setSearchPrescription] = useState('')
  const [dateRangeFilter, setDateRangeFilter] = useState<'all' | '30days' | 'thisMonth' | 'thisYear'>('all')
  const [speciesFilter, setSpeciesFilter] = useState<'all' | 'dog' | 'cat' | 'other'>('all')
  const [typeFilter, setTypeFilter] = useState<'all' | VisitType>('all')
  const [aiFilter] = useState<'all' | 'ai' | 'no_ai'>('all')
  const [activePrescriptionTab, setActivePrescriptionTab] = useState<'all' | 'active' | 'completed'>('all')
  const [rxDateFilter] = useState<'all' | '30days' | 'thisYear'>('all')

  const [reportsPage, setReportsPage] = useState(1)
  const [prescriptionsPage, setPrescriptionsPage] = useState(1)
  const pageSize = 5

  const filteredReports = useMemo(() => {
    return reports.filter(r => {
      const search = searchReport.toLowerCase().trim()
      const matchesSearch =
        !search ||
        r.reason.toLowerCase().includes(search) ||
        (r.diagnosis && r.diagnosis.toLowerCase().includes(search)) ||
        (r.pets && r.pets.name.toLowerCase().includes(search)) ||
        (r.pets?.profiles?.full_name && r.pets.profiles.full_name.toLowerCase().includes(search))
      if (!matchesSearch) return false

      if (dateRangeFilter !== 'all') {
        const reportDate = parseSafeDate(r.visit_date)
        if (!reportDate) return false
        const now = new Date()
        if (dateRangeFilter === '30days' && reportDate < new Date(now.getTime() - 30 * 86400_000)) return false
        if (dateRangeFilter === 'thisYear' && reportDate.getFullYear() !== now.getFullYear()) return false
      }

      if (speciesFilter !== 'all') {
        const spec = r.pets?.species?.toLowerCase()
        if (speciesFilter === 'other') {
          if (spec === 'dog' || spec === 'cat') return false
        } else if (!spec || spec !== speciesFilter.toLowerCase()) {
          return false
        }
      }

      if (typeFilter !== 'all' && r.visit_type !== typeFilter) return false

      if (aiFilter !== 'all') {
        const isAi =
          r.notes?.toLowerCase().includes('ia') ||
          r.notes?.toLowerCase().includes('inteligencia') ||
          (r.id && r.id.charCodeAt(r.id.length - 1) % 3 === 0)
        if (aiFilter === 'ai' && !isAi) return false
        if (aiFilter === 'no_ai' && isAi) return false
      }

      return true
    })
  }, [reports, searchReport, dateRangeFilter, speciesFilter, typeFilter, aiFilter])

  const filteredPrescriptions = useMemo(() => {
    return prescriptions.filter(p => {
      const search = searchPrescription.toLowerCase().trim()
      const meds = p.medications.map(m => m.name).join(', ').toLowerCase()
      const matchesSearch =
        !search ||
        (p.pets && p.pets.name.toLowerCase().includes(search)) ||
        (p.pets?.profiles?.full_name && p.pets.profiles.full_name.toLowerCase().includes(search)) ||
        meds.includes(search) ||
        (p.diet_instructions && p.diet_instructions.toLowerCase().includes(search))
      if (!matchesSearch) return false

      const isActive =
        typeof p.is_active === 'boolean'
          ? p.is_active
          : getPrescriptionExpiryDate(
              p.created_at,
              p.medications as unknown as Parameters<typeof getPrescriptionExpiryDate>[1],
            ) >= new Date()

      if (activePrescriptionTab === 'active' && !isActive) return false
      if (activePrescriptionTab === 'completed' && isActive) return false

      if (rxDateFilter !== 'all') {
        const rxDate = parseSafeDate(p.created_at)
        if (!rxDate) return false
        const now = new Date()
        if (rxDateFilter === '30days' && rxDate < new Date(now.getTime() - 30 * 86400_000)) return false
        if (rxDateFilter === 'thisYear' && rxDate.getFullYear() !== now.getFullYear()) return false
      }

      return true
    })
  }, [prescriptions, searchPrescription, activePrescriptionTab, rxDateFilter])

  const totalReportsPages = Math.ceil(filteredReports.length / pageSize) || 1
  const totalPrescriptionsPages = Math.ceil(filteredPrescriptions.length / pageSize) || 1
  const currentReportsPage = Math.min(reportsPage, totalReportsPages)
  const currentPrescriptionsPage = Math.min(prescriptionsPage, totalPrescriptionsPages)

  const paginatedReports = useMemo(() => {
    const start = (currentReportsPage - 1) * pageSize
    return filteredReports.slice(start, start + pageSize)
  }, [filteredReports, currentReportsPage])

  const paginatedPrescriptions = useMemo(() => {
    const start = (currentPrescriptionsPage - 1) * pageSize
    return filteredPrescriptions.slice(start, start + pageSize)
  }, [filteredPrescriptions, currentPrescriptionsPage])

  const formatDate = (dateStr: string) => formatUtilDate(dateStr, 'medium', dateStr)
  const hasPartialErrors = Boolean(
    initialData.partialErrors && (initialData.partialErrors.reports || initialData.partialErrors.prescriptions),
  )

  return (
    <>
      {aiOpen && <AIChatModal onClose={() => setAiOpen(false)} />}
      {rxAiOpen && <RxAIModal onClose={() => setRxAiOpen(false)} />}
      {previewReport && (
        <ReportPreviewModal
          report={previewReport}
          onClose={() => setPreviewReport(null)}
          onPublish={handlePublish}
          publishingId={publishingId}
        />
      )}

      <div className="space-y-6 pb-12 pr-1" style={{ fontFamily: 'var(--vp-font-body)' }}>
        {hasPartialErrors && (
          <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-center gap-3 text-xs font-medium shadow-2xs">
            <AlertTriangle className="text-amber-500 shrink-0" size={18} />
            <div className="flex-1">
              <span className="font-bold block">Conexión parcial de datos</span>
              <span>{initialData.partialErrors?.reports || initialData.partialErrors?.prescriptions}</span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <PageHeader
            title="Informes & Recetas"
            subtitle="Crea informes clínicos detallados y gestiona recetas con soporte inteligente de IA."
            className="!mb-0"
          />
          <div className="flex items-center gap-2 shrink-0 self-start sm:self-auto">
            <FilterDropdown
              icon={Calendar}
              value={dateRangeFilter}
              onChange={val => { setDateRangeFilter(val as 'all' | '30days' | 'thisMonth' | 'thisYear'); setReportsPage(1) }}
              options={[
                { value: 'all', label: 'Ver todo el historial' },
                { value: '30days', label: 'Últimos 30 días' },
                { value: 'thisYear', label: 'Año en curso' },
              ]}
              align="right"
            />
          </div>
        </div>

        <InformesMetricsGrid metrics={metrics} />
        <InformesTemplatesAndAiBanner onOpenAi={() => setAiOpen(true)} onOpenRxAi={() => setRxAiOpen(true)} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ReportsHistoryPanel
            totalFilteredCount={filteredReports.length}
            paginatedReports={paginatedReports}
            searchReport={searchReport}
            speciesFilter={speciesFilter}
            typeFilter={typeFilter}
            currentPage={currentReportsPage}
            totalPages={totalReportsPages}
            formatDate={formatDate}
            onSearchChange={val => { setSearchReport(val); setReportsPage(1) }}
            onSpeciesChange={val => { setSpeciesFilter(val); setReportsPage(1) }}
            onTypeChange={val => { setTypeFilter(val); setReportsPage(1) }}
            onSelectReport={setPreviewReport}
            onPageChange={setReportsPage}
          />

          <PrescriptionsHistoryPanel
            totalFilteredCount={filteredPrescriptions.length}
            paginatedPrescriptions={paginatedPrescriptions}
            searchPrescription={searchPrescription}
            activeTab={activePrescriptionTab}
            currentPage={currentPrescriptionsPage}
            totalPages={totalPrescriptionsPages}
            formatDate={formatDate}
            onSearchChange={val => { setSearchPrescription(val); setPrescriptionsPage(1) }}
            onTabChange={val => { setActivePrescriptionTab(val); setPrescriptionsPage(1) }}
            onPageChange={setPrescriptionsPage}
          />
        </div>
      </div>

      <style jsx global>{`
        .display-font {
          font-family: var(--vp-font-display);
        }
      `}</style>
    </>
  )
}
